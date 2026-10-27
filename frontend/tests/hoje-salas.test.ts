// Bloco Salas do Hoje (WP 3.6): o que está lendo e jogando, com um número por sala (draft hoje.html,
// DD "Fatos"; decisão 5). Medida desconhecida nunca vira 0 (03 §4.3); sala fechada mostra o estado.
import { expect, test } from "vitest";
import { goalMarks, roomCard, type RoomSummaryView } from "../src/views/Hoje/model";

const reading: RoomSummaryView = {
  state: "open", title: null,
  payload: { now: [{ title: "Grande Sertão: Veredas", measures: [{ key: "progress", value: 0.62, unit: "fraction", quality: "measured" }] }] },
};
const gaming: RoomSummaryView = {
  state: "closed", title: "Sala fechada",
  payload: { now: [{ title: "Hollow Knight: Silksong", measures: [
    { key: "playtime", value: 1080, unit: "minutes", quality: "measured" },
    { key: "achievements", value: 0.41, unit: "fraction", quality: "measured" },
  ] }] },
};

test("o exemplo do dia: Grande Sertão 62% e Silksong 18 h com a sala fechada", () => {
  expect(roomCard("reading", reading)).toEqual({
    title: "Grande Sertão: Veredas", value: "62%", spoken: "62% lido", pill: null,
  });
  expect(roomCard("gaming", gaming)).toEqual({
    title: "Hollow Knight: Silksong", value: "18 h", spoken: "18 horas", pill: "Sala fechada",
  });
});

test("medida desconhecida ou ausente não vira zero", () => {
  const unknown: RoomSummaryView = { ...reading, payload: { now: [{ title: "Livro", measures: [{ key: "progress", value: null, unit: "fraction", quality: "unknown" }] }] } };
  expect(roomCard("reading", unknown)).toMatchObject({ title: "Livro", value: null, spoken: null });
  const noTime: RoomSummaryView = { ...gaming, state: "open", title: null, payload: { now: [{ title: "Jogo", measures: [] }] } };
  expect(roomCard("gaming", noTime)).toMatchObject({ value: null, pill: null });
  expect(roomCard("gaming", { ...noTime, payload: { now: [{ title: "Jogo", measures: [{ key: "playtime", value: 90, unit: "minutes", quality: "measured" }] }] } }))
    .toMatchObject({ value: "1 h 30", spoken: "1 h 30" });
});

test("sem item em andamento ou sem resumo, o bloco diz o estado", () => {
  expect(roomCard("reading", { ...reading, payload: { now: [] } })).toMatchObject({ title: null, empty: "Nenhum livro em andamento." });
  expect(roomCard("gaming", { state: "closed", title: "Sala fechada", payload: null })).toMatchObject({ title: null, empty: "Sem leitura do Gaming Room ainda.", pill: "Sala fechada" });
  expect(roomCard("reading", { state: "incompatible", title: "Sala com versão incompatível", payload: null }).pill).toBe("Versão incompatível");
  expect(roomCard("reading", { state: "error", title: null, payload: null }).pill).toBe("Sala com erro");
  expect(roomCard("reading", { state: "unknown", title: null, payload: null })).toMatchObject({ pill: null, empty: "Sem leitura do Reading Room ainda." });
});

test("marcas da meta: uma por unidade até 40, feitas pelo progresso atual", () => {
  expect(goalMarks("24", "19")).toEqual({ done: 19, total: 24 });
  expect(goalMarks("24", null)).toEqual({ done: 0, total: 24 });
  expect(goalMarks("24", "30")).toEqual({ done: 24, total: 24 });
  expect(goalMarks("8000", "6120")).toBeNull();
  expect(goalMarks("2.5", "1")).toBeNull();
});
