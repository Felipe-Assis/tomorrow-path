export type When = "Hoje" | "Amanhã" | "Sem data";

/** O dia civil de São Paulo, qualquer que seja o fuso do aparelho. */
export function plannedDate(when: When, now = new Date()): string | null {
  if (when === "Sem data") return null;
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(now);
  const part = (name: string) => parts.find((item) => item.type === name)!.value;
  const day = new Date(`${part("year")}-${part("month")}-${part("day")}T12:00:00Z`);
  if (when === "Amanhã") day.setUTCDate(day.getUTCDate() + 1);
  return day.toISOString().slice(0, 10);
}

export const civilToday = (): string => plannedDate("Hoje")!;
