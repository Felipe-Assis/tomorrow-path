import { expect, test } from "vitest";
import {
  dayLabel, dayState, factText, findingText, firstDay, headline, importedUntil, isNight, openRange, rangeText, roadX, seasonArt, storeName, weekdayShort, weekOf,
  weekPartial, weekTitle, weekTotal, type Finding, type JournalDay, type JournalView, type JournalWeek,
} from "../src/views/Diario/model";

const TODAY = "2026-12-02";
const plain = (text: string | null) => text?.replace(/\u00a0/g, " ");
const day = (date: string, extra: Partial<JournalDay> = {}): JournalDay => ({ date, state: "compra", cents: 5000, purchases: 1, size: 2, closed: false, ...extra });
const week = (extra: Partial<JournalWeek> = {}): JournalWeek => ({
  start: "2026-11-23", end: "2026-11-29", month: "2026-11", total_cents: 101100, complete: true, days: [day("2026-11-23"), day("2026-11-24", { purchases: 0, state: "sem_compra" })],
  pending_count: 0, fact: null, line: null, goals_done: [], ...extra,
});
const view = (extra: Partial<JournalView> = {}): JournalView => ({
  today: TODAY, today_closed: false, covered_until: "2026-11-29", findings: [], months: [{ month: "2026-11", closed: false, weeks: 1, stones: 0 }], weeks: [week()],
  total_stones: 0, pending_count: 0, pending_month: null, ...extra,
});
const finding = (kind: Finding["kind"], extra: Partial<Finding> = {}): Finding => ({
  kind, start: "2026-11-01", end: "2026-11-30", days: [{ date: "2026-11-28", cents: 5000 }], cents: 21400, base_cents: 64000, percent: 58, count: 6, of: 8, name: null, ...extra,
});

test("a manchete é o achado escolhido, com até nove palavras", () => {
  const texts = [
    finding("semana", { start: "2026-11-16", end: "2026-11-22" }), finding("dia_da_semana"), finding("mes_concentrado", { percent: 42 }),
    finding("lugar", { name: "PADARIA GIRASSOL" }), finding("pequenas", { count: 14 }), finding("categoria", { name: "Restaurantes", percent: 32 }),
  ].map((item) => plain(headline(view(), item))!);
  expect(texts).toEqual([
    "Semana de 16 a 22: 58% acima do costume.",
    "Sábado foi o dia mais caro, 6 de 8.",
    "Cinco dias levaram 42% das compras.",
    "Padaria Girassol apareceu em seis dias.",
    "14 compras pequenas somaram R$ 214.",
    "Restaurantes subiu 32% em três meses.",
  ]);
  for (const text of texts) expect(text.split(" ").length).toBeLessThanOrEqual(9);
  expect(plain(headline(view(), finding("semana", { percent: -40 })))).toContain("40% abaixo");
});

test("a explicação diz o período e não chama de mês inteiro o mês em curso", () => {
  expect(plain(findingText(finding("pequenas"), TODAY).detail)).toBe("R$ 214 em novembro");
  expect(plain(findingText(finding("pequenas", { end: "2026-11-20" }), TODAY).detail)).toBe("R$ 214 até 20 de novembro");
  expect(plain(findingText(finding("semana", { of: 5 }), TODAY).how)).toContain("mediana de 5 semanas completas");
});

test("sem achado, a manchete é um fato: compras, pendências, dias encerrados", () => {
  expect(plain(headline(view(), undefined))).toBe("As compras de 23 a 29 somaram R$ 1.011.");
  expect(headline(view({ weeks: [week({ pending_count: 3 })], pending_count: 3 }), undefined)).toBe("Faltam 3 lançamentos para revisar.");
  expect(headline(view({ weeks: [], months: [{ month: "2026-11", closed: false, weeks: 1, stones: 2 }] }), undefined)).toBe("Novembro tem 2 dias encerrados.");
});

test("semana sem importação completa não vira R$ 0", () => {
  const empty = [day("2026-11-23", { purchases: 0, state: "sem_dados" })];
  expect(weekTotal(week({ days: empty, complete: false, total_cents: 0 }))).toBeNull();
  expect(plain(weekTotal(week({ days: empty, total_cents: 0 })))).toBe("R$ 0");
  const waiting = week({ days: [day("2026-11-23", { purchases: 0, state: "revisar" })], pending_count: 2, total_cents: 0 });
  expect(weekTotal(waiting)).toBeNull();
  expect(weekPartial(waiting)).toBe(false);
  expect(weekPartial(week({ complete: false }))).toBe(true);
  expect(weekPartial(week())).toBe(false);
  expect(weekPartial(week({ pending_count: 3 }))).toBe(true);
});

test("frases da semana", () => {
  const fact = (kind: NonNullable<JournalWeek["fact"]>["kind"], name: string | null = null, count = 0, cents = 0, pending = 0) => plain(factText({ kind, name, count, cents }, pending));
  expect(fact("acima", null, 0, 64000)).toBe("Acima do costume, que é R$ 640.");
  expect(fact("pequenas", null, 5, 9400)).toBe("Cinco compras abaixo de R$ 30 somaram R$ 94.");
  expect(fact("habito", "Caminhada", 4)).toBe("Caminhada em quatro dias.");
  expect(fact("maior", "LOJA SOL", 0, 21400, 2)).toBe("Maior compra revisada: Loja Sol, R$ 214.");
  expect(fact("maior", "CASA TIJOLO DO VALE", 0, 21400)).toBe("Maior compra: Casa Tijolo do Vale, R$ 214.");
});

test("datas: semana que cruza o mês e o ano, e o mês da quinta-feira", () => {
  expect(weekTitle("2026-11-16", "2026-11-22")).toBe("16 a 22");
  expect(weekTitle("2026-11-30", "2026-12-06")).toBe("30 nov a 6 dez");
  expect(rangeText("2025-12-29", "2026-01-04", TODAY)).toBe("29 dez a 4 jan");
  expect(rangeText("2025-11-03", "2025-11-09", TODAY)).toBe("3 a 9 de novembro de 2025");
  expect(weekOf("2026-01-01")).toEqual({ start: "2025-12-29", month: "2026-01" });
  expect(weekOf("2026-11-29")).toEqual({ start: "2026-11-23", month: "2026-11" });
  expect(weekdayShort("2026-11-09")).toBe("seg");
  expect(dayLabel("2026-11-09")).toBe("segunda-feira, 9 de novembro");
});

test("período da tela, dia que abre sozinho e importação antiga", () => {
  expect(openRange(view({ weeks: [week({ start: "2026-11-30", end: "2026-12-06" }), week()] }))).toBe("23 nov a 2 dez");
  expect(firstDay(view())).toBe("2026-11-23");
  expect(firstDay(view({ weeks: [] }))).toBeNull();
  expect(importedUntil(view())).toBeNull();
  expect(importedUntil(view({ covered_until: "2026-10-28" }))).toBe("importado até 28 de outubro");
});

test("o nome do dia separa sem compra, sem dado e para revisar", () => {
  expect(plain(dayState(day("2026-11-23", { closed: true, purchases: 2 })))).toBe("R$ 50 em 2 compras, dia encerrado");
  expect(dayState(day("2026-11-23", { state: "sem_compra", purchases: 0, cents: 0 }))).toBe("sem compra");
  expect(plain(dayState(day("2026-11-23", { state: "sem_compra", purchases: 0, cents: -2000 })))).toBe("só estorno de R$ 20");
  expect(dayState(day("2026-11-23", { state: "sem_dados" }))).toBe("sem dado de compra");
  expect(storeName("MERCADO FLOR DO VALE")).toBe("Mercado Flor do Vale");
});

test("a estrada serpenteia sempre igual, o andarilho segue São Paulo e o mês tem a faixa da estação", () => {
  expect(roadX(0)).toBe(roadX(6));
  expect(isNight(new Date("2026-11-09T20:59:00Z"))).toBe(false);
  expect(isNight(new Date("2026-11-09T21:00:00Z"))).toBe(true);
  expect(seasonArt("2026-11")).toBe("/ilustracoes/09-ano-primavera");
  expect(seasonArt("2026-07")).toBe("/ilustracoes/08-ano-inverno");
});
