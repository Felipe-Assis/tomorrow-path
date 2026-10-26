// Textos e contas puras do Hoje, do Encerramento e da volta (F-22). Os números vêm da API
// (03 §5.1); aqui só se escolhe a frase, na voz de 02-voz-e-tom §6.4 e "Números do dia".
import type { components } from "../../api/types";
import { formatMinutes } from "../Tempo/Tarefas/format";

export type TodayView = components["schemas"]["TodayView"];
export type TodayTask = components["schemas"]["TodayTask"];
export type TodayInvoice = components["schemas"]["TodayInvoice"];
export type AgendaEvent = components["schemas"]["AgendaEvent"];
export type CloseOut = components["schemas"]["CloseOut"];

/** A linha do dia vai das 05:00 à 01:00 do dia seguinte (decisão 12). */
export const LINE_START_HOUR = 5;
export const LINE_HOURS = 20;

const timeFormat = new Intl.DateTimeFormat("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" });

/** Hora local no formato 09:45 (GC §7). */
export function hm(value: Date | string): string {
  return timeFormat.format(typeof value === "string" ? new Date(value) : value);
}

export function shortDate(iso: string): string {
  const [, month, day] = iso.split("-");
  return `${day}/${month}`;
}

/** Instante de uma hora local do dia; "00:30" depois do começo cai no dia seguinte. */
export function localTime(date: string, hour: string, after?: string): Date {
  const value = new Date(`${date}T${hour}:00-03:00`);
  if (after && hour <= after) value.setUTCDate(value.getUTCDate() + 1);
  return value;
}

function plural(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`;
}

function open(view: TodayView): TodayTask[] {
  return view.tasks.filter((task) => task.state === "aberta");
}

export function headline(view: TodayView, now: Date): string {
  if (view.close_state === "encerrado") return "Dia encerrado.";
  if (now >= closeTime(view)) {
    const count = open(view).length;
    return count === 0 ? "Nenhuma tarefa ficou aberta hoje."
      : count === 1 ? "Ficou 1 tarefa para decidir." : `Ficaram ${count} tarefas para decidir.`;
  }
  const capacity = view.capacity;
  if (!capacity) {
    const count = open(view).length;
    return count ? `${plural(count, "tarefa", "tarefas")} para hoje.` : "Nenhuma tarefa para hoje.";
  }
  const saldo = capacity.saldo_min;
  if (saldo < 0) return `Hoje não cabe por ${formatMinutes(-saldo)}.`;
  if (saldo === 0) return "Hoje não sobra tempo.";
  return `Hoje ${saldo < 120 && saldo >= 60 ? "sobra" : "sobram"} ${formatMinutes(saldo)}.`;
}

export function subline(view: TodayView): string {
  const planned = view.capacity?.planejado_min ?? open(view).reduce((sum, task) => sum + (task.estimate_min ?? 0), 0);
  if (!view.capacity) return `Planejado ${formatMinutes(planned)}`;
  return `Livre ${formatMinutes(view.capacity.capacidade_min)} · Planejado ${formatMinutes(planned)}`;
}

/** Frase equivalente da barra planejado × livre (GC §8). */
export function barText(view: TodayView): string {
  const capacity = view.capacity!;
  const base = `Planejado ${formatMinutes(capacity.planejado_min)} de ${formatMinutes(capacity.capacidade_min)} livres`;
  return capacity.saldo_min < 0 ? `${base}, ${formatMinutes(-capacity.saldo_min)} além do livre.` : `${base}.`;
}

/** Posição em % na linha das 05:00 à 01:00; o fuso de São Paulo não tem horário de verão desde 2019. */
export function dayPosition(date: string, value: Date): number {
  const start = Date.parse(`${date}T0${LINE_START_HOUR}:00:00-03:00`);
  const percent = ((value.getTime() - start) / 60000 / (LINE_HOURS * 60)) * 100;
  return Math.min(100, Math.max(0, percent));
}

export function windowEnd(view: TodayView): Date | null {
  return view.window ? localTime(view.date, view.window.bed, view.window.wake) : null;
}

function closeTime(view: TodayView): Date {
  const end = windowEnd(view);
  const evening = localTime(view.date, view.window ? "22:00" : "20:00");
  return end && end < evening ? end : evening;
}

function lower(title: string): string {
  return title.charAt(0).toLocaleLowerCase("pt-BR") + title.slice(1);
}

function names(titles: string[]): string {
  if (titles.length < 2) return titles.join("");
  return `${titles.slice(0, -1).join(", ")} e ${titles[titles.length - 1]}`;
}

export type Step =
  | { kind: "event"; title: string; meta: string }
  | { kind: "task"; title: string; meta: string; task: TodayTask }
  | { kind: "empty" | "close" | "closed"; title: string; meta: string };

function byDue(a: TodayTask, b: TodayTask): number {
  return (a.due_on ?? "9999").localeCompare(b.due_on ?? "9999") || a.id - b.id;
}

export function nextStep(view: TodayView, now: Date): Step {
  const tasks = open(view).sort(byDue);
  if (view.close_state === "encerrado") {
    return { kind: "closed", title: "Dia encerrado", meta: "O que ficou já tem dia marcado." };
  }
  const end = windowEnd(view);
  if (now >= closeTime(view)) {
    const n = tasks.length;
    return n
      ? { kind: "close", title: n === 1 ? "Ficou 1 tarefa aberta hoje" : `Ficaram ${n} tarefas abertas hoje`, meta: "No encerramento você decide para quando ficam." }
      : { kind: "close", title: "Nenhuma tarefa ficou aberta hoje", meta: "Encerrar o dia leva um minuto." };
  }
  const busy = view.events.filter((event) => !event.transparent)
    .sort((a, b) => Date.parse(a.start) - Date.parse(b.start));
  const next = busy.find((event) => new Date(event.start) > now);
  if (next) {
    const start = new Date(next.start);
    const title = `${next.title} às ${hm(start)}, em ${formatMinutes(Math.ceil((start.getTime() - now.getTime()) / 60000))}`;
    if (!next.end || !view.window || !end) return { kind: "event", title, meta: "" };
    let after = new Date(Math.max(Date.parse(next.end), localTime(view.date, view.window.wake).getTime()));
    let until = end;
    // Estende o trecho ocupado por toda a cadeia de sobreposições, inclusive eventos em curso.
    for (const event of busy) {
      const start = new Date(event.start);
      if (start > after) {
        if (start < until) until = start;
        break;
      }
      if (!event.end) return { kind: "event", title, meta: "" };
      const finish = new Date(event.end);
      if (finish > after) after = finish;
    }
    if (until <= after) return { kind: "event", title, meta: "" };
    const free = Math.floor((until.getTime() - after.getTime()) / 60000);
    const fit: string[] = [];
    let used = 0;
    for (const task of tasks) {
      if (task.estimate_min == null || used + task.estimate_min > free) break;
      used += task.estimate_min;
      fit.push(lower(task.title));
    }
    const meta = fit.length
      ? `Depois ficam ${formatMinutes(free)} livres para ${names(fit)}.`
      : `Depois ficam ${formatMinutes(free)} livres, até as ${hm(until)}.`;
    return { kind: "event", title, meta };
  }
  const [first, ...rest] = tasks;
  if (first) {
    const parts = [];
    if (first.due_on) parts.push(first.due_on === view.date ? "Vence hoje." : `Vence ${shortDate(first.due_on)}.`);
    parts.push(rest.length ? `Depois ${rest.length === 1 ? "fica 1 tarefa" : `ficam ${rest.length} tarefas`} para hoje.` : "É a única tarefa de hoje.");
    const title = first.estimate_min ? `${first.title}, ${formatMinutes(first.estimate_min)}` : first.title;
    return { kind: "task", title, meta: parts.join(" "), task: first };
  }
  return { kind: "empty", title: "Nenhuma tarefa para hoje", meta: "O que for preciso fazer hoje entra pelo Anotar." };
}

export function invoiceText(invoice: TodayInvoice, today: string): string {
  if (invoice.closes_on === today) return `fecha hoje · vence ${shortDate(invoice.due_on)}`;
  if (invoice.due_on === today) return "vence hoje";
  return `vence ${shortDate(invoice.due_on)}`;
}

function addDays(iso: string, days: number): string {
  const value = new Date(`${iso}T12:00:00Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}

/** Volta: tarefas de dias anteriores e pelo menos um dia inteiro sem abrir o Hoje. */
export function isVolta(view: TodayView): boolean {
  return view.carried.length > 0 && !!view.previous_open_on && view.previous_open_on < addDays(view.date, -1);
}

export function absence(view: TodayView): string {
  const from = view.previous_open_on!;
  const to = addDays(view.date, -1);
  if (from.slice(0, 7) === to.slice(0, 7)) return `de ${from.slice(8)} a ${shortDate(to)}`;
  return `de ${shortDate(from)} a ${shortDate(to)}`;
}

export function voltaHeadline(count: number): string {
  if (count === 0) return "Tudo resolvido. Nada se perdeu.";
  return `${count === 1 ? "Ficou 1 tarefa" : `Ficaram ${count} tarefas`} de dias anteriores. Nada se perdeu.`;
}

/** Sem a agenda de amanhã (2.1), a manchete não diz nada sobre ela. */
export function closeHeadline(openCount: number, closedAt: string | null): string {
  if (closedAt) return `Dia encerrado às ${hm(closedAt)}.`;
  if (openCount === 0) return "Dia fechado. Nada ficou para trás.";
  return openCount === 1 ? "Ficou 1 tarefa." : `Ficaram ${openCount} tarefas.`;
}

export { addDays, formatMinutes, plural };
