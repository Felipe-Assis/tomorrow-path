// Regras do Diário: manchete com número real, capítulos por mês e o traçado da estrada.
import type { components } from "../../api/types";
import { capital, seasonOf, type Season } from "../Ano/model";

export type JournalView = components["schemas"]["JournalView"];
export type JournalDay = components["schemas"]["JournalDay"];
export type JournalMonth = components["schemas"]["JournalMonth"];

export type Journal = Pick<JournalView, "today" | "days" | "months" | "total_stones">;

export interface Chapter {
  month: JournalMonth;
  days: JournalDay[];
  /** Nome do mês para o título do capítulo; leva o ano só quando não é o ano atual. */
  label: string;
}

/** Junta as páginas carregadas; a primeira página é a mais recente. */
export function mergeJournal(pages: JournalView[]): Journal | null {
  if (!pages.length) return null;
  const months = new Map<string, JournalMonth>();
  for (const page of pages) for (const month of page.months) months.set(month.month, month);
  return { today: pages[0].today, days: pages.flatMap((page) => page.days), months: [...months.values()], total_stones: pages[0].total_stones };
}

export function chapters(journal: Journal): Chapter[] {
  const year = journal.today.slice(0, 4);
  return journal.months.map((month) => ({
    month,
    days: journal.days.filter((day) => day.date.slice(0, 7) === month.month),
    label: month.month.slice(0, 4) === year ? capital(month.name) : `${capital(month.name)} de ${month.month.slice(0, 4)}`,
  }));
}

const count = (value: number, one: string, many: string) => `${value.toLocaleString("pt-BR")} ${value === 1 ? one : many}`;

/** A pedra só existe no dia encerrado; sem ela, o número ainda é real e sem cobrança. */
export function headline(journal: Journal): string {
  const stoned = journal.months.find((month) => month.stones > 0);
  if (stoned) {
    const verb = stoned.month === journal.today.slice(0, 7) ? "já tem" : "ficou com";
    return `${capital(stoned.name)} ${verb} ${count(stoned.stones, "pedra", "pedras")}.`;
  }
  const latest = journal.months[0];
  if (!latest) return "Diário";
  const days = journal.days.filter((day) => day.date.slice(0, 7) === latest.month).length;
  return `${capital(latest.name)} tem ${count(days, "dia", "dias")} com registro.`;
}

/** Mês que a manchete conta, para dizer "Mês fechado" no subtítulo quando for o caso. */
export function headlineMonth(journal: Journal): JournalMonth | undefined {
  return journal.months.find((month) => month.stones > 0) ?? journal.months[0];
}

/** Trechos fixos: a estrada serpenteia pelos mesmos pontos, sem sortear a cada renderização. */
const WAYPOINTS = [30, 66, 38, 72, 26, 60];
export const roadX = (index: number): number => WAYPOINTS[index % WAYPOINTS.length];

/** Pixels a mais de estrada entre dois dias distantes. Sem aviso e sem contar ausência (Z-01). */
export function roadGap(newer: string, older: string): number {
  const days = (Date.parse(`${newer}T00:00:00Z`) - Date.parse(`${older}T00:00:00Z`)) / 86_400_000;
  return Math.min(Math.max(days - 1, 0), 8) * 12;
}

/** A pedra fica do lado de fora da curva, sem invadir a estrada. */
export const stoneX = (roadAt: number): number => roadAt < 50 ? roadAt + 34 : roadAt - 34;

export function stoneShape(date: string): number {
  return Number(date.slice(8, 10)) % 3;
}

const paused = new Intl.DateTimeFormat("en-US", { timeZone: "America/Sao_Paulo", hour: "numeric", hourCycle: "h23" });

/** De noite o andarilho descansa; a hora é a de São Paulo, mesmo com o relógio do PC em outro fuso. */
export function isNight(now: Date): boolean {
  const hour = Number(paused.format(now));
  return hour >= 18 || hour < 6;
}

const weekday = new Intl.DateTimeFormat("pt-BR", { weekday: "short", timeZone: "UTC" });
const fullDate = new Intl.DateTimeFormat("pt-BR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });

export const dayNumber = (date: string): number => Number(date.slice(8, 10));
export const weekdayShort = (date: string): string => weekday.format(new Date(`${date}T12:00:00Z`)).replace(".", "");
export const dayLabel = (date: string): string => fullDate.format(new Date(`${date}T12:00:00Z`));

/** Faixa da estação do capítulo: 390 e 768 são os recortes publicados em public/ilustracoes. */
const ART: Record<Season, string> = { verao: "06-ano-verao", outono: "07-ano-outono", inverno: "08-ano-inverno", primavera: "09-ano-primavera" };

export function seasonArt(month: string): string {
  return `/ilustracoes/${ART[seasonOf(month)]}`;
}
