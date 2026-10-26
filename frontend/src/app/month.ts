// Mês da URL (/mes/:month, 03 §7) e mês atual no fuso America/Sao_Paulo (GC §7).
export interface Month {
  year: number;
  month: number;
}

const MONTHS = [
  "janeiro", "fevereiro", "março", "abril", "maio", "junho",
  "julho", "agosto", "setembro", "outubro", "novembro", "dezembro",
];

export function currentMonth(now: Date): string {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit" })
    .formatToParts(now);
  const part = (type: string) => parts.find((item) => item.type === type)!.value;
  return `${part("year")}-${part("month")}`;
}

export function parseMonth(value: string | undefined): Month | null {
  const match = /^(\d{4})-(\d{2})$/.exec(value ?? "");
  if (!match) return null;
  const month = Number(match[2]);
  return month >= 1 && month <= 12 ? { year: Number(match[1]), month } : null;
}

export function monthLabel({ year, month }: Month): { name: string; full: string } {
  const name = MONTHS[month - 1];
  return { name, full: `${name} de ${year}` };
}
