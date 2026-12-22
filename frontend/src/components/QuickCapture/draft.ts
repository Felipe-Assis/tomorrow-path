// O que a captura vai guardar, a partir do que foi escrito e tocado. Sem relógio e sem tela:
// o dia de hoje entra como argumento, para a virada do dia ser testável.
import { addDays, dayShort as weekdayShort } from "../../views/Semana/model";
import type { When } from "./day";
import { readMinutes, readPhrase, type MinutesPiece, type Reading, type Suggestion } from "./phrase";

/** Hoje e Amanhã acompanham a virada do dia; uma data (AAAA-MM-DD) fica como está. */
export type Choice = When | (string & {});

/** Sugestão tocada: a data é absoluta, e `on` é o dia em que o trecho foi lido. */
interface Accepted { key: string; date: string; on: string }

export interface Draft {
  text: string;
  /** Dia tocado à mão: não depende do texto. */
  when?: Choice;
  day?: Accepted;
  due?: Accepted;
  estimate: number | null;
  /** Duração da frase que a pessoa aceitou. */
  minutesKey?: string;
}

export type Offer = Suggestion & { used: boolean };
export interface View extends Omit<Reading, "suggestions"> {
  title: string;
  planned_on: string | null;
  due_on: string | null;
  estimate_min: number | null;
  minutesUsed: boolean;
  offers: Offer[];
  /** Prazo escrito que o celular não grava. */
  lost: string | null;
  /** O destino foi escolhido fora de Hoje, Amanhã e Sem data: o botão precisa dizer qual é. */
  named: boolean;
  /** O dia da tarefa fica depois do prazo: só avisa. */
  late: boolean;
}

export const emptyDraft: Draft = { text: "", estimate: null };

const RELATIVE: Record<string, number> = { Hoje: 0, "Amanhã": 1 };
export function choiceDate(choice: Choice, today: string): string | null {
  if (choice === "Sem data") return null;
  if (choice in RELATIVE) return addDays(today, RELATIVE[choice]);
  return choice < today ? today : choice;
}
export const toChoice = (date: string, today: string): Choice => date === today ? "Hoje" : date === addDays(today, 1) ? "Amanhã" : date;

/** Texto novo: o que veio de um trecho da frase só vale enquanto ele continua igual. */
export function typeText(draft: Draft, text: string): Draft {
  const kept = (item?: Accepted) => item && readPhrase(text, item.on).suggestions.some(({ key }) => key === item.key) ? item : undefined;
  const next = { ...draft, text, day: kept(draft.day), due: kept(draft.due) };
  return draft.minutesKey && readMinutes(text)?.key !== draft.minutesKey ? { ...next, minutesKey: undefined, estimate: null } : next;
}

export const choose = (draft: Draft, when: Choice): Draft => ({ ...draft, when, day: undefined });
/** Um toque aplica, outro desfaz; o dia tocado à mão antes volta a valer. */
export const toggleOffer = (draft: Draft, { kind, key, date, used }: Offer, today: string): Draft => ({ ...draft, [kind]: used ? undefined : { key, date, on: today } });
export const toggleMinutes = (draft: Draft, piece: MinutesPiece): Draft => draft.minutesKey === piece.key
  ? { ...draft, minutesKey: undefined, estimate: null } : { ...draft, minutesKey: piece.key, estimate: piece.minutes };

export function resolve(draft: Draft, today: string, { keepDue = false, fallback = "Hoje" as Choice } = {}): View {
  const { suggestions, minutes, repeats } = readPhrase(draft.text, today);
  const { when, due } = draft;
  // Aceita num dia e guardada em outro, a data pode ter passado: vale hoje. O prazo fica como está.
  const day = draft.day && { ...draft.day, date: choiceDate(draft.day.date, today)! };
  const planned_on = day?.date ?? choiceDate(when ?? due?.date ?? fallback, today);
  // A fila do celular não leva prazo: lá ele só pode sugerir o dia.
  const offers = suggestions.map((item): Offer => {
    const kind = keepDue ? "day" : item.kind, taken = { day, due }[kind];
    return { ...item, kind, used: taken?.key === item.key && taken.date === item.date };
  }).filter((item, i, all) => all.findIndex(({ kind, date }) => kind === item.kind && date === item.date) === i);
  for (const kind of ["day", "due"] as const) {
    const taken = { day, due }[kind];
    if (!taken || offers.some((item) => item.kind === kind && item.used)) continue;
    // O dia virou e "amanhã" já seria outro: o botão continua mostrando a data escolhida.
    const same = offers.findIndex((item) => item.key === taken.key), item = { kind, key: taken.key, date: taken.date, text: offers[same]?.text ?? "", used: true };
    offers.splice(same < 0 ? 0 : same, offers.filter(({ key }) => key === taken.key).length, item);
  }
  return {
    offers, minutes, repeats, planned_on, due_on: due?.date ?? null, estimate_min: draft.estimate, title: draft.text.trim(),
    minutesUsed: !!minutes && minutes.key === draft.minutesKey,
    lost: keepDue ? suggestions.find((item) => item.kind === "due")?.text ?? null : null,
    named: !!day || (when === undefined ? !!due : !["Hoje", "Amanhã", "Sem data"].includes(when)),
    late: !!due && planned_on !== null && planned_on > due.date,
  };
}

/** "sex 30"; fora dos próximos sete dias leva o mês, e o ano só quando é outro. */
export function dayShort(date: string, today: string): string {
  const near = date >= today && date < addDays(today, 7), day = Number(date.slice(8));
  const name = weekdayShort(date).split(" ")[0];
  if (near) return `${name} ${day === 1 ? "1º" : day}`;
  return `${name} ${day}/${date.slice(5, 7)}${date.slice(0, 4) === today.slice(0, 4) ? "" : `/${date.slice(0, 4)}`}`;
}

function destination({ named, planned_on }: Pick<View, "named" | "planned_on">, today: string): string | null {
  if (!named && (planned_on === null || planned_on >= today)) return null;
  return planned_on === null ? "sem data" : planned_on === today ? "para hoje" : `em ${dayShort(planned_on, today)}`;
}
type Destined = Pick<View, "named" | "planned_on">;
export function saveTaskLabel(view: Destined, today: string): string {
  const where = destination(view, today);
  return where ? `Guardar ${where}` : "Guardar tarefa";
}
export function savedNotice(view: Destined, today: string): string {
  const where = destination(view, today);
  return where ? `Tarefa guardada ${where}.` : "Tarefa guardada.";
}

const PAGE = 5;
/** Os dias que não são Hoje nem Amanhã, de cinco em cinco. */
export const pageDays = (today: string, page: number): string[] => Array.from({ length: PAGE }, (_, i) => addDays(today, 2 + page * PAGE + i));
export function dayPage(date: string | null, today: string): number {
  if (!date) return 0;
  const away = Math.round((Date.parse(`${date}T12:00:00Z`) - Date.parse(`${today}T12:00:00Z`)) / 86_400_000);
  return Math.max(0, Math.floor((away - 2) / PAGE));
}
