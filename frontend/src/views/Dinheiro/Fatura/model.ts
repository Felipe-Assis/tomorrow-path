// Regras de texto da tela da fatura (F-1; ADR-04; 03 §4.1). Sem I/O: testado em tests/fatura.test.ts.
// A diferença repete a conta que o backend faz ao conciliar; quem decide é sempre o PATCH.
import type { components } from "../../../api/types";
import { monthLabel, parseMonth } from "../../../app/month";
import { centsInput, money, plural, shortDate, type Account, type Transaction } from "../model";

type S = components["schemas"];
export type Invoice = S["InvoiceOut"];
export type Installment = S["InstallmentOut"];
export type Purchase = S["PurchaseOut"];

/** Total impresso menos lançamentos, saldo anterior e ajustes; sem total impresso não há diferença. */
export function invoiceDifference(invoice: Invoice): number | null {
  if (invoice.informed_total_cents === null) return null;
  return invoice.informed_total_cents - invoice.items_total_cents - (invoice.previous_balance_cents ?? 0) - (invoice.informed_adjustments_cents ?? 0);
}

/** Dia da conciliação em São Paulo ("09/10"). */
export function reconciledOn(invoice: Invoice): string | null {
  if (!invoice.reconciled_at) return null;
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date(invoice.reconciled_at));
  return shortDate(day);
}

/** O banco do cartão, como no Fechamento ("Fatura do Nubank"); sem banco, o nome da conta. */
export function invoiceOwner(invoice: Invoice, accounts: Account[]): string | null {
  const account = accounts.find((item) => item.id === invoice.account_id);
  return account ? account.institution ?? account.name : null;
}

export function monthName(month: string): string {
  return monthLabel(parseMonth(month)!).name;
}

export function invoiceHeadline(invoice: Invoice, pending: number): string {
  const name = monthName(invoice.competence_month);
  const day = reconciledOn(invoice);
  if (day) return `Fatura de ${name} conciliada em ${day}.`;
  if (pending > 0) return `${pending === 1 ? "Falta" : "Faltam"} ${plural(pending, "lançamento", "lançamentos")} para revisar na fatura de ${name}.`;
  const difference = invoiceDifference(invoice);
  if (difference === null) return `Fatura de ${name} sem o total impresso.`;
  if (difference === 0) return `A fatura de ${name} bate com o total impresso.`;
  return `A fatura de ${name} tem diferença de ${money(Math.abs(difference))}.`;
}

/** "Parcela 2 de 10" pela identidade explícita (parcela ligada ao lançamento), nunca pela descrição. */
export function installmentLabel(item: Transaction, installments: Installment[], purchases: Purchase[]): string | null {
  const installment = installments.find((entry) => entry.transaction_id === item.id || (item.installment_id !== null && entry.id === item.installment_id));
  if (!installment) return null;
  const purchase = purchases.find((entry) => entry.id === installment.purchase_id);
  return purchase ? `Parcela ${installment.number} de ${purchase.total_count}` : `Parcela ${installment.number}`;
}

export function iofNote(item: Transaction): string | null {
  if (item.iof_cents === null || item.iof_mode === null) return null;
  return `IOF de ${money(item.iof_cents)} ${item.iof_mode === "separate" ? "à parte" : "incluído"}`;
}

/** Compras a que o estorno ou o IOF podem se ligar: despesas da mesma conta, as mais prováveis primeiro.
 *  A descrição não decide nada aqui: só a ordem sugere (orquestrador, 02/11/2026). */
export function linkCandidates(item: Transaction, pool: Transaction[]): Transaction[] {
  const iof = item.kind === "despesa";
  const taken = new Set(pool.filter((entry) => entry.iof_of_id !== null && entry.id !== item.id).map((entry) => entry.iof_of_id));
  const candidates = pool.filter((entry) => entry.kind === "despesa" && entry.account_id === item.account_id && entry.id !== item.id
    && entry.voided_at === null && entry.iof_of_id === null
    && (!iof || (entry.iof_mode !== "included" && !taken.has(entry.id))));
  const rank = (entry: Transaction) => (iof && entry.original_currency === null ? 2 : 0) + (entry.posted_on > item.posted_on ? 1 : 0);
  return candidates.sort((a, b) => {
    const byRank = rank(a) - rank(b);
    if (byRank) return byRank;
    // Antes do lançamento: a mais recente primeiro; depois dele: a mais próxima primeiro.
    const later = a.posted_on > item.posted_on;
    const byDate = a.posted_on.localeCompare(b.posted_on) * (later ? 1 : -1);
    return byDate || b.id - a.id;
  });
}

export function linkEffect(item: Transaction, categoryName: string | undefined): string {
  if (item.kind === "estorno") return `O estorno passa a seguir a categoria da compra: ${categoryName ?? "sem categoria"}.`;
  return `A compra passa a mostrar o IOF de ${money(Math.abs(item.amount_cents))} à parte.`;
}

export interface PurchaseForm {
  description: string; purchasedOn: string; count: string; total: string; firstMonth: string; quality: string; cancelled: boolean;
}

export const purchaseForm = (purchase: Purchase): PurchaseForm => ({
  description: purchase.description, purchasedOn: purchase.purchased_on ?? "", count: String(purchase.total_count),
  total: purchase.total_cents === null ? "" : money(purchase.total_cents).replace(/^R\$\s/, ""), firstMonth: purchase.first_month ?? "",
  quality: purchase.quality, cancelled: purchase.cancelled_at !== null,
});

/** Corpo do PATCH com só o que mudou; campo vazio que já era vazio fica de fora. */
export function purchaseChanges(purchase: Purchase, form: PurchaseForm): { changes: Record<string, unknown>; errors: Record<string, string> } {
  const errors: Record<string, string> = {};
  const changes: Record<string, unknown> = { expected_revision: purchase.revision };
  const description = form.description.trim();
  if (!description) errors.description = "Dê um nome à compra.";
  else if (description !== purchase.description) changes.description = description;
  const count = /^\d{1,3}$/.test(form.count.trim()) ? Number(form.count.trim()) : 0;
  if (count < 1 || count > 600) errors.count = "Use um número de 1 a 600.";
  else if (count !== purchase.total_count) changes.total_count = count;
  if (form.total.trim()) {
    const total = centsInput(form.total);
    if (total === null || total === 0) errors.total = "Use só números, como 1.600 ou 1.600,00.";
    else if (total !== purchase.total_cents) changes.total_cents = total;
  }
  if (form.firstMonth && !parseMonth(form.firstMonth)) errors.firstMonth = "Escolha o mês da primeira parcela.";
  else if (form.firstMonth && form.firstMonth !== purchase.first_month) changes.first_month = form.firstMonth;
  if (form.purchasedOn && form.purchasedOn !== purchase.purchased_on) changes.purchased_on = form.purchasedOn;
  if (form.quality !== purchase.quality) changes.quality = form.quality;
  if (form.cancelled !== (purchase.cancelled_at !== null)) changes.cancelled = form.cancelled;
  return { changes, errors };
}
