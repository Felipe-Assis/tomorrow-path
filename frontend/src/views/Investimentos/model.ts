import type { QueryClient } from "@tanstack/react-query";
import type { components } from "../../api/types";

export type Overview = components["schemas"]["OverviewOut"];
export type Position = components["schemas"]["CurrentPositionOut"];
export type HistoryPoint = components["schemas"]["HistoryPoint"];
export type Asset = components["schemas"]["AssetOut"];
export const priceNames: Record<string, string> = { "b3-consolidado": "arquivo da B3", "drivewealth-extrato": "extrato da conta internacional do Inter", okx: "OKX", tiingo: "Tiingo", "alpha-vantage": "Alpha Vantage", coingecko: "Powered by CoinGecko", bcb: "Banco Central", manual: "à mão", nenhuma: "sem fonte" };

export function money(cents: number | null | undefined): string {
  if (cents == null) return "sem dado";
  const whole = BigInt(cents);
  const abs = whole < 0n ? -whole : whole;
  return `${whole < 0n ? "−" : ""}R$\u00a0${(abs / 100n).toLocaleString("pt-BR")},${String(abs % 100n).padStart(2, "0")}`;
}

export function decimalInput(value: string, places: number): string | null {
  const pattern = new RegExp(`^(?:\\d+|\\d{1,3}(?:\\.\\d{3})+)(?:,\\d{1,${places}})?$`);
  if (!pattern.test(value.trim())) return null;
  const result = value.trim().replaceAll(".", "").replace(",", ".");
  return result.length <= 24 ? result : null;
}

export function dollars(value: string | null): string {
  if (value === null) return "sem dado";
  const [integer, fraction = ""] = value.split(".");
  const whole = BigInt(integer);
  const absolute = whole < 0n ? -whole : whole;
  return `${integer.startsWith("-") ? "−" : ""}US$\u00a0${absolute.toLocaleString("pt-BR")},${fraction.padEnd(2, "0")}`;
}

/** Aceita data civil ("2026-10-29") ou instante UTC; o instante vira o dia de São Paulo antes de cortar. */
export function day(iso: string, today: string): string {
  const date = iso.length > 10 && Number.isFinite(Date.parse(iso))
    ? new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(iso))
    : iso.slice(0, 10);
  return `${date.slice(8, 10)}/${date.slice(5, 7)}${date.slice(0, 4) === today.slice(0, 4) ? "" : `/${date.slice(0, 4)}`}`;
}

export function month(iso: string): string {
  const label = new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric", timeZone: "America/Sao_Paulo" }).format(new Date(`${iso}T12:00:00Z`));
  return label.charAt(0).toUpperCase() + label.slice(1);
}

export function fxLabel(position: Position): string {
  const currency = position.fx_source === "ptax" ? "USD" : position.fx_source === "usdt-brl" ? "USDT" : position.quote_currency;
  const pair = currency === "BRL" ? "Câmbio" : `${currency}/BRL`;
  const priceSource = position.fx_price_source;
  if (!priceSource || priceSource === "nenhuma") return pair;
  if (priceSource === "manual") return `${pair} informado`;
  const provider = priceNames[priceSource];
  if (!provider) return pair;
  const reference = priceSource === "bcb" && currency === "USD" ? "PTAX de venda" : pair;
  const declaration = priceSource === "coingecko" ? "fonte declarada ·" : "fonte declarada como";
  return `${reference} (${declaration} ${provider})`;
}

export function source(position: Position, data: Overview): string {
  const account = data.summary.accounts.find(item => item.account_id === position.account_id);
  const date = day(position.as_of, data.summary.as_of);
  const file = account?.custodian === "DriveWealth" ? "extrato da conta internacional do Inter" : account?.custodian === "B3" ? "arquivo da B3" : account?.custodian === "OKX" ? "arquivo da OKX" : "arquivo da conta";
  const origin = position.origin === "manual" ? `à mão, ${date}` : position.origin === "arquivo" ? `${file}, posição de ${date}` : position.origin === "api" ? `leitura da ${account?.custodian ?? "conta"}, posição de ${date}` : `calculado pelos movimentos até ${date}`;
  const price = position.price_date ? ` · preço de ${day(position.price_date, data.summary.as_of)} (${position.price_source ? priceNames[position.price_source] : "sem fonte"})` : "";
  const fx = position.fx_date ? ` · ${fxLabel(position)} de ${day(position.fx_date, data.summary.as_of)}` : "";
  return `${origin}${price}${fx}${position.quality === "estimada" ? " · estimado" : ""}`;
}

/** Depois de gravar: uma leitura pedida antes pode chegar depois com o valor antigo, e só invalidar não a descarta na primeira carga. */
export async function readAgain(client: QueryClient, key: "investments" | "goal-portfolio"): Promise<void> {
  await client.cancelQueries({ queryKey: [key] });
  await client.invalidateQueries({ queryKey: [key] });
}

/** O que dizer da leitura em curso, pausada ou que falhou. Vazio quando os dados mostrados são os da última leitura pedida. */
export function readStatus(query: { data: unknown; fetchStatus: "fetching" | "paused" | "idle"; isError: boolean }, loading: string): string {
  const kept = query.data !== undefined;
  if (query.fetchStatus === "fetching") return loading;
  if (query.fetchStatus === "paused") return `Sem rede, a leitura está pausada. ${kept ? "Mostrando a última leitura." : "Reconecte para continuar."}`;
  if (query.isError) return kept ? "Não foi possível atualizar. Mostrando a última leitura." : "Não foi possível fazer a leitura. Feche e tente de novo.";
  return "";
}

export function sumKnown(values: (number | null)[]): number | null {
  if (!values.length || values.some(value => value === null)) return null;
  const total = values.reduce<bigint>((sum, value) => sum + BigInt(value!), 0n);
  return total > BigInt(Number.MAX_SAFE_INTEGER) || total < BigInt(Number.MIN_SAFE_INTEGER) ? null : Number(total);
}

const groups = ["Tesouro Direto", "Ações e ETFs no Brasil", "FIIs", "Renda fixa", "Ações e ETFs nos EUA", "REITs nos EUA", "Cripto", "Outros"] as const;
export function allocation(data: Overview) {
  const keyed = data.positions.map(position => {
    const asset = data.assets.find(item => item.id === position.asset_id);
    const account = data.summary.accounts.find(item => item.account_id === position.account_id);
    const label = account?.custodian === "OKX" ? "Cripto" : position.kind === "tesouro" ? "Tesouro Direto" : position.kind === "renda_fixa" ? "Renda fixa" : position.kind === "fii" ? "FIIs" : position.kind === "reit" ? "REITs nos EUA" : asset?.market === "eua" ? "Ações e ETFs nos EUA" : ["acao", "etf"].includes(position.kind) ? "Ações e ETFs no Brasil" : "Outros";
    return { position, label };
  });
  return groups.flatMap(label => {
    const positions = keyed.filter(item => item.label === label).map(item => item.position);
    return positions.length ? [{ label, positions, cents: sumKnown(positions.map(item => item.vale_hoje_cents)) }] : [];
  });
}
