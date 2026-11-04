export function parseMonthInput(value: string): string | null {
  const text = value.trim();
  const iso = /^(\d{4})-(\d{2})$/.exec(text);
  const br = /^(\d{2})\/?(\d{4})$/.exec(text);
  const year = iso?.[1] ?? br?.[2];
  const month = iso?.[2] ?? br?.[1];
  return year && month && Number(year) >= 2 && Number(year) <= 9998 && Number(month) >= 1 && Number(month) <= 12 ? `${year}-${month}` : null;
}

export function parseDateInput(value: string): string | null {
  const text = value.trim();
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  const br = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(text) ?? /^(\d{2})(\d{2})(\d{4})$/.exec(text);
  const year = iso?.[1] ?? br?.[3];
  const month = iso?.[2] ?? br?.[2];
  const day = iso?.[3] ?? br?.[1];
  if (!year || !month || !day || !parseMonthInput(`${year}-${month}`)) return null;
  const y = Number(year), m = Number(month), d = Number(day);
  const leap = y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0);
  const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return d >= 1 && d <= days[m - 1] ? `${year}-${month}-${day}` : null;
}

export function displayInput(value: string, kind: "month" | "date"): string {
  const iso = kind === "month" ? parseMonthInput(value) : parseDateInput(value);
  if (!iso) return value;
  const [year, month, day] = iso.split("-");
  return kind === "month" ? `${month}/${year}` : `${day}/${month}/${year}`;
}

export const inputError = (kind: "month" | "date") => kind === "month"
  ? "Informe só mês e ano, como 10/2026. Não use uma data completa."
  : "Informe uma data válida no formato dia/mês/ano, como 24/10/2026.";
