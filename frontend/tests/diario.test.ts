import { expect, test } from "vitest";
import {
  chapters, dayLabel, headline, headlineMonth, isNight, mergeJournal, roadGap, roadX, seasonArt, weekdayShort,
  type JournalDay, type JournalMonth, type JournalView,
} from "../src/views/Diario/model";

const day = (date: string, extra: Partial<JournalDay> = {}): JournalDay => ({
  date, closed: false, line: null, mood: null, tasks_done: 0, habits_done: 0, largest_spend: null, goals_done: [], months_closed: [], ...extra,
});
const month = (value: string, name: string, stones: number, closed = false): JournalMonth => ({ month: value, name, closed, stones });
const page = (days: JournalDay[], months: JournalMonth[], next_before: string | null = null): JournalView => ({
  today: "2026-11-09", days, months, next_before, total_stones: months.reduce((sum, item) => sum + item.stones, 0),
});

test("a manchete conta as pedras do mês atual, com plural certo", () => {
  expect(headline(page([day("2026-11-09", { closed: true })], [month("2026-11", "novembro", 9)]))).toBe("Novembro já tem 9 pedras.");
  expect(headline(page([day("2026-11-09", { closed: true })], [month("2026-11", "novembro", 1)]))).toBe("Novembro já tem 1 pedra.");
});

test("mês que já passou fica no passado; sem pedra nenhuma, conta os dias com registro", () => {
  expect(headline(page([day("2026-10-20", { closed: true })], [month("2026-10", "outubro", 23, true)]))).toBe("Outubro ficou com 23 pedras.");
  expect(headline(page([day("2026-11-08", { tasks_done: 2 }), day("2026-11-07", { tasks_done: 1 })], [month("2026-11", "novembro", 0)]))).toBe("Novembro tem 2 dias com registro.");
});

test("a página com mês sem pedra cede a manchete ao mês mais recente que tem", () => {
  const journal = page([day("2026-11-02", { tasks_done: 1 }), day("2026-10-20", { closed: true })], [month("2026-11", "novembro", 0), month("2026-10", "outubro", 4, true)]);
  expect(headline(journal)).toBe("Outubro ficou com 4 pedras.");
  expect(headlineMonth(journal)?.closed).toBe(true);
});

test("paginar junta dias e meses sem repetir o mês que atravessa duas páginas", () => {
  const first = page([day("2026-11-01"), day("2026-10-28")], [month("2026-11", "novembro", 1), month("2026-10", "outubro", 2)], "2026-10-28");
  const second = page([day("2026-10-20")], [month("2026-10", "outubro", 2)]);
  const merged = mergeJournal([first, second])!;
  expect(merged.months.map((item) => item.month)).toEqual(["2026-11", "2026-10"]);
  expect(merged.days.map((item) => item.date)).toEqual(["2026-11-01", "2026-10-28", "2026-10-20"]);
  expect(chapters(merged).map((item) => [item.label, item.days.length])).toEqual([["Novembro", 1], ["Outubro", 2]]);
  expect(mergeJournal([])).toBeNull();
});

test("capítulo de outro ano leva o ano no nome", () => {
  const journal = page([day("2025-12-20")], [month("2025-12", "dezembro", 1)]);
  expect(chapters(journal)[0].label).toBe("Dezembro de 2025");
});

test("dias colados não têm trecho a mais; dias distantes alongam a estrada, sem passar do limite", () => {
  expect(roadGap("2026-11-09", "2026-11-08")).toBe(0);
  expect(roadGap("2026-11-09", "2026-11-05")).toBe(36);
  expect(roadGap("2026-11-09", "2026-09-01")).toBe(96);
});

test("a estrada volta aos mesmos pontos e não sai da coluna", () => {
  for (let i = 0; i < 18; i += 1) {
    expect(roadX(i)).toBeGreaterThanOrEqual(20);
    expect(roadX(i)).toBeLessThanOrEqual(80);
  }
  expect(roadX(1)).not.toBe(roadX(0));
});

test("o andarilho segue o horário de São Paulo", () => {
  expect(isNight(new Date("2026-11-09T14:00:00Z"))).toBe(false);
  expect(isNight(new Date("2026-11-09T22:00:00Z"))).toBe(true);
  expect(isNight(new Date("2026-11-09T07:00:00Z"))).toBe(true);
});

test("datas em português para o leitor de tela e a faixa da estação do mês", () => {
  expect(dayLabel("2026-11-09")).toBe("segunda-feira, 9 de novembro");
  expect(weekdayShort("2026-11-09")).toBe("seg");
  expect(seasonArt("2026-10")).toBe("/ilustracoes/09-ano-primavera");
  expect(seasonArt("2026-01")).toBe("/ilustracoes/06-ano-verao");
});
