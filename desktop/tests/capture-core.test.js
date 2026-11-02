const test = require("node:test");
const assert = require("node:assert/strict");
const { TITLE_MAX, TIME_ZONE, localDay, validateTitle, createCapture } = require("../capture-core");

test("título de 500 caracteres é aceito e de 501 é recusado", () => {
  assert.equal(TITLE_MAX, 500);
  assert.equal(validateTitle("a".repeat(500)).ok, true);
  assert.equal(validateTitle("a".repeat(501)).ok, false);
  assert.equal(validateTitle("   ").ok, false);
  assert.equal(validateTitle(42).ok, false);
});

test("dia em São Paulo às 23:30 de Brasília quando o UTC já virou", () => {
  assert.equal(TIME_ZONE, "America/Sao_Paulo");
  const date = new Date("2026-11-03T02:30:00Z"); // 23:30 de 02/11 em Brasília
  assert.equal(localDay(date), "2026-11-02");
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
