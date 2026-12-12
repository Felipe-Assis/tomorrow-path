const test = require("node:test");
const assert = require("node:assert/strict");
const { TITLE_MAX, TIME_ZONE, localDay, localTime, validateTitle, createCapture } = require("../capture-core");

test("título de 500 caracteres é aceito e de 501 é recusado", () => {
  assert.equal(TITLE_MAX, 500);
  assert.equal(validateTitle("a".repeat(500)).ok, true);
  assert.equal(validateTitle("a".repeat(501)).ok, false);
  assert.equal(validateTitle("   ").ok, false);
  assert.equal(validateTitle(42).ok, false);
});

test("captura e aviso usam o mesmo dia e horário de Brasília quando o UTC já virou", () => {
  assert.equal(TIME_ZONE, "America/Sao_Paulo");
  const date = new Date("2026-11-03T02:30:00Z"); // 23:30 de 02/11 em Brasília
  assert.equal(localDay(date), "2026-11-02");
  assert.equal(localTime(date), "23:30");
});

test("pedido leva título aparado, dia e client_id", () => {
  const capture = createCapture({ newId: () => "id-1", now: () => new Date("2026-11-03T02:30:00Z") });
  const started = capture.begin("  comprar pão ");
  assert.deepEqual(started.request, { client_id: "id-1", title: "comprar pão", planned_on: "2026-11-02" });
});

test("reenvio depois de falha usa o mesmo client_id; após sucesso o id muda", () => {
  let n = 0;
  const capture = createCapture({ newId: () => `id-${++n}` });
  assert.equal(capture.begin("a").request.client_id, "id-1");
  capture.fail();
  assert.equal(capture.begin("a").request.client_id, "id-1");
  capture.succeed();
  assert.equal(capture.begin("b").request.client_id, "id-2");
});

test("enquanto envia, um segundo envio é recusado", () => {
  const capture = createCapture({ newId: () => "x" });
  assert.equal(capture.begin("a").ok, true);
  const second = capture.begin("a");
  assert.equal(second.ok, false);
  assert.equal(second.busy, true);
  capture.fail();
  assert.equal(capture.begin("a").ok, true);
});

test("título inválido não trava o envio", () => {
  const capture = createCapture({ newId: () => "x" });
  assert.equal(capture.begin("a".repeat(501)).ok, false);
  assert.equal(capture.begin("ok").ok, true);
});

test("resposta perdida: o reenvio repete o pedido original, mesmo com o relógio andando", () => {
  let n = 0;
  let clock = new Date("2026-11-03T02:30:00Z"); // 02/11 em Brasília
  const capture = createCapture({ newId: () => `id-${++n}`, now: () => clock });
  const first = capture.begin("comprar pão");
  capture.fail({ uncertain: true });
  clock = new Date("2026-11-03T03:30:00Z"); // já é 03/11 em Brasília
  const again = capture.begin("comprar pão");
  assert.deepEqual(again.request, first.request);
  assert.deepEqual(again.earlier, []);
});

test("texto alterado depois de resposta perdida é pedido novo, com outro client_id", () => {
  let n = 0;
  const capture = createCapture({ newId: () => `id-${++n}` });
  capture.begin("comprar pão");
  capture.fail({ uncertain: true });
  const edited = capture.begin("comprar leite");
  assert.equal(edited.ok, true);
  assert.notEqual(edited.request.client_id, "id-1");
  assert.equal(edited.request.title, "comprar leite");
  assert.deepEqual(edited.earlier, ["comprar pão"]);
});

test("o sucesso do pedido novo informa os anteriores que podem ter sido guardados", () => {
  const capture = createCapture({ newId: (() => { let n = 0; return () => `id-${++n}`; })() });
  capture.begin("a");
  capture.fail({ uncertain: true });
  capture.begin("b");
  assert.deepEqual(capture.succeed(), { earlier: ["a"] });
  capture.begin("c");
  assert.deepEqual(capture.succeed(), { earlier: [] });
});

test("recusa definitiva (sem dúvida) não vira aviso de tarefa possivelmente guardada", () => {
  const capture = createCapture({ newId: (() => { let n = 0; return () => `id-${++n}`; })() });
  capture.begin("a");
  capture.fail({ uncertain: false });
  assert.deepEqual(capture.begin("b").earlier, []);
});

test("o aviso 'tarefas mudaram' só vai para página do próprio app", () => {
  const { isAppPage } = require("../capture-core");
  const app = "http://127.0.0.1:8792";
  assert.equal(isAppPage("http://127.0.0.1:8792/tarefas", app), true);
  assert.equal(isAppPage("http://127.0.0.1:8792", app), true);
  assert.equal(isAppPage("file:///C:/app/status.html", app), false);
  assert.equal(isAppPage("http://127.0.0.1:8794/", app), false);
  assert.equal(isAppPage("http://outro-host:8792/", app), false);
  assert.equal(isAppPage("http://127.0.0.1:8792@outro-host/", app), false);
  assert.equal(isAppPage("https://127.0.0.1:8792/", app), false);
  assert.equal(isAppPage("lixo", app), false);
  assert.equal(isAppPage("", app), false);
});
