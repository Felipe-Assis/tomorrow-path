// Regras de texto e de URL das telas de Dinheiro (03 §7; voz §4 e §6). Sem I/O: tudo testado em
// tests/dinheiro.test.ts com os números fictícios de dados-do-dia.md.
import type { components } from "../../api/types";
import { parseMonth } from "../../app/month";

type S = components["schemas"];
export type Account = S["AccountOut"];
export type Currency = S["Currency"];
export type Category = S["CategoryOut"];
export type Transaction = S["TransactionOut"];
export type Rule = S["RuleOut"];
export type RuleDraft = S["RuleIn"];
export type Limit = S["LimitOut"];
export type Limits = S["LimitsOut"];
export type Kind = S["TransactionKind"];

/** Centavos com o menos U+2212 (voz §4); BigInt para não perder centavo em valor grande. */
export function money(cents: number | bigint, currency: Currency = "BRL"): string {
  const whole = BigInt(cents);
  const abs = whole < 0n ? -whole : whole;
  const symbol = currency === "USD" ? "US$" : "R$";
  return `${whole < 0n ? "−" : ""}${symbol} ${(abs / 100n).toLocaleString("pt-BR")},${String(abs % 100n).padStart(2, "0")}`;
}

/** Sinal colado ao símbolo da moeda em lista mista. Transferência fica sem sinal. */
export function signedMoney(cents: number, kind: Kind, currency?: Currency): string {
  if (kind === "transferencia") return money(Math.abs(cents), currency);
  return cents < 0 ? money(cents, currency) : `+${money(cents, currency)}`;
}

export type FreeToday = S["FreeToday"];

/** "R$ 42 por dia até o dia 30." Reais inteiros, para baixo; abaixo de R$ 1 mostra os centavos.
 * Sem número, ou com livre zero ou negativo, devolve nulo: "por dia" negativo não ajuda na loja. */
export function perDayText(free: FreeToday | null | undefined): string | null {
  const cents = free?.per_day_cents;
  if (!free || cents == null || cents <= 0) return null;
  const amount = cents >= 100 ? money(cents - (cents % 100)).replace(/,00$/, "") : money(cents);
  return `${amount} por dia até o dia ${free.until_day}.`;
}

/** "Livre de verdade: R$ 880,00", negativo com o menos U+2212. */
export const freeText = (free: FreeToday) => `Livre de verdade: ${money(free.free_cents)}`;

/** "1.600", "1.600,00" ou "600,5" → centavos; qualquer outra forma é recusada, nunca adivinhada. */
export function centsInput(value: string): number | null {
  const text = value.trim();
  if (!/^(?:\d+|\d{1,3}(?:\.\d{3})+)(?:,\d{1,2})?$/.test(text)) return null;
  const [whole, decimal = ""] = text.replaceAll(".", "").split(",");
  const cents = BigInt(whole) * 100n + BigInt(decimal.padEnd(2, "0"));
  return cents <= BigInt(Number.MAX_SAFE_INTEGER) ? Number(cents) : null;
}

export const shortDate = (value: string) => `${value.slice(8, 10)}/${value.slice(5, 7)}`;

/** Mês anterior ou seguinte em "AAAA-MM" (a URL guarda o mês, 03 §7). */
export function shiftMonth(month: string, offset: number): string {
  const { year, month: number } = parseMonth(month)!;
  const serial = year * 12 + number - 1 + offset;
  return `${String(Math.floor(serial / 12)).padStart(4, "0")}-${String(serial % 12 + 1).padStart(2, "0")}`;
}

export type ReviewFilter = "todos" | "revisar" | "revisados";
export interface LedgerFilters { month: string; state: ReviewFilter; accountId: number | null; categoryId: number | null }

const positiveId = (value: string | null) => (value && /^[1-9]\d{0,15}$/.test(value) ? Number(value) : null);

/** Mês, situação, conta e categoria vêm da URL (03 §7); o que não vale volta ao padrão. */
export function ledgerFilters(search: URLSearchParams, current: string): LedgerFilters {
  const month = search.get("mes") ?? "";
  const state = search.get("estado");
  return {
    month: parseMonth(month) ? month : current,
    state: state === "revisar" || state === "revisados" ? state : "todos",
    accountId: positiveId(search.get("conta")),
    categoryId: positiveId(search.get("categoria")),
  };
}

export function ledgerSearch(filters: LedgerFilters): string {
  const params = new URLSearchParams({ mes: filters.month });
  if (filters.state !== "todos") params.set("estado", filters.state);
  if (filters.accountId) params.set("conta", String(filters.accountId));
  if (filters.categoryId) params.set("categoria", String(filters.categoryId));
  return params.toString();
}

export const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

export const reach = (count: number) => `${plural(count, "lançamento", "lançamentos")} para revisar ${count === 1 ? "entra" : "entram"} nesta regra.`;

export function transactionsHeadline({ pending, total, monthName }: { pending: number; total: number; monthName: string }): string {
  if (pending === 1) return `Falta 1 lançamento de ${monthName} para revisar.`;
  if (pending > 1) return `Faltam ${pending} lançamentos de ${monthName} para revisar.`;
  if (total === 0) return `Nenhum lançamento em ${monthName}.`;
  return total === 1 ? `O lançamento de ${monthName} está revisado.` : `Os ${total} lançamentos de ${monthName} estão revisados.`;
}

const joinNames = (names: string[]) => (names.length > 1 ? `${names.slice(0, -1).join(", ")} e ${names.at(-1)}` : names[0]);

/** Manchete diz o nome da categoria que passou (voz §6.2, regra 5), nunca "1 limite". */
export function limitsHeadline(items: Limit[], names: Map<number, string>, monthName: string): string {
  if (!items.length) return `Nenhum limite em ${monthName}.`;
  const over = items.filter((item) => item.exceeded_cents > 0);
  if (!over.length) {
    const projected = items.find((item) => BigInt(item.spent_cents) + BigInt(item.pending_cents) > BigInt(item.limit_cents));
    if (projected) return `${names.get(projected.category_id) ?? "Uma categoria"} pode passar do limite em ${monthName}.`;
    return `Nenhuma categoria passou do limite em ${monthName}.`;
  }
  const label = joinNames(over.map((item) => names.get(item.category_id) ?? "Uma categoria"));
  return over.length === 1 ? `${label} passou do limite em ${money(over[0].exceeded_cents)}.` : `${label} passaram do limite.`;
}

export function limitLine(item: Limit): string {
  const projected = BigInt(item.spent_cents) + BigInt(item.pending_cents) - BigInt(item.limit_cents);
  if (item.pending_cents > 0 && projected > 0n) return `Com o que falta revisar, passa ${money(projected)}`;
  if (item.exceeded_cents > 0) return `Passou ${money(item.exceeded_cents)}`;
  return item.remaining_cents > 0 ? `Restam ${money(item.remaining_cents)}` : "No limite";
}

type RuleShape = Pick<RuleDraft, "description" | "match_mode" | "category_id" | "account_id" | "min_amount_cents" | "max_amount_cents">;

/** A regra lida como frase (voz §3: "Sempre que a descrição tiver…"). */
export function ruleSentence(rule: RuleShape, categoryName: string, accountName: string | null, type: Category["type"]): string {
  const start = rule.match_mode === "exact" ? `Quando a descrição for “${rule.description}”` : `Sempre que a descrição tiver “${rule.description}”`;
  const parts = [start];
  if (accountName) parts.push(`no ${accountName}`);
  const { from, to } = rangeMagnitude(rule, type);
  if (from !== null && to !== null) parts.push(`de ${money(from)} a ${money(to)}`);
  else if (from !== null) parts.push(`a partir de ${money(from)}`);
  else if (to !== null) parts.push(`até ${money(to)}`);
  return `${parts.join(", ")}, usar ${categoryName}.`;
}

type RangeShape = Pick<RuleDraft, "min_amount_cents" | "max_amount_cents">;

/** Gasto chega negativo (−R$ 50 < −R$ 10): a faixa de despesa é gravada com sinal e invertida.
 * Na tela a faixa aparece sem sinal, do menor para o maior valor. O tipo vem da categoria, nunca do
 * sinal gravado. Um "De" de zero ou menos não limita nada e some; um "Até" abaixo de zero vira zero,
 * para a faixa vinda da API com sinal misto ou trocado aparecer sem sinal e salvar de novo. */
function rangeMagnitude(rule: RangeShape, type: Category["type"]): { from: number | null; to: number | null } {
  const min = rule.min_amount_cents ?? null, max = rule.max_amount_cents ?? null;
  const [from, to] = type === "despesa" ? [max === null ? null : -max, min === null ? null : -min] : [min, max];
  return { from: from !== null && from > 0 ? from : null, to: to === null ? null : Math.max(0, to) };
}

const reaisText = (cents: number | null) => (cents === null ? "" : money(cents).replace(/^R\$\s/, ""));

export function rangeFields(rule: RangeShape, type: Category["type"]): { from: string; to: string } {
  const { from, to } = rangeMagnitude(rule, type);
  return { from: reaisText(from), to: reaisText(to) };
}

type RangeResult = { range: { min_amount_cents: number | null; max_amount_cents: number | null } } | { errors: { from?: string; to?: string } };

/** "De" e "até" em reais, sem sinal, para os centavos que a API compara com o valor do lançamento. */
export function rangeCents(fromText: string, toText: string, type: Category["type"]): RangeResult {
  const read = (text: string): { cents: number | null; error?: string } => {
    if (!text.trim()) return { cents: null };
    if (/^\s*[-−]/.test(text)) return { cents: null, error: "Escreva o valor sem sinal, como 50 ou 50,00." };
    const cents = centsInput(text);
    return cents === null ? { cents, error: "Use só números, como 50 ou 50,00." } : { cents };
  };
  const from = read(fromText), to = read(toText);
  const errors: { from?: string; to?: string } = {};
  if (from.error) errors.from = from.error;
  if (to.error) errors.to = to.error;
  if (from.cents !== null && to.cents !== null && from.cents > to.cents) errors.to = "Use um valor maior que o do campo De.";
  if (errors.from || errors.to) return { errors };
  // "De 0" é o mesmo que sem limite de baixo.
  const low = from.cents || null, high = to.cents;
  return type === "despesa"
    ? { range: { min_amount_cents: high === null ? null : -high, max_amount_cents: low === null ? null : -low } }
    : { range: { min_amount_cents: low, max_amount_cents: high } };
}

/** Sobe (−1) ou desce (+1) uma regra uma posição; nulo na ponta. A posição volta contada de 1. */
export function moveRule<T extends { id: number }>(list: T[], id: number, step: -1 | 1): { order: T[]; position: number } | null {
  const index = list.findIndex((item) => item.id === id);
  const target = index + step;
  if (index < 0 || target < 0 || target >= list.length) return null;
  const order = [...list];
  [order[index], order[target]] = [order[target], order[index]];
  return { order, position: target + 1 };
}

const collator = new Intl.Collator("pt-BR");
export interface CategoryNode { category: Category; children: Category[] }

/** Dois níveis no máximo (03 §4.1): filhas logo abaixo da mãe; arquivadas ficam à parte. */
export function categoryTree(items: Category[]): { active: CategoryNode[]; archived: Category[] } {
  const active = items.filter((item) => !item.archived_at);
  const byName = (a: Category, b: Category) => collator.compare(a.name, b.name);
  const ids = new Set(active.map((item) => item.id));
  return {
    active: active.filter((item) => item.parent_id === null || !ids.has(item.parent_id)).sort(byName)
      .map((category) => ({ category, children: active.filter((item) => item.parent_id === category.id).sort(byName) })),
    archived: items.filter((item) => item.archived_at).sort(byName),
  };
}

export function importHeadline(counts: { positions: number; movements: number; prices: number }, source: "b3" | "okx"): string {
  const where = source === "b3" ? "no relatório" : "no arquivo da OKX";
  const parts = [
    counts.positions ? plural(counts.positions, "posição", "posições") : "",
    counts.movements ? plural(counts.movements, "movimento", "movimentos") : "",
  ].filter(Boolean);
  if (!parts.length) return source === "b3" ? "Nenhuma posição no relatório." : "Nenhum movimento no arquivo da OKX.";
  // Concordância: só posições pede o feminino; misto ou só movimentos fica no masculino.
  const total = counts.positions + counts.movements;
  const read = counts.movements ? (total === 1 ? "lido" : "lidos") : total === 1 ? "lida" : "lidas";
  return `${parts.join(" e ")} ${read} ${where}.`;
}
