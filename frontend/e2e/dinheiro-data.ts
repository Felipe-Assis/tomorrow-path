// Valores fictícios de docs/design/dados-do-dia.md (Fatos, Regras, Fatura e vencimentos); nenhuma
// leitura de extratos. Sábado, 24/10/2026, 08:40: outubro importado, 4 lançamentos para revisar.
import type { components } from "../src/api/types";

type S = components["schemas"];
export type Account = S["AccountOut"];
export type Category = S["CategoryOut"];
export type Transaction = S["TransactionOut"];

const account = (id: number, name: string, kind: Account["kind"], extra: Partial<Account> = {}): Account => ({
  id, name, institution: null, kind, currency: "BRL", custodian: null, opening_balance_cents: 0, opening_date: "2026-01-01",
  closing_day: null, due_day: null, archived_at: null, balance_cents: 0, balance_as_of: "2026-10-24", revision: 1, ...extra,
});

export const accounts: Account[] = [
  account(1, "Cartão Nubank", "cartao", { institution: "Nubank", closing_day: 24, due_day: 1, balance_cents: -431280 }),
  account(2, "Conta Nubank", "corrente", { institution: "Nubank", balance_cents: 1284035 }),
  account(3, "Conta Inter", "corrente", { institution: "Inter", balance_cents: 310000 }),
  account(4, "Banco do Brasil", "corrente", { institution: "Banco do Brasil", balance_cents: 85000, balance_as_of: "2026-10-20" }),
  account(5, "B3", "investimento", { custodian: "B3" }),
  account(6, "OKX", "investimento", { custodian: "OKX" }),
  account(7, "Carteira antiga", "carteira", { archived_at: "2026-03-01T12:00:00Z" }),
];

const category = (id: number, name: string, type: Category["type"] = "despesa", extra: Partial<Category> = {}): Category => ({
  id, name, type, parent_id: null, archived_at: null, revision: 1, ...extra,
});

export const categories: Category[] = [
  category(1, "Moradia"), category(2, "Aluguel", "despesa", { parent_id: 1 }), category(3, "Mercado"), category(4, "Transporte"),
  category(5, "Restaurantes"), category(6, "Casa e manutenção"), category(7, "Salário", "receita"), category(8, "Academia", "despesa", { archived_at: "2026-02-01T12:00:00Z" }),
  category(9, "Lazer"),
];

const tx = (id: number, posted_on: string, description: string, amount_cents: number, extra: Partial<Transaction> = {}): Transaction => ({
  rule_suggestion: null, id, account_id: 1, posted_on, competence_month: "2026-10", amount_cents, kind: amount_cents < 0 ? "despesa" : "receita",
  description_original: description, description_normalized: description, category_id: null, category_source: null, review_state: "revisado",
  invoice_id: null, installment_id: null, reversal_of_id: null, iof_of_id: null, source: "csv", external_namespace: null, fitid: null,
  content_key: `k${id}`, original_currency: null, original_minor_units: null, original_scale: null, exchange_rate_decimal: null,
  exchange_rate_source: null, iof_cents: null, iof_mode: null, voided_at: null, revision: 1, ...extra,
});

export function transactions(): Transaction[] {
  return [
    tx(11, "2026-10-21", "PAG*JOSEMARIA", -3800, { review_state: "pendente" }),
    tx(12, "2026-10-20", "ESTORNO MERCADO LIVRE", 6490, { kind: "estorno", review_state: "pendente", category_id: 6, category_source: "regra" }),
    tx(13, "2026-10-18", "IOF COMPRA INTERNACIONAL", -437, { review_state: "pendente", category_id: 9, category_source: "regra" }),
    tx(14, "2026-10-12", "AMAZON MARKETPLACE", -15790, { review_state: "pendente", installment_id: 3 }),
    tx(15, "2026-10-18", "STEAMGAMES.COM", -10915, { category_id: 9, category_source: "manual", original_currency: "USD", original_minor_units: 1999, original_scale: 2, exchange_rate_decimal: "5.46" }),
    tx(16, "2026-10-07", "SALARIO", 1040000, { account_id: 2, category_id: 7, category_source: "manual" }),
    tx(17, "2026-10-01", "PAGAMENTO FATURA", -396410, { account_id: 2, kind: "transferencia" }),
  ];
}

export const rules: S["RuleOut"][] = [
  { id: 1, priority: 100, active: true, account_id: null, description: "PAG*JOSEMARIA", match_mode: "contains", min_amount_cents: null, max_amount_cents: null, category_id: 5, origin: "correcao", revision: 1, created_at: "2026-09-02T12:00:00Z", updated_at: "2026-09-02T12:00:00Z" },
  { id: 2, priority: 100, active: true, account_id: null, description: "UBER", match_mode: "contains", min_amount_cents: null, max_amount_cents: null, category_id: 4, origin: "manual", revision: 1, created_at: "2026-08-02T12:00:00Z", updated_at: "2026-08-02T12:00:00Z" },
  { id: 3, priority: 100, active: false, account_id: 1, description: "OFICINA", match_mode: "contains", min_amount_cents: null, max_amount_cents: null, category_id: 6, origin: "manual", revision: 2, created_at: "2026-08-02T12:00:00Z", updated_at: "2026-09-02T12:00:00Z" },
];

const limit = (category_id: number, limit_cents: number, spent_cents: number, pending_cents = 0): S["LimitOut"] => ({
  month: "2026-10", category_id, limit_cents, revision: 1, spent_cents, pending_cents,
  remaining_cents: limit_cents - spent_cents, exceeded_cents: Math.max(0, spent_cents - limit_cents),
});

export const limits: S["LimitsOut"] = {
  month: "2026-10", basis: "competence_month",
  flow: { entradas_cents: 1240000, saidas_cents: 987035, fluxo_cents: 252965, entradas_pendentes_cents: 0, saidas_pendentes_cents: 20027 },
  items: [limit(5, 60000, 81240, 3800), limit(3, 160000, 148022)],
};

const asset = (name: string, kind: S["AssetKind"], market: S["Market"] = "b3"): S["AssetRef"] => ({ name, kind, market, quote_currency: "BRL", price_source: "b3-consolidado", symbol: name });

export const b3Preview: S["InvestmentImportPreview"] = {
  years: [], skipped_rows: [], internal_transfer_count: 0,
  source: "b3", month: "2026-10", preview_sha256: "a".repeat(64), parser_version: "b3-1", warnings: ["b3_month_mismatch"], requires_confirmation: true,
  positions: [
    { asset: asset("Tesouro Selic 2029", "tesouro"), as_of: "2026-10-23", quantity: "1.5", value_cents: 2248000, applied_cents: 2200000, venue: "", situation: "", origin: "arquivo", quality: "medida" },
    { asset: asset("CDB do Inter", "renda_fixa"), as_of: "2026-10-23", quantity: "1", value_cents: 1670000, applied_cents: 1640000, venue: "", situation: "", origin: "arquivo", quality: "medida" },
    { asset: asset("Ações no Brasil", "acao"), as_of: "2026-10-23", quantity: "100", value_cents: null, applied_cents: null, venue: "", situation: "", origin: "arquivo", quality: "desconhecida" },
  ],
  movements: [
    { kind: "compra", posted_on: "2026-10-05", asset: asset("Tesouro Selic 2029", "tesouro"), quantity: "0.1", amount_cents: 140000, brl_quality: "medido", native_amount: null, native_currency: null, fee_cents: null, fx: null },
    { kind: "rendimento", posted_on: "2026-10-15", asset: asset("Ações no Brasil", "acao"), quantity: null, amount_cents: 4210, brl_quality: "medido", native_amount: null, native_currency: null, fee_cents: null, fx: null },
  ],
  prices: [],
};

export const okxPreview: S["InvestmentImportPreview"] = {
  years: [], skipped_rows: [], internal_transfer_count: 0,
  source: "funding", month: null, preview_sha256: "b".repeat(64), parser_version: "okx-1", warnings: ["amount_brl_missing"], requires_confirmation: false,
  positions: [], prices: [],
  movements: [
    { kind: "rendimento", posted_on: "2026-10-22", asset: { ...asset("Ether", "cripto", "okx"), quote_currency: "USDT", price_source: "okx" }, quantity: "0.0012", amount_cents: null, brl_quality: null, native_amount: null, native_currency: null, fee_cents: null, fx: null },
    { kind: "airdrop", posted_on: "2026-10-23", asset: { ...asset("Moeda de airdrop", "cripto", "okx"), quote_currency: "USDT", price_source: "okx" }, quantity: "10", amount_cents: 0, brl_quality: "medido", native_amount: null, native_currency: null, fee_cents: null, fx: null },
  ],
};
