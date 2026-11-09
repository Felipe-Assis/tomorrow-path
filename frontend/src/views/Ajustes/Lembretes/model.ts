import type { Settings } from "../../../api/settings";
import type { Line } from "../secoes";

export type ReminderKey = "dia" | "semana" | "mes";

export const reminders: { key: ReminderKey; name: string; when: string }[] = [
  { key: "dia", name: "Encerrar o dia", when: "Todo dia, depois da hora" },
  { key: "semana", name: "Revisar a semana", when: "Domingo, depois da hora" },
  { key: "mes", name: "Fechar o mês", when: "Do dia 1 em diante, depois da hora" },
];

export const fields = {
  dia: { enabled: "reminder_day_enabled", time: "reminder_day_time" },
  semana: { enabled: "reminder_week_enabled", time: "reminder_week_time" },
  mes: { enabled: "reminder_month_enabled", time: "reminder_month_time" },
} as const;

export type Draft = Record<ReminderKey, { enabled: boolean; time: string }>;

export const hour = /^([01]\d|2[0-3]):[0-5]\d$/;

export function draftFrom(settings: Settings): Draft {
  return {
    dia: { enabled: settings.reminder_day_enabled, time: settings.reminder_day_time },
    semana: { enabled: settings.reminder_week_enabled, time: settings.reminder_week_time },
    mes: { enabled: settings.reminder_month_enabled, time: settings.reminder_month_time },
  };
}

/** Linha de estado do índice de Ajustes: só o que está ligado, com a hora. */
export function remindersLine(settings: Settings): Line {
  const on = draftFrom(settings);
  const parts = [
    on.dia.enabled && `dia às ${on.dia.time}`,
    on.semana.enabled && `semana às ${on.semana.time}`,
    on.mes.enabled && `mês às ${on.mes.time}`,
  ].filter(Boolean);
  return { text: parts.length ? `Ligados: ${parts.join(" · ")}` : "Todos desligados" };
}
