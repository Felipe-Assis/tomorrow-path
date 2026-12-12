// Textos e contas da Semana (F-24). Manchete e subtítulo seguem a voz §6.4; "Logo ali" abre o
// Calendário como em dados-do-dia, D7. Os números vêm prontos da ficha do servidor.
import type { components } from "../../api/types";
import { money } from "../Dinheiro/model";
import { formatMinutes } from "../Tempo/Tarefas/format";

type S = components["schemas"];
export type WeekView = S["WeekView"];
export type WeekSheet = S["WeekSheet"];
export type DaySheet = S["DaySheet"];
export type Due = S["DueFact"];
export type Review = S["ReviewOut"];
export type ReviewIn = S["ReviewIn"];
export type Step = ReviewIn["step"];

export const STEPS: { key: Step; label: string; time: string }[] = [
  { key: "limpar", label: "Limpar", time: "5 min" },
  { key: "rever", label: "Rever", time: "5 a 10 min" },
  { key: "planejar", label: "Planejar", time: "5 a 10 min" },
];

const MONTHS = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const DAYS = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];
const SHORT = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];

/** Data civil sem fuso: "2026-10-19" vira meio-dia UTC, longe de qualquer virada de dia. */
function civil(iso: string): Date {
  return new Date(`${iso}T12:00:00Z`);
}

/** Dias em que a média se apoia; a média não vale pela semana ou pelo ano inteiros. */
export const measuredDays = (days: number) => `em ${days.toLocaleString("pt-BR")} ${days === 1 ? "dia" : "dias"} com medida`;

export function addDays(iso: string, days: number): string {
  const value = civil(iso);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}

export function mondayOf(iso: string): string {
  return addDays(iso, -((civil(iso).getUTCDay() + 6) % 7));
}

const dd = (iso: string) => iso.slice(8, 10);
const ddmm = (iso: string) => `${dd(iso)}/${iso.slice(5, 7)}`;
const dayNumber = (iso: string) => { const n = Number(dd(iso)); return n === 1 ? "1º" : String(n); };
const monthName = (iso: string) => MONTHS[Number(iso.slice(5, 7)) - 1];

export function kicker(start: string): { long: string; short: string } {
  const end = addDays(start, 6);
  const sameMonth = start.slice(0, 7) === end.slice(0, 7);
  return {
    long: sameMonth
      ? `${dayNumber(start)} a ${dayNumber(end)} de ${monthName(end)}`
      : `${dayNumber(start)} de ${monthName(start)} a ${dayNumber(end)} de ${monthName(end)}`,
    short: sameMonth ? `${Number(dd(start))} a ${dd(end)}/${end.slice(5, 7)}` : `${ddmm(start)} a ${ddmm(end)}`,
  };
}

export function dayShort(iso: string): string {
  return `${SHORT[civil(iso).getUTCDay()]} ${Number(dd(iso))}`;
}

export function dayLong(iso: string): string {
  return `${DAYS[civil(iso).getUTCDay()]}, ${Number(dd(iso))} de ${monthName(iso)}`;
}

const isCurrent = (view: WeekView) => view.week_start === view.current_week;

export function headline(view: WeekView): string {
  const { sheet } = view;
  // Semana sem nada planejado, feito ou de hábito (o primeiro uso, por exemplo): "nenhuma tarefa
  // feita" soaria como cobrança.
  if (!sheet.planned_count && !sheet.planned_min && !sheet.done_count && !sheet.habits.length && !sheet.over_limit.length) {
    return view.week_start < view.current_week ? "A semana ficou em branco." : "A semana ainda está em branco.";
  }
  const done = sheet.done_count;
  const when = isCurrent(view) ? "até agora" : "na semana";
  const first = done === 0 ? `Nenhuma tarefa feita ${when}.` : `${done} ${done === 1 ? "tarefa feita" : "tarefas feitas"} ${when}.`;
  const over = view.sheet.over_limit.map((item) => item.category);
  if (!over.length) return first;
  if (over.length === 1) return `${first} ${over[0]} passou do limite.`;
  if (over.length === 2) return `${first} ${over[0]} e ${over[1]} passaram do limite.`;
  return `${first} ${over[0]} e mais ${over.length - 1} passaram do limite.`;
}

/** Pares [número, rótulo] do subtítulo; o número vai em negrito na tela. */
export function subline(view: WeekView): [string | null, string][] {
  const { sheet } = view;
  const parts: [string | null, string][] = [[formatMinutes(sheet.planned_min), "planejadas"], [money(sheet.spent_cents), "de saídas"]];
  if (sheet.pending_cents > 0) parts.push([money(sheet.pending_cents), "a revisar"]);
  // Só com a agenda conectada o app sabe que o domingo não tem compromisso (dados-do-dia, "Fatos").
  if (sheet.sunday_without_agenda) parts.push([null, "domingo sem agenda"]);
  return parts;
}

export function share(day: DaySheet): number | null {
  if (!day.window_min) return null;
  return Math.round((day.planned_min / day.window_min) * 100);
}

export function dayAria(day: DaySheet): string {
  const name = `${DAYS[civil(day.date).getUTCDay()]}, ${Number(dd(day.date))}`;
  const state = day.state === "hoje" ? ", hoje" : day.state === "futuro" ? ", ainda pela frente" : "";
  const pct = share(day);
  const parts = [`${name}${state}: ${pct === null ? "" : `${pct} % do dia, `}${formatMinutes(day.planned_min)} planejadas.`];
  if (day.areas.length) {
    const areas = day.areas.map((area, index) => {
      const label = area.name ?? "sem área";
      return `${index ? label.toLowerCase() : label} ${formatMinutes(area.minutes)}`;
    });
    parts.push(`${areas.join(", ")}.`);
  }
  return parts.join(" ");
}

export interface DueRow {
  key: string;
  icon: "fatura-fecha" | "vencimento";
  label: string;
  value: string;
  to: string;
}

export function dueLink(due: Due): string {
  if (due.kind === "fatura_fecha") return `/mes/${due.on.slice(0, 7)}?dia=${due.on}`;
  if (due.kind === "fatura_vence") return `/mes/${due.month}#vencimentos`;
  return `/mes/${due.month}?dia=${due.on}#vencimentos`;
}

function when(iso: string, today: string): string {
  if (iso === today) return "hoje";
  if (iso === addDays(today, 1)) return "amanhã";
  return ddmm(iso);
}

export function dueRows(view: WeekView): DueRow[] {
  const invoices = new Set(view.sheet.upcoming.filter((due) => due.kind !== "conta").map((due) => due.name));
  return view.sheet.upcoming.map((due, index) => {
    const named = invoices.size > 1 ? `${due.name} ` : "Fatura ";
    const label = due.kind === "fatura_fecha" ? `${named}fecha` : due.kind === "fatura_vence" ? `${named}vence` : due.name;
    return {
      key: `${due.kind}-${due.on}-${index}`,
      icon: due.kind === "fatura_fecha" ? "fatura-fecha" : "vencimento",
      label,
      value: when(due.on, view.today),
      to: dueLink(due),
    };
  });
}

export function stepCard(view: WeekView, step: Step | "curta"): { title: string; meta: string } {
  const { sheet } = view;
  if (step === "curta") {
    return { title: "A semana em 5 minutos", meta: "Confira os números acima e conclua. A versão curta conta como revisão." };
  }
  if (step === "limpar") {
    const count = view.left_open.length;
    if (!count) return { title: "Nenhuma tarefa ficou aberta nesta semana.", meta: "Nada para limpar. Siga para rever os números." };
    const names = view.left_open.slice(0, 3).map((task) => task.title).join(" · ");
    return {
      title: count === 1 ? "Ficou 1 tarefa aberta nesta semana." : `Ficaram ${count} tarefas abertas nesta semana.`,
      meta: count > 3 ? `${names} e mais ${count - 3}` : names,
    };
  }
  if (step === "rever") {
    const [over] = sheet.over_limit;
    if (!over) {
      return { title: "Nenhuma categoria passou do limite.", meta: `${money(sheet.spent_cents)} de saídas e ${formatMinutes(sheet.planned_min)} planejadas na semana.` };
    }
    const next = MONTHS[(Number(view.today.slice(5, 7))) % 12];
    return {
      title: `${over.category} passou do limite em ${money(over.exceeded_cents)}`,
      meta: `${money(over.spent_cents)} de ${money(over.limit_cents)} até agora. Subir o limite ou gastar menos em ${next}?`,
    };
  }
  const planned = sheet.next_days.reduce((sum, item) => sum + item.planned_min, 0);
  return {
    title: "Planejar a próxima semana",
    meta: planned ? `${formatMinutes(planned)} já planejadas para a semana que vem.` : "Nada planejado ainda para a semana que vem.",
  };
}

export interface NextFit {
  icon: "concluido" | "andamento" | "atencao" | "circulo" | "tempo";
  text: string;
  /** Ressalva do número, coerente com o aviso do Hoje; não suspende o veredito. */
  note: string | null;
  links: ("horarios" | "metas")[];
}

/** Sobra no singular até 1 h 59, como se diz: "Sobra 1 h 30", "Sobram 14 h". */
function leftover(minutes: number): string {
  if (minutes <= 0) return "Não sobra tempo";
  return `${minutes >= 60 && minutes < 120 ? "Sobra" : "Sobram"} ${formatMinutes(minutes)}`;
}

function caveat(sheet: WeekSheet): string | null {
  const unestimated = sheet.next_days.reduce((sum, day) => sum + day.unestimated_count, 0);
  const parts = [];
  if (unestimated) parts.push(unestimated === 1 ? "1 tarefa sem estimativa ficou fora da conta." : `${unestimated} tarefas sem estimativa ficaram fora da conta.`);
  if (!sheet.next_coverage_complete) parts.push(sheet.calendar_connected ? "A agenda não está em dia." : "Sem agenda conectada, só as janelas contam.");
  return parts.length ? parts.join(" ") : null;
}

/** "A semana que vem cabe?" (S-04): o veredito vem da ficha; sem dado, diz o que falta. */
export function nextFit(sheet: WeekSheet): NextFit {
  const windows = sheet.next_window_missing_count;
  const goals = sheet.goals.length ? sheet.next_goal_missing_count : 0;
  const free = sheet.next_free_min;
  const asked = sheet.next_goal_minutes;
  if (windows || goals || free === null) {
    const missing = [
      windows && `o horário de ${windows} ${windows === 1 ? "dia" : "dias"}`,
      goals && `${windows ? "o tempo" : "informar o tempo"} de ${goals} ${goals === 1 ? "meta" : "metas"}`,
    ].filter(Boolean).join(" e ");
    return {
      icon: "circulo",
      text: `Falta ${missing}${sheet.goals.length ? " para saber se cabe" : ""}.`,
      note: null,
      links: windows ? (goals ? ["horarios", "metas"] : ["horarios"]) : ["metas"],
    };
  }
  const note = caveat(sheet);
  if (!sheet.next_fit || asked === null) return { icon: "tempo", text: `${leftover(free)}.`, note, links: ["metas"] };
  const total = sheet.goals.reduce((sum, goal) => sum + (goal.next_week_minutes ?? 0), 0);
  const head = asked === 0
    ? `As tarefas já cobrem o tempo das metas. ${leftover(free)}.`
    : `${leftover(free)} e as metas ${asked < total ? "ainda " : ""}pedem ${formatMinutes(asked)}.`;
  if (sheet.next_fit === "cabe") return { icon: "concluido", text: `${head} Cabe.`, note, links: ["metas"] };
  if (sheet.next_fit === "apertado") return { icon: "andamento", text: `${head} Fica apertado, só cabe usando a margem.`, note, links: ["metas"] };
  const shortfall = sheet.next_shortfall_min ?? asked - free;
  const explanation = shortfall > 0 ? `Não cabe por ${formatMinutes(shortfall)}.` : "A semana está sobrecarregada.";
  const detail = asked === 0 ? "As tarefas já cobrem o tempo das metas." : head;
  return { icon: "atencao", text: `${detail} ${explanation}`, note, links: ["metas"] };
}
