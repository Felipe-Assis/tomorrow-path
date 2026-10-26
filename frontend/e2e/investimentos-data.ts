// Valores fictícios de docs/design/dados-do-dia.md, D6; nenhuma leitura de extratos.
import type { components } from "../src/api/types";
import { settings } from "../tests/settings-data";

type Position = components["schemas"]["CurrentPositionOut"];
type Asset = components["schemas"]["AssetOut"];
type Summary = components["schemas"]["SummaryOut"];
export type Overview = components["schemas"]["OverviewOut"];
const totals = (guardado: number | null, value: number | null) => ({
  guardado_cents: guardado, vale_hoje_cents: value, rendeu_cents: guardado === null || value === null ? null : value - guardado,
  guardado_reason: null, guardado_unknown_count: 0, vale_hoje_reason: null,
});
const asset = (id: number, name: string, kind: Asset["kind"], market: Asset["market"], currency: Asset["quote_currency"] = "BRL"): Asset => ({
  id, name, kind, market, quote_currency: currency, symbol: name, price_source: "nenhuma", price_asset_id: null,
  issuer: null, indexer: null, maturity_on: null, contracted_rate: null, archived_at: null, revision: 1,
});
const assets = [asset(1, "USD", "moeda", "nenhum"), asset(3, "Tesouro Selic 2029", "tesouro", "b3"), asset(4, "Tesouro IPCA+ 2035", "tesouro", "b3"), asset(5, "Ações no Brasil", "acao", "b3"), asset(6, "CDB do Inter", "renda_fixa", "b3"), asset(7, "Saldo em dólar", "outro", "eua", "USD"), asset(8, "Bitcoin", "cripto", "okx"), asset(9, "USDT", "moeda", "okx"), asset(10, "Ether", "cripto", "okx"), asset(11, "Solana", "cripto", "okx")];
function position(assetId: number, account: number, cents: number, venue: "" | "trading" | "earn" = ""): Position {
  const a = assets.find(item => item.id === assetId)!;
  const manual = account === 2;
  const part = { account_id: account, asset_id: assetId, as_of: manual ? "2026-09-09" : "2026-10-23", venue, situation: venue === "earn" ? "staking" as const : "" as const, quantity: null, value_native: manual ? "2480.00" : (cents / 100).toFixed(2), value_cents: cents, applied_cents: null, fx_rate: manual ? "5.0377" : null, fx_source: manual ? "ptax" as const : null, fx_date: manual ? "2026-10-23" : null, origin: manual ? "manual" as const : "arquivo" as const, quality: manual ? "estimada" as const : "medida" as const, batch_key: null };
  return { ...part, symbol: a.symbol, name: a.name, kind: a.kind, quote_currency: a.quote_currency, vale_hoje_cents: cents, vale_hoje_reason: null, price: null, price_date: null, price_source: null, parts: [part] };
}
export function portfolio(): Overview {
  const positions = [position(3, 1, 2248000), position(4, 1, 687415), position(5, 1, 1964050), position(6, 1, 1670000), position(7, 2, 1249350), position(8, 3, 612040, "trading"), position(9, 3, 89000, "trading"), position(10, 3, 230617, "earn"), position(11, 3, 118000, "earn")];
  const summary: Summary = { as_of: "2026-10-24", total: totals(7800000, 8868472), kinds: [], accounts: [
    { account_id: 1, name: "B3", custodian: "B3", currency: "BRL", positions_as_of: "2026-10-23", quality: "medida", ...totals(6090000, 6569465) },
    { account_id: 2, name: "Conta internacional do Inter", custodian: "DriveWealth", currency: "USD", positions_as_of: "2026-09-09", quality: "estimada", ...totals(1030000, 1249350) },
    { account_id: 3, name: "OKX", custodian: "OKX", currency: "BRL", positions_as_of: "2026-10-23", quality: "medida", ...totals(680000, 1049657) },
  ] };
  const values = [6580000, 6753000, 7000000, 7029000, 7228500, 7217000, 7354000, 7464500, 7784500, 7993500, 8176500, 8538500, 8868472];
  const saved = [6340000, 6451500, 6563000, 6674500, 6786000, 6897500, 6937500, 6977500, 7177500, 7260000, 7440000, 7620000, 7800000];
  return { summary, positions, assets, manual_balances: [{ account_id: 2, asset_id: 7, revision: "a".repeat(64) }], staking: { month_cents: 2380, year_cents: 21460, last_on: "2026-10-23", source: "okx:csv:funding" }, history: values.map((value, i) => {
    const as_of = i === 12 ? "2026-10-24" : new Date(Date.UTC(2025, 10 + i, 0)).toISOString().slice(0, 10);
    return { as_of, source: "positions", summary: { ...summary, as_of, total: totals(saved[i], value) } };
  }) };
}
export const investmentSettings = { ...settings, reserve_target_cents: 6000000, integrations: settings.integrations.map(item => ["okx", "b3"].includes(item.name) ? { ...item, status: "ok", last_success_at: "2026-10-23T11:38:00Z", position_as_of: "2026-10-23" } : item) };
