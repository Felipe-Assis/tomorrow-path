const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

// Roda o script de capture.html de verdade, com DOM e ponte falsos, para cobrir o que a pessoa vê na janela.
function loadWindow() {
  const html = fs.readFileSync(path.join(__dirname, "..", "capture.html"), "utf8");
  const script = html.match(/<script>([\s\S]*)<\/script>/)[1];
  const elements = {
    title: { value: "", readOnly: false, disabled: false, focused: 0, focus() { this.focused += 1; }, listeners: {}, addEventListener(type, fn) { this.listeners[type] = fn; } },
    note: { textContent: "" },
  };
  const sends = [];
  const closes = [];
  const timers = [];
  const context = {
    document: { getElementById: (id) => elements[id] },
    window: {
      capture: {
        send: (value) => new Promise((resolve) => sends.push({ value, resolve })),
        close: () => closes.push(true),
      },
    },
    setTimeout: (fn, ms) => timers.push({ fn, ms }),
  };
  vm.runInNewContext(script, context);
  const press = (key) => elements.title.listeners.keydown({ key });
  return { input: elements.title, note: elements.note, sends, closes, timers, press };
}

test("enquanto o POST está pendente o campo fica só leitura e Enter não envia de novo", async () => {
  const w = loadWindow();
  w.input.value = "comprar pão";
  const first = w.press("Enter");
  assert.equal(w.input.readOnly, true);
  assert.equal(w.note.textContent, "Enviando…");
  await w.press("Enter");
  assert.equal(w.sends.length, 1);
  assert.equal(w.sends[0].value, "comprar pão");
  w.sends[0].resolve({ ok: false, message: "O app não respondeu." });
  await first;
});

test("Enter com campo vazio não envia", async () => {
  const w = loadWindow();
  w.input.value = "   ";
  await w.press("Enter");
  assert.equal(w.sends.length, 0);
  assert.equal(w.input.readOnly, false);
});

test("sucesso mostra a mensagem, mantém o campo travado e fecha depois do prazo", async () => {
  const w = loadWindow();
  w.input.value = "a";
  const pending = w.press("Enter");
  w.sends[0].resolve({ ok: true, message: "Tarefa guardada.", closeInMs: 1000 });
  await pending;
  assert.equal(w.note.textContent, "Tarefa guardada.");
  assert.equal(w.input.readOnly, true);
  assert.equal(w.closes.length, 0);
  assert.equal(w.timers.length, 1);
  assert.equal(w.timers[0].ms, 1000);
  w.timers[0].fn();
  assert.equal(w.closes.length, 1);
});

test("erro preserva o texto, volta a permitir edição e foco, e um novo Enter reenvia", async () => {
  const w = loadWindow();
  w.input.value = "comprar pão";
  const pending = w.press("Enter");
  w.sends[0].resolve({ ok: false, message: "O app não respondeu. A tarefa pode ter sido guardada." });
  await pending;
  assert.equal(w.input.value, "comprar pão");
  assert.equal(w.input.readOnly, false);
  assert.equal(w.input.focused, 1);
  assert.match(w.note.textContent, /pode ter sido guardada/);
  const again = w.press("Enter");
  assert.equal(w.sends.length, 2);
  w.sends[1].resolve({ ok: true, message: "Tarefa guardada.", closeInMs: 1000 });
  await again;
});

test("falha inesperada na ponte também libera o campo", async () => {
  const w = loadWindow();
  w.input.value = "a";
  const pending = w.press("Enter");
  w.sends[0].resolve(Promise.reject(new Error("ipc")));
  await pending;
  assert.equal(w.input.readOnly, false);
  assert.equal(w.note.textContent, "O app não respondeu.");
});

test("Esc fecha a janela, mesmo com envio pendente, e não mexe no campo", async () => {
  const w = loadWindow();
  w.input.value = "rascunho";
  w.press("Escape");
  assert.equal(w.closes.length, 1);
  assert.equal(w.input.value, "rascunho"); // quem descarta é o processo principal, ao destruir a janela
  const pending = w.press("Enter");
  w.press("Escape");
  assert.equal(w.closes.length, 2);
  w.sends[0].resolve({ ok: false, message: "x" });
  await pending;
});

test("a tela limita o título a 500 caracteres", () => {
  const html = fs.readFileSync(path.join(__dirname, "..", "capture.html"), "utf8");
  assert.match(html, /<input[^>]*maxlength="500"/);
});
