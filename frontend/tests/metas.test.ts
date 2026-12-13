// Telas de Metas (WP 3.7, F-30 a F-33): textos e contas puras das telas.
// Fontes: 02-voz-e-tom §6.2 regra 6 e §6.4 (Metas, Detalhe), 03 §5.3 e §5.4, dados-do-dia "Fatos",
// MASTER invariante 5 (status com ícone e texto), 01 Princípio 4 (pausar e desistir sem culpa).
import { expect, test } from "vitest";
import { formatMinutes } from "../src/views/Tempo/Tarefas/format";
import {
  adjustment,
  areaSlug,
  count,
  detailHeadline,
  hours,
  listCount,
  money,
  paceLabel,
  shortDate,
  status,
  summaryHeadline,
  weeksText,
  weekBounds,
  weeklyMinutes,
  weeklyProgress,
  type GoalLike,
} from "../src/views/Metas/model";

function goal(extra: Partial<GoalLike> = {}): GoalLike {
  return {
    id: 1, title: "Ler 24 livros em 2026", unit: "livro", target: "24", initial_value: "0", state: "ativa",
    start_date: "2026-01-01", due_date: "2026-12-31", pace: "0.5", tolerance: "1",
    effort_minutes: 240, period_days: 7, remaining_minutes: null, contribution_cents: 9000,
    progress_source: "manual", ...extra,
  } as GoalLike;
}

test("horas e dinheiro no formato da voz", () => {
  expect(hours(120)).toBe("2 h");
  expect(hours(90)).toBe("1 h 30");
  expect(hours(0)).toBe("0 h");
  expect(money(3840000)).toBe("R$ 38.400");
  expect(money(252965)).toBe("R$ 2.529,65");
  expect(money(149000)).toBe("R$ 1.490");
});

test("contagem diz o quê", () => {
  expect(count("19", "24", "livro")).toBe("19 de 24 livros");
  expect(count("1", "1", "livro")).toBe("1 de 1 livro");
  expect(count("2", "5", "jogo")).toBe("2 de 5 jogos");
  expect(count("3840000", "6000000", "BRL")).toBe("R$ 38.400 de R$ 60.000");
  expect(count("12", "30", "item")).toBe("12 de 30");
  expect(count(null, "30", "item")).toBe("30 no total");
});

test("datas curtas no ano, com ano fora dele", () => {
  expect(shortDate("2026-12-31", "2026-10-24")).toBe("31/12");
  expect(shortDate("2027-03-31", "2026-10-24")).toBe("31/03/2027");
});

test("semana de segunda a domingo em volta de hoje", () => {
  expect(weekBounds("2026-10-24")).toEqual({ from: "2026-10-19", to: "2026-10-25" });
  expect(weekBounds("2026-10-19")).toEqual({ from: "2026-10-19", to: "2026-10-25" });
  expect(weekBounds("2026-10-25")).toEqual({ from: "2026-10-19", to: "2026-10-25" });
});

test("horas por semana da meta: zero é zero, sem estimativa é desconhecido", () => {
  expect(weeklyMinutes({ effort_minutes: 240, period_days: 7, remaining_minutes: null })).toBe(240);
  expect(weeklyMinutes({ effort_minutes: 60, period_days: 1, remaining_minutes: null })).toBe(420);
  expect(weeklyMinutes({ effort_minutes: 0, period_days: null, remaining_minutes: null })).toBe(0);
  expect(weeklyMinutes({ effort_minutes: null, period_days: null, remaining_minutes: 0 })).toBe(0);
  expect(weeklyMinutes({ effort_minutes: null, period_days: null, remaining_minutes: 600 })).toBeNull();
});

test("pílula de status com ícone e texto, sem vermelho", () => {
  expect(status({ status: "no_ritmo", difference: "-0.5" }, "livro")).toEqual({ tone: "progress", icon: "andamento", text: "No ritmo" });
  expect(status({ status: "atras_do_ritmo", difference: "-3" }, "item")).toEqual({ tone: "attention", icon: "atencao", text: "Atrás do ritmo por 3" });
  expect(status({ status: "atras_do_ritmo", difference: "-2.4" }, "livro").text).toBe("Atrás do ritmo por 3 livros");
  expect(status({ status: "atras_do_ritmo", difference: "-1" }, "livro").text).toBe("Atrás do ritmo por 1 livro");
  expect(status({ status: "sem_ritmo", difference: null }, "jogo")).toEqual({ tone: "neutral", icon: "circulo", text: "Sem prazo" });
  expect(status({ status: "pausada", difference: null }, "item", "02/10")).toEqual({ tone: "neutral", icon: "pausa", text: "Pausada desde 02/10" });
  expect(status({ status: "concluida", difference: null }, "item", "28/03")).toEqual({ tone: "done", icon: "concluido", text: "Concluída em 28/03" });
  expect(status({ status: "desisti", difference: null }, "item", "15/08")).toEqual({ tone: "neutral", icon: "encerrado", text: "Encerrada em 15/08" });
  expect(status({ status: "dados_insuficientes", difference: null }, "livro").text).toBe("Sem registro");
});

test("manchete da lista: cabe e não cabe só no presente, com a medida", () => {
  expect(summaryHeadline({ time: "nao_cabe", missingMinutes: 120, money: "cabe", adjusted: false }))
    .toBe("Cabem no dinheiro, mas faltam 2 h por semana.");
  expect(summaryHeadline({ time: "cabe", missingMinutes: 0, money: "cabe", adjusted: true }))
    .toBe("Agora cabem todas, no dinheiro e no tempo.");
  expect(summaryHeadline({ time: "cabe", missingMinutes: 0, money: "cabe", adjusted: false }))
    .toBe("Cabem todas, no dinheiro e no tempo.");
  expect(summaryHeadline({ time: "cabe", missingMinutes: 0, money: "nao_cabe", missingCents: 30000, adjusted: false }))
    .toBe("Cabem no tempo, mas faltam R$ 300 por mês.");
  expect(summaryHeadline({ time: "dados_insuficientes", missingMinutes: null, money: "cabe", adjusted: false }))
    .toBe("Cabem no dinheiro. Falta saber o tempo.");
  expect(summaryHeadline({ time: "dados_insuficientes", missingMinutes: null, money: "dados_insuficientes", adjusted: false }))
    .toBe("Ainda não dá para dizer se as metas cabem.");
  for (const text of [
    summaryHeadline({ time: "nao_cabe", missingMinutes: 90, money: "nao_cabe", missingCents: 10000, adjusted: false }),
  ]) {
    expect(text).toBe("Faltam 1 h 30 por semana e R$ 100 por mês.");
    expect(text).not.toMatch(/[;:!]/);
  }
});

test("ajuste sugerido tira as horas da meta que mais pede", () => {
  const rpg = goal({ id: 3, title: "Zerar 5 jogos do backlog de RPG", unit: "jogo", effort_minutes: 360, period_days: 7, remaining_minutes: 3600 });
  const livros = goal({ id: 1, effort_minutes: 240, period_days: 7 });
  const japones = goal({ id: 2, title: "Terminar o curso de japonês", effort_minutes: 120, period_days: 7 });
  const result = adjustment([livros, japones, rpg], 120, { 1: 0, 2: 0, 3: 0 }, { 1: 240, 2: 120, 3: 360 });
  expect(result).toEqual({ goal: rpg, from: 360, to: 240, weeksBefore: 10, weeksAfter: 15, effortMinutes: 240 });
  expect(adjustment([livros], 600, { 1: 0 }, { 1: 240 })).toBeNull();
});

test("semanas no singular e prazo de zero semanas sem número", () => {
  expect(weeksText(1)).toBe("1 semana");
  expect(weeksText(5)).toBe("5 semanas");
  expect(detailHeadline({ status: "no_ritmo", remaining: "2", unit: "livro", weeksLeft: 1 })).toBe("Faltam 2 livros em 1 semana, e você está no ritmo.");
  expect(detailHeadline({ status: "no_ritmo", remaining: "2", unit: "livro", weeksLeft: 0 })).toBe("Faltam 2 livros nesta semana, e você está no ritmo.");
});

test("horas com dois dígitos nos minutos, igual ao Hoje", () => {
  expect(hours(65)).toBe("1 h 05");
  expect(hours(90)).toBe("1 h 30");
  expect(hours(45)).toBe("45 min");
  expect(hours(0)).toBe("0 h");
  expect(formatMinutes(65)).toBe("1 h 05");
});

test("manchete do detalhe fecha com o estado", () => {
  expect(detailHeadline({ status: "no_ritmo", remaining: "5", unit: "livro", weeksLeft: 10 })).toBe("Faltam 5 livros em 10 semanas, e você está no ritmo.");
  expect(detailHeadline({ status: "atras_do_ritmo", remaining: "18", unit: "item", weeksLeft: 22, behind: "3" })).toBe("Faltam 18 em 22 semanas, 3 atrás do ritmo.");
  expect(detailHeadline({ status: "sem_ritmo", remaining: "3", unit: "jogo", weeksLeft: null })).toBe("Faltam 3 jogos, sem prazo.");
  expect(detailHeadline({ status: "pausada", remaining: "7", unit: "item", weeksLeft: null })).toBe("Meta pausada, faltam 7.");
  expect(detailHeadline({ status: "concluida", remaining: "0", unit: "livro", weeksLeft: null })).toBe("Meta concluída.");
  expect(detailHeadline({ status: "no_ritmo", remaining: "2160000", unit: "BRL", weeksLeft: null })).toBe("Faltam R$ 21.600, e você está no ritmo.");
});

test("lista finita com porcentagem", () => {
  expect(listCount({ completed: 4, total: 10, abandoned: 0, percent: "40" }, "filme")).toBe("4 de 10 vistos · 40%");
  expect(listCount({ completed: 1, total: 4, abandoned: 1, percent: "25" }, "serie")).toBe("1 de 4 vista · 1 encerrada · 25%");
  expect(listCount({ completed: 1, total: 3, abandoned: 1, percent: "33.3333" }, "curso")).toBe("1 de 3 concluído · 1 encerrado · 33%");
  expect(listCount({ completed: 0, total: 0, abandoned: 0, percent: null }, "filme")).toBe("Nenhum filme ainda");
});

test("área da vida vira a cor da classe só quando o nome é conhecido", () => {
  expect(areaSlug("Hobbies")).toBe("vida-hobbies");
  expect(areaSlug("Saúde")).toBe("vida-saude");
  expect(areaSlug("Família")).toBe("vida-familia");
  expect(areaSlug("Viagens")).toBeNull();
});


test("ajuste respeita o piso das tarefas e o arredondamento do período", () => {
  const item = goal({ effort_minutes: 600 });
  expect(adjustment([item], 12, { 1: 600 }, { 1: 600 })).toBeNull();
  expect(adjustment([item], 12, { 1: 589 }, { 1: 600 })).toBeNull();
  expect(adjustment([item], 12, { 1: 588 }, { 1: 600 })?.to).toBe(588);
  expect(adjustment([item], 0, { 1: 0 }, { 1: 600 })).toBeNull();
  expect(adjustment([item], 12, { 1: null }, { 1: 600 })).toBeNull();
  expect(adjustment([item], 12, undefined, { 1: 600 })).toBeNull();
  const daily = goal({ effort_minutes: 100, period_days: 1 });
  const result = adjustment([daily], 12, { 1: 0 }, { 1: 700 });
  expect(result).not.toBeNull();
  expect(700 - weeklyMinutes({ ...daily, effort_minutes: result!.effortMinutes })!).toBeGreaterThanOrEqual(12);
});

test("ajuste não promete a redução de sete dias para uma semana parcial", () => {
  expect(adjustment([goal({ effort_minutes: 600 })], 12, { 1: 0 }, { 1: 86 })).toBeNull();
});

test("ritmo semanal ignora observações substituídas e não acumula semanas", () => {
  const item = goal({ due_date: null, pace: "4", unit: "livro" });
  const point = (id: number, at: string, value: string, supersedes_id: number | null = null) => ({ id, goal_id: 1, observed_at: at, value, supersedes_id, source: "manual" as const, quality: "measured" as const, source_key: String(id), unit: "livro" as const });
  const observations = [point(1, "2026-10-18T12:00:00Z", "1"), point(2, "2026-10-24T12:00:00Z", "9"), point(3, "2026-10-23T12:00:00Z", "3", 2)];
  expect(weeklyProgress(item, "2026-10-24", observations)).toBe("Nesta semana, 2 de 4 livros.");
  expect(weeklyProgress(item, "2026-10-26", observations)).toBe("Nada registrado nesta semana (o alvo é 4 livros).");
  expect(weeklyProgress({ ...item, pace: null }, "2026-10-24", observations)).toBe("Sem prazo nem ritmo.");
});

test("o campo de avanço semanal diz a unidade da meta", () => {
  expect(paceLabel("minuto")).toBe("Avança por semana (minutos)");
  expect(paceLabel("BRL")).toBe("Avança por semana (R$)");
  expect(paceLabel("item")).toBe("Avança por semana");
});
