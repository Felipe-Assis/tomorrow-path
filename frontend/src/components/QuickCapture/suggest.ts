import { formatMinutes } from "../../views/Tempo/Tarefas/format";

/** Títulos menores que isto nem chegam ao backend: ele ignora palavras curtas. */
export const MIN_TITLE = 4;
/** Pausa na digitação antes de perguntar por tarefas parecidas. */
export const PAUSE_MS = 600;

/**
 * "Como nas últimas 4: 30 min, Casa": diz de onde veio a sugestão já aplicada.
 * `minutes` e `area` vêm só do que a captura pré-selecionou; null quando a pessoa já escolheu.
 */
export function suggestionLine(basedOn: number, minutes: number | null, area: string | null): string | null {
  const parts = [minutes === null ? null : formatMinutes(minutes), area].filter((part): part is string => !!part);
  return parts.length ? `Como nas últimas ${basedOn}: ${parts.join(", ")}` : null;
}
