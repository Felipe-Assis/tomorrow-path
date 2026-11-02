const test = require("node:test");
const assert = require("node:assert/strict");
const { createCaptureHost } = require("../capture-core");

// Janela falsa: guarda só o que o host precisa (mostrar, esconder, fechar, evento de blur).
function setup() {
  const windows = [];
  const posts = [];
  const saved = [];
  let n = 0;
  const host = createCaptureHost({
    createWindow: (handlers) => {
      const win = {
        handlers,
        webContents: {},
        hidden: false,
        destroyed: false,
        shows: 0,
        show() {
          this.hidden = false;
          this.shows += 1;
        },
        focus() {},
        hide() {
          this.hidden = true;
        },
        close() {
          this.destroyed = true;
        },
        isDestroyed() {
          return this.destroyed;
        },
      };
      windows.push(win);
      return win;
    },
    post: (request) =>
      new Promise((resolve, reject) => posts.push({ request, resolve, reject })),
    onSaved: () => saved.push(true),
    newId: () => `id-${++n}`,
    now: () => new Date("2026-11-03T02:30:00Z"),
  });
  return { host, windows, posts, saved };
}

test("perder o foco só esconde; abrir de novo volta à mesma janela, com o mesmo pedido", async () => {
  const { host, windows, posts } = setup();
  host.open();
  windows[0].handlers.onBlur();
  assert.equal(windows[0].hidden, true);
  assert.equal(windows[0].destroyed, false);
  host.open();
  assert.equal(windows.length, 1);
  assert.equal(windows[0].hidden, false);

  const sending = host.send(windows[0].webContents, "a");
  posts[0].reject(new Error("rede"));
  await sending;
  windows[0].handlers.onBlur();
  host.open();
  const again = host.send(windows[0].webContents, "a");
  assert.equal(posts[1].request.client_id, posts[0].request.client_id);
  posts[1].resolve(201);
  await again;
});

test("Esc fecha de vez: a próxima abertura é uma janela nova", () => {
  const { host, windows } = setup();
  host.open();
  host.close(windows[0].webContents);
  assert.equal(windows[0].destroyed, true);
  host.open();
  assert.equal(windows.length, 2);
});

test("segundo envio durante o POST é recusado e não chama o servidor", async () => {
  const { host, windows, posts } = setup();
  host.open();
  const first = host.send(windows[0].webContents, "a");
  const second = await host.send(windows[0].webContents, "a");
  assert.equal(second.ok, false);
  assert.equal(posts.length, 1);
  posts[0].resolve(201);
  await first;
});

test("sucesso: 'Tarefa guardada.' por 1 s e avisa a janela principal uma vez", async () => {
  const { host, windows, posts, saved } = setup();
  host.open();
  const sending = host.send(windows[0].webContents, "a");
  assert.equal(saved.length, 0);
  posts[0].resolve(201);
  assert.deepEqual(await sending, { ok: true, message: "Tarefa guardada.", closeInMs: 1000 });
  assert.equal(saved.length, 1);
});

test("resposta de janela fechada não mexe na janela nova (sucesso tardio)", async () => {
  const { host, windows, posts, saved } = setup();
  host.open();
  const oldSend = host.send(windows[0].webContents, "velha");
  host.close(windows[0].webContents);
  host.open();
  const newSend = host.send(windows[1].webContents, "nova");
  assert.notEqual(posts[1].request.client_id, posts[0].request.client_id);

  posts[0].resolve(201); // a resposta antiga chega com a nova ainda pendente
  await oldSend;
  const duplicate = await host.send(windows[1].webContents, "nova");
  assert.equal(duplicate.ok, false); // a trava da janela nova continua de pé
  assert.equal(posts.length, 2);

  posts[1].resolve(201);
  assert.equal((await newSend).ok, true);
  assert.equal(saved.length, 2); // as duas tarefas foram guardadas de fato
});

test("falha tardia da janela fechada não libera a trava nem troca o id da nova", async () => {
  const { host, windows, posts } = setup();
  host.open();
  const oldSend = host.send(windows[0].webContents, "velha");
  host.close(windows[0].webContents);
  host.open();
  const newSend = host.send(windows[1].webContents, "nova");

  posts[0].reject(new Error("rede"));
  await oldSend;
  assert.equal((await host.send(windows[1].webContents, "nova")).ok, false);
  assert.equal(posts.length, 2);

  posts[1].reject(new Error("rede")); // resposta perdida na nova: o reenvio repete o pedido
  await newSend;
  const again = host.send(windows[1].webContents, "nova");
  assert.deepEqual(posts[2].request, posts[1].request);
  posts[2].resolve(201);
  await again;
});

test("respostas fora de ordem entre as duas janelas", async () => {
  const { host, windows, posts, saved } = setup();
  host.open();
  const oldSend = host.send(windows[0].webContents, "velha");
  host.close(windows[0].webContents);
  host.open();
  const newSend = host.send(windows[1].webContents, "nova");
  posts[1].resolve(201);
  assert.equal((await newSend).ok, true);
  posts[0].reject(new Error("rede"));
  assert.equal((await oldSend).ok, false);
  assert.equal(saved.length, 1);
});

test("envio vindo de uma janela que já foi substituída é recusado", async () => {
  const { host, windows, posts } = setup();
  host.open();
  host.close(windows[0].webContents);
  host.open();
  const result = await host.send(windows[0].webContents, "a");
  assert.equal(result.ok, false);
  assert.equal(posts.length, 0);
});

test("resposta perdida: avisa que pode ter sido guardada e o reenvio repete o pedido", async () => {
  const { host, windows, posts } = setup();
  host.open();
  const sending = host.send(windows[0].webContents, "a");
  posts[0].reject(new Error("rede"));
  const failed = await sending;
  assert.equal(failed.ok, false);
  assert.match(failed.message, /^O app não respondeu\./);
  assert.match(failed.message, /pode ter sido guardada/);

  const again = host.send(windows[0].webContents, "a");
  assert.deepEqual(posts[1].request, posts[0].request);
  posts[1].resolve(200);
  assert.equal((await again).message, "Tarefa guardada.");
});

test("resposta perdida e texto alterado: outro client_id e aviso da primeira tentativa", async () => {
  const { host, windows, posts } = setup();
  host.open();
  const first = host.send(windows[0].webContents, "pão");
  posts[0].reject(new Error("rede"));
  await first;

  const edited = host.send(windows[0].webContents, "leite");
  assert.notEqual(posts[1].request.client_id, posts[0].request.client_id);
  posts[1].resolve(201);
  const done = await edited;
  assert.equal(done.ok, true);
  assert.match(done.message, /^Tarefa guardada\./);
  assert.match(done.message, /“pão”/);
  assert.match(done.message, /também pode ter sido guardada/);
  assert.equal(done.closeInMs, 4000);
});

test("erro 5xx deixa dúvida; erro 4xx é recusa definitiva", async () => {
  const { host, windows, posts } = setup();
  host.open();
  let sending = host.send(windows[0].webContents, "a");
  posts[0].resolve(503);
  const serverError = await sending;
  assert.match(serverError.message, /^O app recusou \(503\)\./);
  assert.match(serverError.message, /pode ter sido guardada/);

  sending = host.send(windows[0].webContents, "b");
  posts[1].resolve(422);
  const rejected = await sending;
  assert.equal(rejected.message, "O app recusou (422).");
});
