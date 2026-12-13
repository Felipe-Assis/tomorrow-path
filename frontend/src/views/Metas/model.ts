// Textos e contas puras das telas de Metas (WP 3.7). Voz: 02-voz-e-tom §4 (números e datas) e §6.2
// regra 6 ("cabe" só como veredito, no presente, com a medida); 01 Princípio 4 (sem vermelho).
import type { components } from "../../api/types";

export type Goal = components["schemas"]["Goal"];
export type GoalDetail = components["schemas"]["GoalDetail"];
export type GoalFit = components["schemas"]["GoalFit"];
export type Area = components["schemas"]["Area"];
export type Unit = Goal["unit"];
export type PaceStatus = GoalFit["pace"]["status"];
export type FitStatus = GoalFit["status"];
export type GoalLike = Pick<Goal, "id" | "title" | "unit" | "target" | "initial_value" | "state" | "start_date"
  | "due_date" | "pace" | "period_days" | "tolerance" | "effort_minutes" | "remaining_minutes"
  | "contribution_cents" | "progress_source">;

const UNITS: Record<Unit, [string, string]> = {
  item: ["", ""], livro: ["livro", "livros"], jogo: ["jogo", "jogos"], filme: ["filme", "filmes"],
  pagina: ["página", "páginas"], minuto: ["minuto", "minutos"], BRL: ["", ""],
};

const integer = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 0 });
const decimal = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 });

/** "2 h", "1 h 30", "0 h": a forma do Hoje (02-voz-e-tom, "Números do dia"); arredonda os minutos. */
export function hours(minutes: number): string {
  const total = Math.round(minutes);
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (h === 0 && m > 0) return `${m} min`;
  return m ? `${h} h ${String(m).padStart(2, "0")}` : `${h} h`;
}

/** "1 semana", "5 semanas". */
export function weeksText(weeks: number): string {
  return `${weeks} ${weeks === 1 ? "semana" : "semanas"}`;
}

/** Centavos inteiros; os centavos só aparecem quando existem ("R$ 38.400", "R$ 2.529,65"). */
export function money(cents: number | string): string {
  const value = BigInt(typeof cents === "string" ? cents.split(".")[0] : Math.round(cents));
  const negative = value < 0n;
  const abs = negative ? -value : value;
  const reais = (abs / 100n).toLocaleString("pt-BR");
  const rest = abs % 100n;
  return `${negative ? "−" : ""}R$ ${reais}${rest ? `,${String(rest).padStart(2, "0")}` : ""}`;
}

export function amountText(value: string, unit: Unit): string {
  if (unit === "BRL") return money(value);
  return Number(value) % 1 ? decimal.format(Number(value)) : integer.format(Number(value));
}

export function unitWord(unit: Unit, value: number): string {
  const [one, many] = UNITS[unit];
  return Math.abs(value) === 1 ? one : many;
}

/** O campo diz a unidade: em minutos, "3x por semana" digitado como 3 viraria 3 minutos. */
export function paceLabel(unit: Unit): string {
  const word = unit === "BRL" ? "R$" : unitWord(unit, 2);
  return word ? `Avança por semana (${word})` : "Avança por semana";
}

/** "19 de 24 livros", "R$ 38.400 de R$ 60.000"; sem o atual, só o alvo. */
export function count(current: string | null, target: string, unit: Unit): string {
  const word = unitWord(unit, Number(target));
  const tail = word ? ` ${word}` : "";
  if (current === null) return `${amountText(target, unit)}${tail} no total`;
  return `${amountText(current, unit)} de ${amountText(target, unit)}${tail}`;
}

/** "31/12" no ano de hoje, "31/03/2027" fora dele. */
export function shortDate(iso: string, today: string): string {
  const [year, month, day] = iso.slice(0, 10).split("-");
  return year === today.slice(0, 4) ? `${day}/${month}` : `${day}/${month}/${year}`;
}

function shift(iso: string, days: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

export function daysBetween(from: string, to: string): number {
  const at = (iso: string) => Date.UTC(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10)));
  return Math.round((at(to) - at(from)) / 86_400_000);
}

/** Semana de segunda a domingo que contém o dia (a mesma da Semana). */
export function weekBounds(today: string): { from: string; to: string } {
  const [y, m, d] = today.split("-").map(Number);
  const weekday = (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7;
  return { from: shift(today, -weekday), to: shift(today, 6 - weekday) };
}

/** Dia civil de São Paulo, qualquer que seja o fuso do navegador. */
export function civilToday(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(now);
}

/** Minutos por semana como o fit conta (03 §5.4): zero é zero, sem esforço é desconhecido. */
export function weeklyMinutes(goal: Pick<Goal, "effort_minutes" | "period_days" | "remaining_minutes">): number | null {
  if (goal.remaining_minutes === 0 || goal.effort_minutes === 0) return 0;
  if (goal.effort_minutes == null || goal.period_days == null) return null;
  return Math.ceil((goal.effort_minutes * 7) / goal.period_days);
}

/** Sem prazo, só o avanço observado nesta semana entra na comparação (decisão 45). */
export function weeklyProgress(goal: GoalLike, today: string, observations: components["schemas"]["GoalHistory"]["observations"] | undefined): string {
  if (!goal.pace || !goal.period_days) return "Sem prazo nem ritmo.";
  const target = (Number(goal.pace) * 7) / goal.period_days;
  const unit = unitWord(goal.unit, target) || (goal.unit === "item" ? "itens" : "");
  const targetText = `${amountText(String(target), goal.unit)}${unit ? ` ${unit}` : ""}`;
  const from = weekBounds(today).from;
  const replaced = new Set((observations ?? []).map(item => item.supersedes_id));
  const points = (observations ?? []).filter(item => !replaced.has(item.id) && item.source === goal.progress_source && item.value !== null && item.quality !== "unknown" && civilToday(new Date(item.observed_at)) <= today)
    .sort((a, b) => a.observed_at.localeCompare(b.observed_at));
  const before = points.filter(item => civilToday(new Date(item.observed_at)) < from).at(-1);
  const latest = points.filter(item => civilToday(new Date(item.observed_at)) >= from).at(-1);
  const baseline = before ? Number(before.value) : goal.start_date >= from ? Number(goal.initial_value) : null;
  if (!latest || baseline === null) return `Nada registrado nesta semana (o alvo é ${targetText}).`;
  const advanced = Math.max(0, Number(latest.value) - baseline);
  return `Nesta semana, ${amountText(String(advanced), goal.unit)} de ${targetText}.`;
}

export function milestoneReached(stone: GoalDetail["milestones"][number], current: number | null): boolean {
  return !!stone.done_at || (stone.target != null && current !== null && current >= Number(stone.target));
}

export type Tone = "progress" | "attention" | "neutral" | "done";
export type StatusIcon = "andamento" | "atencao" | "circulo" | "pausa" | "concluido" | "encerrado";

/** Pílula da meta (MASTER invariante 5): ícone + texto + cor; nenhuma é vermelha. */
export function status(
  pace: { status: PaceStatus; difference?: string | null },
  unit: Unit,
  since?: string,
): { tone: Tone; icon: StatusIcon; text: string } {
  switch (pace.status) {
    case "no_ritmo": return { tone: "progress", icon: "andamento", text: "No ritmo" };
    case "a_frente": return { tone: "progress", icon: "andamento", text: "À frente do ritmo" };
    case "atras_do_ritmo": {
      const behind = Math.ceil(Math.abs(Number(pace.difference ?? 0)));
      const value = unit === "BRL" ? money(behind) : String(behind);
      const word = unitWord(unit, behind);
      return { tone: "attention", icon: "atencao", text: `Atrás do ritmo por ${value}${word ? ` ${word}` : ""}` };
    }
    case "sem_ritmo": return { tone: "neutral", icon: "circulo", text: "Sem prazo" };
    case "pausada": return { tone: "neutral", icon: "pausa", text: since ? `Pausada desde ${since}` : "Pausada" };
    case "concluida": return { tone: "done", icon: "concluido", text: since ? `Concluída em ${since}` : "Concluída" };
    case "desisti": return { tone: "neutral", icon: "encerrado", text: since ? `Encerrada em ${since}` : "Encerrada" };
    default: return { tone: "neutral", icon: "circulo", text: "Sem registro" };
  }
}

/** Manchete da lista (V§6 6.4, Metas): uma ideia, sem dois-pontos nem ponto e vírgula. */
export function summaryHeadline(fit: {
  time: FitStatus; missingMinutes: number | null; money: FitStatus; missingCents?: number | null; adjusted: boolean;
}): string {
  const timeGap = fit.missingMinutes ? `${hours(fit.missingMinutes)} por semana` : "";
  const moneyGap = fit.missingCents ? `${money(fit.missingCents)} por mês` : "";
  if (fit.time === "cabe" && fit.money === "cabe") {
    return fit.adjusted ? "Agora cabem todas, no dinheiro e no tempo." : "Cabem todas, no dinheiro e no tempo.";
  }
  if (fit.time === "nao_cabe" && fit.money === "nao_cabe") return `Faltam ${timeGap} e ${moneyGap}.`;
  if (fit.time === "nao_cabe") {
    return fit.money === "cabe" ? `Cabem no dinheiro, mas faltam ${timeGap}.` : `Faltam ${timeGap}.`;
  }
  if (fit.money === "nao_cabe") {
    return fit.time === "cabe" ? `Cabem no tempo, mas faltam ${moneyGap}.` : `Faltam ${moneyGap}.`;
  }
  if (fit.money === "cabe") return "Cabem no dinheiro. Falta saber o tempo.";
  if (fit.time === "cabe") return "Cabem no tempo. Falta saber o dinheiro.";
  return "Ainda não dá para dizer se as metas cabem.";
}

export interface Adjustment {
  goal: GoalLike;
  from: number;
  to: number;
  weeksBefore: number | null;
  weeksAfter: number | null;
  /** O que gravar em `effort_minutes`, no mesmo período da meta. */
  effortMinutes: number;
}

/** Tira o que falta da meta que mais pede, se ela continuar com tempo (draft metas.html). */
export function adjustment(goals: GoalLike[], missing: number, taskMinutes: Record<string, number | null> | undefined, effectiveMinutes: Record<string, number | null> | undefined): Adjustment | null {
  if (missing <= 0 || !taskMinutes || !effectiveMinutes) return null;
  const ranked = goals
    .map((goal) => ({ goal, weekly: weeklyMinutes(goal) }))
    .filter((item): item is { goal: GoalLike; weekly: number } => item.weekly !== null && item.goal.period_days != null)
    .sort((a, b) => b.weekly - a.weekly);
  const pick = ranked.find((item) => {
    // Semanas com início ou pausa da meta não liberam uma redução de sete dias.
    if (effectiveMinutes[item.goal.id] !== item.weekly) return false;
    const floor = taskMinutes[item.goal.id];
    const effort = Math.floor(((item.weekly - missing) * item.goal.period_days!) / 7);
    const after = Math.ceil((effort * 7) / item.goal.period_days!);
    return floor != null && after >= 60 && item.weekly - Math.max(floor, after) >= missing;
  });
  if (!pick) return null;
  const effortMinutes = Math.floor(((pick.weekly - missing) * pick.goal.period_days!) / 7);
  const to = Math.ceil((effortMinutes * 7) / pick.goal.period_days!);
  const remaining = pick.goal.remaining_minutes;
  return {
    goal: pick.goal, from: pick.weekly, to,
    weeksBefore: remaining ? Math.ceil(remaining / pick.weekly) : null,
    weeksAfter: remaining ? Math.ceil(remaining / to) : null,
    effortMinutes,
  };
}

/** Manchete do detalhe (draft metas-detalhe.html): o que falta, e o estado fecha a frase. */
export function detailHeadline(goal: {
  status: PaceStatus; remaining: string; unit: Unit; weeksLeft: number | null; behind?: string;
}): string {
  const remaining = Number(goal.remaining);
  if (goal.status === "concluida" || (remaining <= 0 && goal.status !== "desisti")) return "Meta concluída.";
  if (goal.status === "desisti") return "Meta encerrada.";
  const word = unitWord(goal.unit, remaining);
  const what = `${amountText(goal.remaining, goal.unit)}${word ? ` ${word}` : ""}`;
  if (goal.status === "pausada") return `Meta pausada, faltam ${what}.`;
  // Com prazo de 0 semanas (vence nesta semana ou já passou), "em 0 semanas" soaria estranho.
  const span = goal.weeksLeft === null ? "" : goal.weeksLeft === 0 ? " nesta semana" : ` em ${weeksText(goal.weeksLeft)}`;
  if (goal.status === "no_ritmo" || goal.status === "a_frente") return `Faltam ${what}${span}, e você está no ritmo.`;
  if (goal.status === "atras_do_ritmo") return `Faltam ${what}${span}, ${goal.behind} atrás do ritmo.`;
  if (goal.status === "sem_ritmo") return `Faltam ${what}, sem prazo.`;
  return `Faltam ${what}${span}.`;
}

type ListProgress = components["schemas"]["ListProgress"];
type Domain = components["schemas"]["FiniteList"]["domain"];
const DONE: Record<Domain, [string, string, string]> = {
  filme: ["visto", "vistos", "filme"], serie: ["vista", "vistas", "série"], curso: ["concluído", "concluídos", "curso"],
};
const QUIT: Record<Domain, [string, string]> = {
  filme: ["deixado de lado", "deixados de lado"], serie: ["encerrada", "encerradas"], curso: ["encerrado", "encerrados"],
};

/** "4 de 10 vistos · 40%" (F-33, listas com %); o que foi encerrado fica no denominador. */
export function listCount(progress: ListProgress, domain: Domain): string {
  if (!progress.total) return `Nenhum ${DONE[domain][2]} ainda`;
  const [one, many] = DONE[domain];
  const parts = [`${progress.completed} de ${progress.total} ${progress.completed === 1 ? one : many}`];
  if (progress.abandoned) parts.push(`${progress.abandoned} ${progress.abandoned === 1 ? QUIT[domain][0] : QUIT[domain][1]}`);
  if (progress.percent != null) parts.push(`${integer.format(Math.round(Number(progress.percent)))}%`);
  return parts.join(" · ");
}

const AREAS = ["trabalho", "familia", "hobbies", "casa", "estudo", "saude", "pessoal", "dinheiro"];

/** Classe com cor no design system (`[data-cat="vida-…"]`); área de nome livre fica sem cor. */
export function areaSlug(name: string): string | null {
  const plain = name.normalize("NFD").replace(/\p{Diacritic}/gu, "").trim().toLowerCase();
  return AREAS.includes(plain) ? `vida-${plain}` : null;
}
