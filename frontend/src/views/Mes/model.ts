// Textos e contas do fechamento e da importação do Mês (F-17; 02-voz-e-tom, vocabulário do fechamento
// e tabela 6.4). Valores em centavos inteiros; a prévia soma o revisado e o que falta revisar.
import type { components } from "../../api/types";
import { money, plural, shortDate, type Transaction } from "../Dinheiro/model";
import type { Installment, Purchase } from "../Dinheiro/Fatura/model";

type S = components["schemas"];
export type MonthView = S["MonthView"];
export type MonthState = MonthView["state"];
type Flow = S["FlowOut"];
type Limit = S["LimitOut"];
type Pending = S["MonthPending"];

export interface PendingCounts { transactions: number; invoices: number; imports: number }

export function previewFlow(flow: Flow): { entradas: number; saidas: number; sobra: number } {
  const entradas = flow.entradas_cents + flow.entradas_pendentes_cents;
  const saidas = flow.saidas_cents + flow.saidas_pendentes_cents;
  return { entradas, saidas, sobra: entradas - saidas };
}

function joinNames(items: string[]): string {
  return items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} e ${items[items.length - 1]}`;
}

export function closingHeadline(flow: Flow, limits: Limit[], names: Map<number, string>, monthName: string): string {
  const { sobra } = previewFlow(flow);
  const first = sobra < 0 ? `Faltam ${money(-sobra)} em ${monthName}.` : `Sobram ${money(sobra)} em ${monthName}.`;
  const over = limits.filter((item) => item.exceeded_cents > 0).map((item) => names.get(item.category_id) ?? "Uma categoria");
  if (!over.length) return first;
  return `${first} ${joinNames(over)} ${over.length === 1 ? "passou" : "passaram"} do limite.`;
}

export function stateText(state: MonthState, toReview: number): string {
  if (state === "fechado") return "Fechado";
  if (state === "revisado") return "Revisado";
  return `Importado, ${toReview ? `${toReview} para revisar` : "nada para revisar"}`;
}

export function closingSub(flow: Flow, state: MonthState, toReview: number): string {
  const { entradas, saidas } = previewFlow(flow);
  return `Entradas ${money(entradas)} · Saídas ${money(saidas)} · ${stateText(state, toReview)}`;
}

export function pendingCounts(pending: Pending[]): PendingCounts {
  return {
    transactions: pending.filter((item) => item.kind === "sem_categoria").length,
    invoices: pending.filter((item) => item.kind === "fatura_sem_conciliar").length,
    imports: pending.filter((item) => item.kind === "importacao_aberta").length,
  };
}

const missing = (count: number, one: string, many: string, verb: string) =>
  `${count === 1 ? "Falta" : "Faltam"} ${plural(count, one, many)} para ${verb}`;

export function closingTitle(state: MonthState, counts: PendingCounts, monthName: string): string {
  if (state === "fechado") return `${monthName[0].toUpperCase()}${monthName.slice(1)} está fechado`;
  const what = counts.transactions ? missing(counts.transactions, "lançamento", "lançamentos", "revisar")
    : counts.invoices ? missing(counts.invoices, "fatura", "faturas", "conciliar")
      : counts.imports ? missing(counts.imports, "importação", "importações", "concluir") : null;
  return what ? `${what}, depois fechar ${monthName}` : `Tudo revisado, falta fechar ${monthName}`;
}

/** Ao lado do passo Revisado, sem trocar o nome do passo (voz, "passo atual"). */
export function stepNote(toReview: number): string {
  return toReview === 0 ? "nada para revisar" : `${toReview === 1 ? "falta" : "faltam"} ${toReview} para revisar`;
}

/** Botão secundário do próximo passo: diz o objeto, não "o 1" (voz §6.1, teste da voz alta). */
export function ruleConfirmLabel(count: number): string {
  return `Confirmar ${plural(count, "lançamento", "lançamentos")} com categoria pela regra`;
}

/** Quanto do segmento da categoria passou do limite (0 a 100), para hachurar só esse trecho. */
export function exceededShare(spentCents: number, exceededCents: number): number {
  if (spentCents <= 0 || exceededCents <= 0) return 0;
  return Math.min(100, (exceededCents / spentCents) * 100);
}

export function bankImportHeadline(read: number, toCheck: number): string {
  if (read === 0) return "Nenhum lançamento lido.";
  const first = `${plural(read, "lançamento lido", "lançamentos lidos")}`;
  return toCheck ? `${first} e ${plural(toCheck, "valor", "valores")} para conferir.` : `${first}.`;
}

/** Nome da categoria → chave de [data-cat] em tokens.css ("Casa e manutenção" → "casa-manutencao"). */
export function categorySlug(name: string): string {
  return name.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().split(/\s+/).filter((word) => word && word !== "e").join("-");
}

export function invoiceDates(invoice: { closes_on: string; due_on: string }, today: string): string {
  const closes = invoice.closes_on === today ? "Fecha hoje" : invoice.closes_on < today ? `Fechou ${shortDate(invoice.closes_on)}` : `Fecha ${shortDate(invoice.closes_on)}`;
  return `${closes} · vence ${shortDate(invoice.due_on)}`;
}

export function futureInstallments(items: { expected_month: string; expected_amount_cents: number; state: string }[], month: string): { cents: number; last: string | null } {
  const future = items.filter((item) => item.state === "prevista" && item.expected_month > month);
  return {
    cents: future.reduce((sum, item) => sum + Math.abs(item.expected_amount_cents), 0),
    last: future.reduce<string | null>((last, item) => (last === null || item.expected_month > last ? item.expected_month : last), null),
  };
}

export interface BigPurchase { item: Transaction; parcel: { number: number; total: number | null } | null }

/**
 * As maiores compras novas do mês: saída que não é transferência, estorno, IOF nem compra já estornada,
 * e não é parcela 2 ou mais de uma compra parcelada (a parcela 1 conta como nova). Parcela sem
 * identidade conhecida fica de fora, porque pode ser de um mês anterior.
 */
export function biggestPurchases(items: Transaction[], installments: Installment[], purchases: Purchase[], limit = 5): BigPurchase[] {
  const reversed = new Set(items.filter((item) => item.kind === "estorno" && item.reversal_of_id !== null).map((item) => item.reversal_of_id));
  const result: BigPurchase[] = [];
  for (const item of items) {
    if (item.kind !== "despesa" || item.amount_cents >= 0 || item.iof_of_id !== null || reversed.has(item.id)) continue;
    if (item.installment_id === null) { result.push({ item, parcel: null }); continue; }
    const installment = installments.find((entry) => entry.id === item.installment_id);
    if (!installment || installment.number !== 1) continue;
    result.push({ item, parcel: { number: 1, total: purchases.find((entry) => entry.id === installment.purchase_id)?.total_count ?? null } });
  }
  return result.sort((a, b) => a.item.amount_cents - b.item.amount_cents || a.item.posted_on.localeCompare(b.item.posted_on) || a.item.id - b.item.id).slice(0, limit);
}
