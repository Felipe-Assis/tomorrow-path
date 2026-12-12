const test = require("node:test");
const assert = require("node:assert/strict");
const { appUrl, markNotification, showDueReminders } = require("../reminders-core");

test("o lembrete diário recomeça à meia-noite, mas o aviso do evento das 00:05 não se repete", () => {
  const before = new Date("2026-12-12T02:58:00Z");
  const after = new Date("2026-12-12T03:01:00Z");
  const event = "event|2026-12-12T00:05:00-03:00|Passagem de plantão";
  const state = { day: "", sent: [] };
  assert.equal(markNotification(state, event, before), true);
  assert.equal(markNotification(state, "reminder|dia", before), true);
  assert.equal(markNotification(state, "reminder|dia", after), true);
  assert.equal(markNotification(state, event, after), false);
  assert.equal(markNotification(state, "reminder|dia", new Date("2026-12-13T03:01:00Z")), true);
  assert.deepEqual(state.sent, ["reminder|dia"]);
});

const DAY = { key: "dia", title: "Encerrar o dia", text: "Quando quiser, a pedra de hoje espera.", route: "/hoje/encerrar" };

function setup(body, status = 200) {
  const shown = [];
  const sent = new Set();
  const run = () =>
    showDueReminders({
      fetchDue: async () => (body === null ? null : { status, body: typeof body === "string" ? body : JSON.stringify(body) }),
      once: (key) => (sent.has(key) ? false : (sent.add(key), true)),
      notify: (title, text, route) => shown.push({ title, text, route }),
    });
  return { run, shown, sent };
}

test("mostra cada lembrete devido com título, texto e rota", async () => {
  const { run, shown } = setup({ reminders: [DAY, { key: "mes", title: "Fechar o mês", text: "", route: "/mes/2026-10/fechamento" }] });
  await run();
  assert.deepEqual(shown, [
    { title: "Encerrar o dia", text: DAY.text, route: "/hoje/encerrar" },
    { title: "Fechar o mês", text: "", route: "/mes/2026-10/fechamento" },
  ]);
});

test("no máximo um aviso por lembrete por dia: o segundo poll não repete", async () => {
  const { run, shown, sent } = setup({ reminders: [DAY] });
  await run();
  await run();
  assert.equal(shown.length, 1);
  assert.deepEqual([...sent], ["reminder|dia"]);
});

test("lembretes diferentes não se bloqueiam entre si", async () => {
  const { run, shown } = setup({ reminders: [DAY, { ...DAY, key: "semana", title: "Revisar a semana" }] });
  await run();
  await run();
  assert.deepEqual(shown.map((item) => item.title), ["Encerrar o dia", "Revisar a semana"]);
});

test("backend fora, erro ou resposta torta não mostra nada nem quebra", async () => {
  for (const [body, status] of [[null, 200], [{ reminders: [DAY] }, 500], ["nao e json", 200], [{}, 200], [{ reminders: [{ key: 1 }] }, 200]]) {
    const { run, shown } = setup(body, status);
    await run();
    assert.equal(shown.length, 0);
  }
});

test("appUrl só abre rotas do próprio app", () => {
  const base = "http://127.0.0.1:8792";
  assert.equal(appUrl(base, "/hoje/encerrar"), "http://127.0.0.1:8792/hoje/encerrar");
  assert.equal(appUrl(base, "/mes/2026-10/fechamento"), "http://127.0.0.1:8792/mes/2026-10/fechamento");
  for (const bad of [undefined, null, "", "hoje", "//evil.example/x", "https://evil.example", "@evil"]) {
    assert.equal(appUrl(base, bad), null, String(bad));
  }
});
