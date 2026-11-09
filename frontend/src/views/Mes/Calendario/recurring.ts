import type { components } from "../../../api/types";
import { money } from "./format";

export type Recurring = components["schemas"]["RecurringSuggestion"];

export const MAX_SHOWN = 2;
const STORAGE_KEY = "tp.recurring.dismissed";

/** Extrato costuma vir em caixa alta ("NETFLIX.COM"); no texto e no nome da conta fica "Netflix.com". */
export function billName(description: string): string {
  const text = description.trim().replace(/\s+/g, " ");
  if (text !== text.toUpperCase()) return text;
  return text.toLowerCase().replace(/(^|\s)(\S)/g, (_, space: string, letter: string) => space + letter.toUpperCase());
}

/** "Netflix todo dia 12, R$ 39,90." */
export function recurringSentence(item: Pick<Recurring, "description" | "day_of_month" | "amount_cents">): string {
  return `${billName(item.description)} todo dia ${item.day_of_month}, ${money(item.amount_cents)}.`;
}

/** De onde veio: "Apareceu em ago, set e out." */
export function monthsLine(months: string[]): string {
  const names = months.map((value) =>
    new Intl.DateTimeFormat("pt-BR", { month: "short", timeZone: "UTC" })
      .format(new Date(`${value}-15T12:00:00Z`)).replace(".", ""));
  const last = names.pop();
  return `Apareceu em ${names.length ? `${names.join(", ")} e ${last}` : last}.`;
}

export const dismissKey = (item: Pick<Recurring, "account_id" | "description_normalized">) =>
  `${item.account_id}|${item.description_normalized}`;

/** As primeiras sugestões que a pessoa ainda não dispensou, no máximo duas por vez. */
export function visibleSuggestions(items: Recurring[], dismissed: string[]): Recurring[] {
  return items.filter((item) => !dismissed.includes(dismissKey(item))).slice(0, MAX_SHOWN);
}

// localStorage pode faltar ou lançar (janela privada, dados bloqueados); sem ele a sugestão volta na próxima visita.
export function readDismissed(): string[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]");
    return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
  } catch {
    return [];
  }
}

export function saveDismissed(keys: string[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(keys));
  } catch {
    // Guardar é um conforto; a dispensa vale nesta tela de qualquer jeito.
  }
}
