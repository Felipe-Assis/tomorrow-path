export const money = (cents: number, digits = 2) => new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: digits, maximumFractionDigits: digits }).format(cents / 100);
export const civilDate = (value: string) => new Date(`${value}T12:00:00-03:00`);
export const dayLabel = (value: string) => new Intl.DateTimeFormat("pt-BR", { weekday: "long", day: "numeric", month: "long", timeZone: "America/Sao_Paulo" }).format(civilDate(value));
export const shortDate = (value: string) => `${value.slice(8, 10)}/${value.slice(5, 7)}`;
export function centsFromText(value: string): number | null {
  if (!/^\d+(,\d{1,2})?$/.test(value.trim())) return null;
  const [whole, decimal = ""] = value.trim().split(",");
  const cents = BigInt(whole) * 100n + BigInt(decimal.padEnd(2, "0"));
  return cents <= BigInt(Number.MAX_SAFE_INTEGER) ? Number(cents) : null;
}
