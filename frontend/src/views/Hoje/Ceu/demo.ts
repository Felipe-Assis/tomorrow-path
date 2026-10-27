// Demonstração do céu (decisão 14): os controles ficam em Ajustes › Sobre, que abre o Hoje com
// ?h=HH:MM, ?clima= e ?passar=1 (drafts ajustes.html e hoje.html). Só o céu muda.
import { RIO } from "../../../lib/sol";
import { LINE_HOURS, LINE_START_HOUR } from "../model";
import type { Clima } from "./cor";

export type DemoClima = Clima | "nenhum";
export interface Demo {
  /** Minutos desde a meia-noite do dia do Hoje; 01:00 do dia seguinte é 1500. */
  minute: number;
  clima: DemoClima;
  passar: boolean;
}

export const DEMO_START = LINE_START_HOUR * 60;
export const DEMO_END = (LINE_START_HOUR + LINE_HOURS) * 60;
const CLIMAS: DemoClima[] = ["limpo", "nublado", "chuva", "neblina", "nenhum"];

function minuteOf(value: string | null): number | null {
  const match = value?.match(/^(\d{2}):(\d{2})$/);
  if (!match || Number(match[2]) > 59) return null;
  let minute = Number(match[1]) * 60 + Number(match[2]);
  if (minute < DEMO_START) minute += 1440;
  return minute >= DEMO_START && minute <= DEMO_END ? minute : null;
}

export function parseDemo(search: string): Demo | null {
  const query = new URLSearchParams(search);
  const asked = query.get("clima") as DemoClima | null;
  const clima = asked && CLIMAS.includes(asked) ? asked : "limpo";
  if (query.get("passar") === "1") return { minute: DEMO_START, clima, passar: true };
  const minute = minuteOf(query.get("h"));
  return minute === null ? null : { minute, clima, passar: false };
}

export function skyTime(date: string, minute: number): Date {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d) - RIO.utcOffset * 60000 + minute * 60000);
}

export const hhmm = (minute: number) => {
  const value = Math.round(minute);
  return `${String(Math.floor(value / 60) % 24).padStart(2, "0")}:${String(value % 60).padStart(2, "0")}`;
};

const NOTE: Record<DemoClima, string> = {
  limpo: "com céu limpo", "nublado-leve": "com poucas nuvens", nublado: "com céu nublado", chuva: "com chuva",
  neblina: "com neblina", nenhum: "sem previsão do tempo",
};

export function demoNote(minute: number, clima: DemoClima): string {
  return `Demonstração do céu às ${hhmm(minute)}, ${NOTE[clima]}. A sobra e a agenda continuam as de agora.`;
}

/** Link do Hoje; sem hora, o céu passa o dia inteiro. */
export function demoHref(minute: number | null, clima: DemoClima): string {
  return minute === null ? `/hoje?passar=1&clima=${clima}` : `/hoje?h=${hhmm(minute)}&clima=${clima}`;
}
