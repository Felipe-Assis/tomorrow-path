// Tela Salas (WP 3.7, F-34 e F-35): manchete, subtítulo e números do ano a partir do resumo em cache.
// Fontes: V§6 6.4 (Salas), draft salas.html, 04 §3.6 (estados), 03 §4.3 ("unknown nunca vira 0").
import { expect, test } from "vitest";
import { roomsHeadline, roomsSubtitle, yearNumbers, nowLine, type RoomView } from "../src/views/Salas/model";

const reading: RoomView = { room: "reading", name: "Reading Room", open: true, lastConsultation: "última consulta às 08:12", now: "Grande Sertão: Veredas" };
const gaming: RoomView = { room: "gaming", name: "Gaming Room", open: false, lastConsultation: "última consulta ontem às 22:10", now: "Hollow Knight: Silksong" };

test("manchete diz o que está lendo e jogando, sem ponto e vírgula", () => {
  expect(roomsHeadline([reading, gaming])).toBe("Você está lendo Grande Sertão: Veredas e jogando Hollow Knight: Silksong.");
  expect(roomsHeadline([reading, { ...gaming, now: null }])).toBe("Você está lendo Grande Sertão: Veredas.");
  expect(roomsHeadline([{ ...reading, now: null }, gaming])).toBe("Você está jogando Hollow Knight: Silksong.");
  expect(roomsHeadline([{ ...reading, now: null }, { ...gaming, now: null }])).toBe("Nada em andamento nas salas.");
});

test("subtítulo com o estado de cada sala e a última consulta da fechada", () => {
  expect(roomsSubtitle([reading, gaming])).toBe("Reading Room aberta · Gaming Room fechada, última consulta ontem às 22:10");
  expect(roomsSubtitle([{ ...reading, open: null }, { ...gaming, lastConsultation: null }])).toBe("Reading Room sem consulta · Gaming Room fechada");
});

test("números do ano: desconhecido some, nunca vira zero", () => {
  const measures = [
    { key: "books_finished", value: 19, unit: "count", quality: "measured" },
    { key: "pages_read", value: 6120, unit: "pages", quality: "estimated" },
    { key: "reading_minutes", value: null, unit: "minutes", quality: "unknown" },
  ] as const;
  expect(yearNumbers("reading", 2026, [...measures])).toEqual([
    { label: "Livros em 2026", value: "19", note: null },
    { label: "Páginas lidas", value: "6.120", note: "estimadas pela sala" },
  ]);
  expect(yearNumbers("reading", 2026, [
    { key: "books_finished", value: 19, unit: "count", quality: "measured" },
    { key: "reading_minutes", value: 10200, unit: "minutes", quality: "estimated" },
  ])).toEqual([
    { label: "Livros em 2026", value: "19", note: null },
    { label: "Horas de leitura", value: "170 h", note: "estimadas pela sala" },
  ]);
  expect(yearNumbers("gaming", 2026, [
    { key: "play_minutes", value: 8760, unit: "minutes", quality: "measured" },
    { key: "games_finished", value: 2, unit: "count", quality: "measured" },
  ])).toEqual([
    { label: "Jogos zerados em 2026", value: "2", note: null },
    { label: "Horas jogadas", value: "146 h", note: "medidas pela sala" },
  ]);
});

test("linha do item em andamento", () => {
  expect(nowLine("reading", [{ key: "progress", value: 0.62, unit: "fraction", quality: "measured" }])).toEqual({ text: "62% lido", fraction: 0.62 });
  expect(nowLine("gaming", [
    { key: "playtime", value: 1080, unit: "minutes", quality: "measured" },
    { key: "achievements", value: 0.41, unit: "fraction", quality: "measured" },
  ])).toEqual({ text: "18 h · 41% das conquistas", fraction: 0.41 });
  expect(nowLine("gaming", [{ key: "playtime", value: 1080, unit: "minutes", quality: "measured" }])).toEqual({ text: "18 h", fraction: null });
});


test("minutos medidos não viram zero horas", () => {
  expect(nowLine("gaming", [{ key: "playtime", value: 20, unit: "minutes", quality: "measured" }]).text).toBe("20 min");
  expect(yearNumbers("gaming", 2026, [{ key: "play_minutes", value: 20, unit: "minutes", quality: "measured" }])[0].value).toBe("20 min");
});
