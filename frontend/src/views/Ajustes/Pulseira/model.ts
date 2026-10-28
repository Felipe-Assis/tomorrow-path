// Frases da seção Pulseira (R11 §6.5; 02-voz-e-tom §6.2).
import type { Band } from "./api";

// Dias sem noite nova para avisar (R11 §6.5).
const STALE_DAYS = 3;

/** Resultado de "Ler agora": lote novo = noites novas; sem lote novo, nada chegou. */
export function readNotice(before: Band | undefined, after: Band): string | null {
  if (after.status !== "ok") return null;
  const batch = after.last_batch;
  // Um lote sem noites só mexeu nos passos e na frequência.
  if (!batch || batch.id === before?.last_batch?.id || batch.night_count === 0) return "Nenhuma noite nova.";
  return `${batch.night_count} ${batch.night_count === 1 ? "noite nova" : "noites novas"}.`;
}

export const undoNotice = (nights: number) => (nights === 0 ? "Leitura desfeita." : `${nights} ${nights === 1 ? "noite saiu" : "noites saíram"}.`);

export const undoLabel = (nights: number) => `Desfazer a última leitura${nights === 0 ? "" : ` (${nights} ${nights === 1 ? "noite" : "noites"})`}`;

/** Data da última noite quando a leitura está em ordem e a pulseira parou de mandar noites. */
export function staleSince(band: Band, today: string): string | null {
  if (band.status !== "ok" || !band.folder || !band.last_night_date) return null;
  const days = (Date.parse(`${today}T12:00:00Z`) - Date.parse(`${band.last_night_date}T12:00:00Z`)) / 86_400_000;
  return days >= STALE_DAYS ? band.last_night_date : null;
}
