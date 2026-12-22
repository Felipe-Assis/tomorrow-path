import type { components } from "../api/types";

export type Operation = components["schemas"]["Capture"] | components["schemas"]["HabitMark"];
type Today = components["schemas"]["TodayView"];
export interface MobileToday {
  date: string;
  read_at: string;
  events: Pick<Today["events"][number], "title" | "start" | "end" | "transparent" | "all_day">[];
  tasks: Pick<Today["tasks"][number], "id" | "title" | "state" | "planned_on" | "due_on" | "estimate_min">[];
  habits: components["schemas"]["TodayHabit"][];
}

function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Dados inválidos.");
  return value as Record<string, unknown>;
}
function text(value: unknown): string {
  if (typeof value !== "string") throw new Error("Texto inválido.");
  return value;
}
function civil(value: unknown): string {
  const result = text(value);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(result) || !Number.isFinite(Date.parse(result)) || new Date(result).toISOString().slice(0, 10) !== result) throw new Error("Data inválida.");
  return result;
}
function id(value: unknown): number {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 1) throw new Error("Número inválido.");
  return value;
}
function list(value: unknown): Record<string, unknown>[] {
  if (!Array.isArray(value)) throw new Error("Lista inválida.");
  return value.map(record);
}

/** Lista positiva, inclusive dentro das coleções: a resposta completa nunca vai ao disco. */
export function projectToday(value: unknown, readAt: string): MobileToday {
  const view = record(value);
  if (!Number.isFinite(Date.parse(readAt))) throw new Error("Leitura inválida.");
  return {
    date: civil(view.date), read_at: readAt,
    events: list(view.events).map(e => ({ title: text(e.title), start: text(e.start), end: e.end == null ? null : text(e.end), transparent: e.transparent === true, all_day: e.all_day === true })),
    tasks: list(view.tasks).map(t => {
      if (!["aberta", "feita", "largada"].includes(text(t.state))) throw new Error("Estado inválido.");
      return { id: id(t.id), title: text(t.title), state: t.state as "aberta" | "feita" | "largada", planned_on: t.planned_on == null ? null : civil(t.planned_on), due_on: t.due_on == null ? null : civil(t.due_on), estimate_min: t.estimate_min == null ? null : id(t.estimate_min) };
    }),
    habits: list(view.habits ?? []).map(h => {
      if (h.result != null && !["feito", "minimo", "falta"].includes(text(h.result))) throw new Error("Marca inválida.");
      return { id: id(h.id), name: text(h.name), minimum: h.minimum == null ? null : text(h.minimum), result: h.result == null ? null : h.result as "feito" | "minimo" | "falta", paused: h.paused === true };
    }),
  };
}

export function normalizeOperation(value: unknown): Operation {
  const item = record(value);
  const client_id = text(item.client_id);
  const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (!uuid.test(client_id)) throw new Error("Identificador inválido.");
  const keys = item.kind === "task" ? ["kind", "client_id", "title", "planned_on", "due_on", "estimate_min"] : ["kind", "client_id", "habit_id", "day", "result", "previous_client_id"];
  if (Object.keys(item).some(key => !keys.includes(key))) throw new Error("Campo não permitido na fila.");
  if (item.kind === "task") {
    const title = text(item.title).trim();
    if (!title || title.length > 500) throw new Error("Confira o título da tarefa.");
    // Sem prazo, o campo fica de fora: o corpo é igual ao das tarefas que já estavam na fila.
    return { kind: "task", client_id, title, planned_on: item.planned_on == null ? null : civil(item.planned_on),
      ...(item.due_on == null ? {} : { due_on: civil(item.due_on) }), estimate_min: item.estimate_min == null ? null : id(item.estimate_min) };
  }
  const previous = item.previous_client_id;
  if (previous != null && (typeof previous !== "string" || !uuid.test(previous))) throw new Error("Marca anterior inválida.");
  if (item.kind !== "habit" || !(item.result === "feito" || item.result === "minimo" || (previous && item.result === null))) throw new Error("Ação não permitida na fila.");
  return { kind: "habit", client_id, habit_id: id(item.habit_id), day: civil(item.day), result: item.result as "feito" | "minimo" | null, ...(previous ? { previous_client_id: previous } : {}) };
}
