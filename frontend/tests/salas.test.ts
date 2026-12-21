// Tela Salas (WP 3.7, F-34 e F-35): manchete e números do ano a partir do resumo em cache.
// Fontes: V§6 6.4 (Salas), draft salas.html, 04 §3.6 (estados), 03 §4.3 ("unknown nunca vira 0").
import { expect, test } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import PortasLocais from "../src/views/Salas/PortasLocais";
import { catalog, summaryShortcut } from "../src/views/Salas/atalhos";
import { moment, roomsHeadline, yearNumbers, nowLine, type RoomView } from "../src/views/Salas/model";

const reading: RoomView = { room: "reading", name: "Reading Room", open: true, current: true, now: "Grande Sertão: Veredas" };
const gaming: RoomView = { room: "gaming", name: "Gaming Room", open: false, current: false, now: "Hollow Knight: Silksong" };

test.each(["watch", "social", "content"] as const)("atalho de %s abre o formulário vazio da sala", (room) => {
  const url = summaryShortcut(room);
  expect(url).toBe(`/salas#consultar-resumo-${room}`);
  const html = renderToStaticMarkup(createElement(MemoryRouter, { initialEntries: [url!] },
    createElement(PortasLocais, { loading: false, failed: false, refresh: () => {} })));
  expect(html).toContain(`<details class="local-fold" open=""><summary>Conectar resumo do ${catalog[room][0]}</summary>`);
  expect(html.match(/<input[^>]*id="codigo-resumo"[^>]*>/)?.[0]).toContain('value=""');
  expect(html).not.toContain("Última consulta");
});

test("Finance Room não tem atalho para formulário de resumo", () => {
  expect(summaryShortcut("finance")).toBeUndefined();
});

test("no aplicativo, as salas que podem abrir aparecem antes da orientação de instalação", () => {
  const checked_at = "2026-10-24T11:40:00Z";
  const html = renderToStaticMarkup(createElement(MemoryRouter, null,
    createElement(PortasLocais, {
      loading: false, failed: false, refresh: () => {}, installed: ["watch"],
      doors: [
        { room: "watch", state: "closed", url: "http://127.0.0.1:8791/", checked_at },
        { room: "finance", state: "open", url: "http://127.0.0.1:8796/", checked_at },
      ],
    })));

  const cards = [...html.matchAll(/<article [^>]*aria-labelledby="sala-(\w+)-nome"[^>]*>(.*?)<\/article>/g)];
  expect(cards.map(([, id]) => id)).toEqual(["watch", "finance", "social", "content"]);
  expect(cards[0][2]).toContain("Sala fechada");
  expect(cards[1][2]).toContain("Sala aberta");
  expect(cards[2][2]).toContain("Fora desta instalação");
  expect(html.indexOf("Escolha os aplicativos")).toBeGreaterThan(html.indexOf("Abrir o Finance Room"));
});

test("falha na sondagem retira o acesso à sala avulsa, mesmo com estado aberto em cache", () => {
  const html = renderToStaticMarkup(createElement(MemoryRouter, null,
    createElement(PortasLocais, {
      loading: false, failed: true, refresh: () => {}, installed: ["watch"],
      doors: [{ room: "finance", state: "open", url: "http://127.0.0.1:8796/", checked_at: "2026-10-24T11:40:00Z" }],
    })));

  expect(html.match(/<article [^>]*aria-labelledby="sala-finance-nome"[^>]*>(.*?)<\/article>/)?.[1])
    .toContain("Não verificada");
  expect(html).toContain("Abrir o Watch Room");
  expect(html).not.toContain("Abrir o Finance Room");
  expect(html).not.toContain("Fora desta instalação");
  expect(html).not.toContain("Escolha os aplicativos");
});

test("manchete diz o que está lendo e jogando, sem ponto e vírgula", () => {
  const open = { ...gaming, open: true, current: true };
  expect(roomsHeadline([reading, open])).toBe("Você está lendo Grande Sertão: Veredas e jogando Hollow Knight: Silksong.");
  expect(roomsHeadline([reading, { ...gaming, now: null }])).toBe("Você está lendo Grande Sertão: Veredas.");
  expect(roomsHeadline([{ ...reading, now: null }, open])).toBe("Você está jogando Hollow Knight: Silksong.");
  expect(roomsHeadline([{ ...reading, now: null }, { ...open, now: null }])).toBe("Nada em andamento nas salas.");
});

test("com uma sala só desatualizada, a manchete separa o que vale agora da última consulta", () => {
  expect(roomsHeadline([reading, gaming])).toBe("Você está lendo Grande Sertão: Veredas. Na última consulta, estava jogando Hollow Knight: Silksong.");
  expect(roomsHeadline([{ ...reading, open: false, current: false }, { ...gaming, open: true, current: true }]))
    .toBe("Você está jogando Hollow Knight: Silksong. Na última consulta, estava lendo Grande Sertão: Veredas.");
  // Sala aberta com resumo que não pôde ser atualizado também não vale para agora.
  expect(roomsHeadline([reading, { ...gaming, open: true }])).toContain("Na última consulta, estava jogando");
  // Sem resumo da sala fechada, a manchete não fala em consulta.
  expect(roomsHeadline([reading, { ...gaming, now: undefined }])).toBe("Você está lendo Grande Sertão: Veredas.");
  expect(roomsHeadline([{ ...reading, now: null }, { ...gaming, now: null }])).toBe("Nada em andamento na última consulta.");
});

test("com as salas fechadas, a manchete fala da última consulta", () => {
  const closed = { ...reading, open: false, current: false };
  expect(roomsHeadline([closed, gaming])).toBe("Na última consulta, você estava lendo Grande Sertão: Veredas e jogando Hollow Knight: Silksong.");
  expect(roomsHeadline([closed, { ...gaming, now: undefined }])).toBe("Na última consulta, você estava lendo Grande Sertão: Veredas.");
  expect(roomsHeadline([{ ...reading, now: null }, gaming])).toBe("Na última consulta, você estava jogando Hollow Knight: Silksong.");
  expect(roomsHeadline([{ ...closed, now: null }, { ...gaming, now: null }])).toBe("Nada em andamento na última consulta.");
  expect(roomsHeadline([{ ...closed, now: undefined }, { ...gaming, now: undefined }])).toBe("Resumo das salas indisponível.");
});

test("momento da consulta usa o dia e a hora de São Paulo", () => {
  const now = new Date("2026-10-24T11:40:00Z");
  expect(moment("2026-10-24T11:12:00.000002Z", now)).toBe("hoje às 08:12");
  expect(moment("2026-10-24T01:10:00Z", now)).toBe("ontem às 22:10");
  expect(moment("2026-10-20T03:00:00Z", now)).toBe("20/10 às 00:00");
  expect(moment("2026-01-01T02:30:00Z", now)).toBe("31/12/2025 às 23:30");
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
