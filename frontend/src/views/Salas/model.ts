// Textos da tela Salas (WP 3.7): manchete e subtítulo de V§6 6.4, números do ano do contrato v1
// (04 §3.3, §3.4). Medida `unknown` não aparece e nunca vira zero (03 §4.3; 04 §3.6).
import type { components } from "../../api/types";
import { hours } from "../Metas/model";

export type Measure = Pick<components["schemas"]["Measure"], "key" | "value" | "unit" | "quality">;

export interface RoomView {
  room: "reading" | "gaming";
  name: string;
  /** Aberta pela sondagem; null quando ainda não houve consulta. */
  open: boolean | null;
  lastConsultation: string | null;
  now: string | null;
}

export function roomsHeadline(rooms: RoomView[]): string {
  const reading = rooms.find((room) => room.room === "reading")?.now;
  const gaming = rooms.find((room) => room.room === "gaming")?.now;
  if (reading && gaming) return `Você está lendo ${reading} e jogando ${gaming}.`;
  if (reading) return `Você está lendo ${reading}.`;
  if (gaming) return `Você está jogando ${gaming}.`;
  return "Nada em andamento nas salas.";
}

export function roomsSubtitle(rooms: RoomView[]): string {
  return rooms.map((room) => {
    if (room.open === null) return `${room.name} sem consulta`;
    if (room.open) return `${room.name} aberta`;
    return `${room.name} fechada${room.lastConsultation ? `, ${room.lastConsultation}` : ""}`;
  }).join(" · ");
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
    result.push({ label: room === "reading" ? "Horas de leitura" : "Horas jogadas", value: hours(Math.round(Number(time.value) / 60) * 60), note: note(time.quality) });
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
  const parts = [playtime !== null ? hours(Math.round(playtime / 60) * 60) : null, achievements !== null ? `${Math.round(achievements * 100)}% das conquistas` : null]
    .filter(Boolean);
  return { text: parts.length ? parts.join(" · ") : "em andamento", fraction: achievements };
}
