// Textos da tela Salas (WP 3.7): manchete de V§6 6.4, números do ano do contrato v1
// (04 §3.3, §3.4). Medida `unknown` não aparece e nunca vira zero (03 §4.3; 04 §3.6).
import type { components } from "../../api/types";
import { hours } from "../Metas/model";

export type Measure = Pick<components["schemas"]["Measure"], "key" | "value" | "unit" | "quality">;

export interface RoomView {
  room: "reading" | "gaming";
  name: string;
  /** Aberta pela sondagem; null quando ainda não houve consulta. */
  open: boolean | null;
  /** O resumo vale para agora. Com a sala fechada, com erro ou vencido, ele é da última consulta. */
  current: boolean;
  /** null indica um resumo vazio confirmado. Sem confirmação, a atividade é desconhecida. */
  now: string | null | undefined;
}

export function roomsHeadline(rooms: RoomView[]): string {
  const reading = rooms.find((room) => room.room === "reading")?.now;
  const gaming = rooms.find((room) => room.room === "gaming")?.now;
  const doing = (current: boolean) => rooms.filter((room) => room.now && room.current === current)
    .map((room) => `${room.room === "reading" ? "lendo" : "jogando"} ${room.now}`).join(" e ");
  const [present, past] = [doing(true), doing(false)];
  if (present && past) return `Você está ${present}. Na última consulta, estava ${past}.`;
  if (present) return `Você está ${present}.`;
  if (past) return `Na última consulta, você estava ${past}.`;
  if (reading === undefined && gaming === undefined) return "Resumo das salas indisponível.";
  if (reading === undefined || gaming === undefined) return "Resumo de uma sala indisponível.";
  return rooms.every((room) => room.current) ? "Nada em andamento nas salas." : "Nada em andamento na última consulta.";
}

const zone = "America/Sao_Paulo";
const isoDay = new Intl.DateTimeFormat("en-CA", { timeZone: zone });
const clock = new Intl.DateTimeFormat("pt-BR", { timeZone: zone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

/** "hoje às 08:12", "ontem às 22:10", "20/10 às 09:30", sempre no horário de São Paulo, como o resto do app. */
export function moment(iso: string, now = new Date()): string {
  const when = new Date(iso);
  const day = isoDay.format(when);
  const today = isoDay.format(now);
  const days = (Date.parse(today) - Date.parse(day)) / 86_400_000;
  const [year, month, date] = day.split("-");
  const label = days === 0 ? "hoje" : days === 1 ? "ontem" : today.startsWith(year) ? `${date}/${month}` : `${date}/${month}/${year}`;
  return `${label} às ${clock.format(when)}`;
}

const integer = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 0 });

function note(quality: Measure["quality"], female = true): string | null {
  if (quality === "estimated") return female ? "estimadas pela sala" : "estimados pela sala";
  if (quality === "measured") return female ? "medidas pela sala" : "medidos pela sala";
  return null;
}

export function yearNumbers(room: RoomView["room"], year: number, measures: Measure[]) {
  const find = (key: string) => measures.find((measure) => measure.key === key && measure.value !== null && measure.quality !== "unknown");
  const result: { label: string; value: string; note: string | null }[] = [];
  const first = find(room === "reading" ? "books_finished" : "games_finished");
  if (first) result.push({ label: room === "reading" ? `Livros em ${year}` : `Jogos zerados em ${year}`, value: integer.format(Number(first.value)), note: null });
  const time = find(room === "reading" ? "reading_minutes" : "play_minutes");
  if (time) {
    result.push({ label: room === "reading" ? "Horas de leitura" : "Horas jogadas", value: hours(Number(time.value)), note: note(time.quality) });
  } else if (room === "reading") {
    const pages = find("pages_read");
    if (pages) result.push({ label: "Páginas lidas", value: integer.format(Number(pages.value)), note: note(pages.quality) });
  }
  return result;
}

export function nowLine(room: RoomView["room"], measures: Measure[]): { text: string; fraction: number | null } {
  const value = (key: string) => {
    const found = measures.find((measure) => measure.key === key && measure.value !== null);
    return found ? Number(found.value) : null;
  };
  if (room === "reading") {
    const progress = value("progress");
    return progress === null ? { text: "em andamento", fraction: null } : { text: `${Math.round(progress * 100)}% lido`, fraction: progress };
  }
  const playtime = value("playtime");
  const achievements = value("achievements");
  const parts = [playtime !== null ? hours(playtime) : null, achievements !== null ? `${Math.round(achievements * 100)}% das conquistas` : null]
    .filter(Boolean);
  return { text: parts.length ? parts.join(" · ") : "em andamento", fraction: achievements };
}
