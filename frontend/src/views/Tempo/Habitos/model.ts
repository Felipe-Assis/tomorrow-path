// Textos e regras puras da tela de hábitos (F-23). A força e o aviso vêm calculados da API
// (03 §5.2, ADR-09); aqui só se escolhe a frase, na voz de 02-voz-e-tom.
import type { components } from "../../../api/types";

export type Habit = components["schemas"]["HabitOut"];
export type HabitDay = components["schemas"]["DayOut"];
export type HabitList = components["schemas"]["HabitList"];
export type DayState = "feito" | "minimo" | "sem-registro" | "aberto" | "pausado" | "antes";

function dateParts(iso: string): Date {
  const [year, month, day] = iso.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day));
}

export function shortDate(iso: string): string {
  const [, month, day] = iso.split("-");
  return `${day}/${month}`;
}

export function longDate(iso: string): string {
  return new Intl.DateTimeFormat("pt-BR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" })
    .format(dateParts(iso));
}

export function weekdayShort(iso: string): string {
  return new Intl.DateTimeFormat("pt-BR", { weekday: "short", timeZone: "UTC" }).format(dateParts(iso)).replace(".", "");
}

export function percent(strength: number): string {
  return `${Math.round(strength * 100)}%`;
}

export function frequencyText(n: number, d: number): string {
  if (d === 1) return "todo dia";
  if (d === 7) return `${n}× por semana`;
  return `${n} ${n === 1 ? "vez" : "vezes"} em ${d} dias`;
}

function today(habit: Habit): HabitDay {
  return habit.days[habit.days.length - 1];
}

export function markedToday(habit: Habit): boolean {
  const result = today(habit).result;
  return result === "feito" || result === "minimo";
}

/** Data civil de hoje em São Paulo, a mesma regra do `get_today` do servidor (03 §5.2). */
export function civilToday(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" })
    .format(now);
}

/** "A lista é de hoje às 14:30." ou, com a aba aberta desde outro dia, "A lista é de 24/10 às 14:30." */
export function staleListText(updatedAt: Date, now: Date = new Date()): string {
  const day = civilToday(updatedAt);
  const time = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit" }).format(updatedAt);
  return `A lista é de ${day === civilToday(now) ? "hoje" : shortDate(day)} às ${time}.`;
}

/**
 * Manchete (02 §6.2 regra 5): o nome do hábito, não a contagem; contagem só a partir de quatro.
 * "Hoje teve" não flexiona: o gênero do nome que a pessoa escolheu não é conhecido.
 */
export function headline(habits: Habit[]): string {
  const active = habits.filter((habit) => !habit.paused);
  if (active.length === 0) return "Todos os hábitos estão pausados.";
  const names = active.filter(markedToday).map((habit) => habit.name);
  if (names.length === 0) return "Nenhum hábito marcado hoje ainda.";
  if (names.length > 3) return `${names.length} hábitos marcados hoje.`;
  const last = names.pop();
  return `Hoje teve ${names.length ? `${names.join(", ")} e ${last}` : last}.`;
}

/** Subtítulo (02 §6.2): de 2 a 4 itens, o nome e a força, ou o nome e a pausa. */
export function subtitle(habits: Habit[]): string {
  return habits
    .slice(0, 4)
    .map((habit) => (habit.paused ? `${habit.name} pausado` : `${habit.name} ${percent(habit.strength)}`))
    .join(" · ");
}

/** Aviso depois de duas oportunidades vencidas seguidas (03 §5.2; texto combinado com o coordenador). */
export function missedNotice(habit: Habit): string | null {
  if (habit.paused || habit.missed_in_row < 2) return null;
  const { frequency_n: n, frequency_days: d } = habit;
  const vezes = `${n} ${n === 1 ? "vez" : "vezes"}`;
  if (d === 1) return "Os dois últimos dias ficaram sem registro. Se der hoje, a força volta a subir.";
  if (d === 7) return `As duas últimas semanas ficaram abaixo de ${vezes}. Esta semana ainda conta.`;
  return `Os dois últimos períodos de ${d} dias ficaram abaixo de ${vezes}. Este período ainda conta.`;
}

/** 02 §2, "Hábito pausado". */
export function pauseText(habit: Habit): string {
  const since = habit.pause ? ` desde ${shortDate(habit.pause.start_date)}` : "";
  return `${habit.name} pausado${since}. O histórico fica guardado.`;
}

/** Marcas parciais do período flexível em andamento, separadas da força (ADR-09). */
export function periodText(habit: Habit): string | null {
  const period = habit.open_period;
  if (!period) return null;
  const until = period.end ? ` até ${shortDate(period.end)}` : "";
  return `${period.done} de ${period.target} ${period.target === 1 ? "vez" : "vezes"}${until}`;
}

export function dayState(habit: Habit, day: HabitDay, todayIso: string): DayState {
  if (day.date < habit.start_date) return "antes";
  if (day.paused) return "pausado";
  if (day.result === "feito") return "feito";
  if (day.result === "minimo") return "minimo";
  return day.date === todayIso ? "aberto" : "sem-registro";
}

export const DAY_STATE_TEXT: Record<DayState, string> = {
  feito: "feito",
  minimo: "versão mínima",
  "sem-registro": "sem registro",
  aberto: "sem registro ainda",
  pausado: "pausado",
  antes: "antes do início",
};
