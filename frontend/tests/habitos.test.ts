// Tela de hábitos (WP 2.4, F-23): textos e regras puras da tela.
// Fontes: 03 §5.2 e ADR-09 (força, aviso depois de duas oportunidades vencidas), 01 Princípio 4
// (nada de streak), 02-voz-e-tom §2 ("Hábito pausado"), §3 (força, nunca sequência), §6.2.
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { expect, test } from "vitest";
import type { Habit } from "../src/views/Tempo/Habitos/model";
import {
  civilToday,
  dayState,
  frequencyText,
  headline,
  longDate,
  missedNotice,
  pauseText,
  percent,
  periodText,
  staleListText,
  subtitle,
} from "../src/views/Tempo/Habitos/model";

function habito(extra: Partial<Habit> = {}): Habit {
  const dias = ["2026-10-18", "2026-10-19", "2026-10-20", "2026-10-21", "2026-10-22", "2026-10-23", "2026-10-24"];
  return {
    id: 1, name: "Caminhada", trigger: "depois do café", minimum: "10 min", frequency_n: 1, frequency_days: 1,
    start_date: "2026-10-01", target: null, unit: null, archived: false, auto_rule: null, revision: 1,
    strength: 0.72, missed_in_row: 0, paused: false, pause: null, open_period: null,
    days: dias.map((date) => ({ date, result: null, paused: false })),
    ...extra,
  };
}

function marcado(base: Habit, result: "feito" | "minimo"): Habit {
  return { ...base, days: base.days.map((d, i) => (i === base.days.length - 1 ? { ...d, result } : d)) };
}

test("força em porcentagem inteira, sem arredondar o estado", () => {
  expect(percent(0.734538)).toBe("73%");
  expect(percent(0.72)).toBe("72%");
  expect(percent(0)).toBe("0%");
});

test("frequência no texto da voz", () => {
  expect(frequencyText(1, 1)).toBe("todo dia");
  expect(frequencyText(3, 7)).toBe("3× por semana");
  expect(frequencyText(2, 10)).toBe("2 vezes em 10 dias");
});

test("manchete diz o nome do hábito marcado, não a contagem (02 §6.2 regra 5)", () => {
  const leitura = habito({ id: 2, name: "Leitura antes de dormir", strength: 0.58 });
  expect(headline([habito(), leitura])).toBe("Nenhum hábito marcado hoje ainda.");
  expect(headline([marcado(habito(), "feito"), leitura])).toBe("Hoje teve Caminhada.");
  expect(headline([marcado(habito(), "minimo"), marcado(leitura, "feito")])).toBe("Hoje teve Caminhada e Leitura antes de dormir.");
  const violao = habito({ id: 3, name: "Violão" });
  expect(headline([marcado(habito(), "feito"), marcado(leitura, "feito"), marcado(violao, "feito")]))
    .toBe("Hoje teve Caminhada, Leitura antes de dormir e Violão.");
  // Com quatro ou mais, a lista de nomes passaria de 9 palavras: a contagem é a resposta.
  const quatro = [habito(), leitura, violao, habito({ id: 4, name: "Alongar" })].map((item) => marcado(item, "feito"));
  expect(headline(quatro)).toBe("4 hábitos marcados hoje.");
  expect(headline([habito({ paused: true })])).toBe("Todos os hábitos estão pausados.");
});

test("subtítulo diz o quê e quanto, até 4 itens", () => {
  const violao = habito({ id: 3, name: "Violão", paused: true, frequency_n: 3, frequency_days: 7 });
  expect(subtitle([habito(), habito({ id: 2, name: "Leitura", strength: 0.58 }), violao])).toBe(
    "Caminhada 72% · Leitura 58% · Violão pausado",
  );
  const muitos = Array.from({ length: 6 }, (_, i) => habito({ id: i, name: `H${i}` }));
  expect(subtitle(muitos).split(" · ")).toHaveLength(4);
});

test("aviso só depois de duas oportunidades vencidas, com o texto combinado", () => {
  expect(missedNotice(habito({ missed_in_row: 1 }))).toBeNull();
  expect(missedNotice(habito({ missed_in_row: 2 }))).toBe(
    "Os dois últimos dias ficaram sem registro. Se der hoje, a força volta a subir.",
  );
  expect(missedNotice(habito({ missed_in_row: 2, frequency_n: 3, frequency_days: 7 }))).toBe(
    "As duas últimas semanas ficaram abaixo de 3 vezes. Esta semana ainda conta.",
  );
  expect(missedNotice(habito({ missed_in_row: 3, frequency_n: 1, frequency_days: 7 }))).toBe(
    "As duas últimas semanas ficaram abaixo de 1 vez. Esta semana ainda conta.",
  );
  expect(missedNotice(habito({ missed_in_row: 2, frequency_n: 2, frequency_days: 10 }))).toBe(
    "Os dois últimos períodos de 10 dias ficaram abaixo de 2 vezes. Este período ainda conta.",
  );
  expect(missedNotice(habito({ missed_in_row: 2, paused: true }))).toBeNull();
});

test("pausa no texto da voz", () => {
  const pausa = { id: 9, habit_id: 3, start_date: "2026-10-02", end_date: null, reason: null, revision: 1 };
  expect(pauseText(habito({ name: "Violão", paused: true, pause: pausa }))).toBe(
    "Violão pausado desde 02/10. O histórico fica guardado.",
  );
});

test("período flexível aberto mostra as marcas parciais", () => {
  const h = habito({ frequency_n: 3, frequency_days: 7, open_period: { start: "2026-10-22", end: "2026-10-28", done: 2, target: 3 } });
  expect(periodText(h)).toBe("2 de 3 vezes até 28/10");
  expect(periodText(habito())).toBeNull();
});

test("estado de cada dia da faixa", () => {
  const h = habito({ start_date: "2026-10-20" });
  expect(dayState(h, h.days[0], "2026-10-24")).toBe("antes");
  expect(dayState(h, h.days[3], "2026-10-24")).toBe("sem-registro");
  expect(dayState(h, h.days[6], "2026-10-24")).toBe("aberto");
  expect(dayState(h, { ...h.days[5], result: "feito" }, "2026-10-24")).toBe("feito");
  expect(dayState(h, { ...h.days[5], result: "minimo" }, "2026-10-24")).toBe("minimo");
  expect(dayState(h, { ...h.days[5], result: "falta" }, "2026-10-24")).toBe("sem-registro");
  expect(dayState(h, { ...h.days[5], paused: true }, "2026-10-24")).toBe("pausado");
});

test("data do rótulo por extenso", () => {
  expect(longDate("2026-10-24")).toBe("sábado, 24 de outubro");
});

test("nenhum texto de streak ou contador que zera na tela", () => {
  // 01 Princípio 4; 02-voz-e-tom §3: "força", nunca sequência, streak, ofensiva ou recorde.
  const pasta = path.resolve(import.meta.dirname, "../src/views/Tempo/Habitos");
  const proibidos = [/streak/i, /sequ[êe]ncia/i, /ofensiva/i, /recorde\b/i, /dias seguidos/i, /quebrou/i, /zer(ou|ar|a)\b/i];
  for (const file of readdirSync(pasta)) {
    const texto = readFileSync(path.join(pasta, file), "utf8");
    proibidos.forEach((termo, numero) => expect(termo.test(texto), `${file}: termo ${numero + 1}`).toBe(false));
  }
});

test("PUT, PATCH e DELETE do cliente mandam o cabeçalho local", async () => {
  const { vi } = await import("vitest");
  const { del, patchJson, putJson } = await import("../src/api/client");
  const fetcher = vi.fn(async () => new Response('{"id":1}'));
  vi.stubGlobal("fetch", fetcher);
  await putJson("/api/time/habits/1/records/2026-10-24", { result: "feito" });
  await patchJson("/api/pauses/9", { expected_revision: 1 });
  await del("/api/time/habits/1/records/2026-10-24");
  const calls = fetcher.mock.calls as unknown as [string, RequestInit][];
  expect(calls.map(([, init]) => init.method)).toEqual(["PUT", "PATCH", "DELETE"]);
  for (const [, init] of calls) expect(new Headers(init.headers).get("X-TomorrowPath")).toBe("1");
  vi.unstubAllGlobals();
});

test("data civil de hoje no fuso de São Paulo, como o servidor (03 §5.2)", () => {
  // Revisão 2.4 M5: a janela aberta na virada do dia precisa perceber que a lista é de ontem.
  expect(civilToday(new Date("2026-10-25T02:50:00Z"))).toBe("2026-10-24");
  expect(civilToday(new Date("2026-10-25T03:10:00Z"))).toBe("2026-10-25");
});

test("aviso de lista antiga: hora de São Paulo e a data quando não é de hoje", () => {
  const updated = new Date("2026-10-24T17:30:00Z");
  expect(staleListText(updated, new Date("2026-10-24T20:00:00Z"))).toBe("A lista é de hoje às 14:30.");
  expect(staleListText(updated, new Date("2026-10-25T12:00:00Z"))).toBe("A lista é de 24/10 às 14:30.");
});
