import { displayInput, inputError, parseDateInput, parseMonthInput } from "../../../components/FormInput/parse";
// Regras de texto da tela da fatura (F-1; ADR-04; 03 §4.1). Sem I/O: testado em tests/fatura.test.ts.
// A diferença repete a conta que o backend faz ao conciliar; quem decide é sempre o PATCH.
import type { components } from "../../../api/types";
import { monthLabel, parseMonth } from "../../../app/month";
import { centsInput, money, plural, shortDate, type Account, type Currency, type Transaction } from "../model";

type S = components["schemas"];
export type Invoice = S["InvoiceOut"];
export type Installment = S["InstallmentOut"];
export type Purchase = S["PurchaseOut"];

/** Total impresso menos lançamentos, saldo anterior e ajustes; sem total impresso não há diferença.
 *  Em BigInt: cada operando cabe no inteiro seguro, mas a conta do meio pode não caber e perder centavo. */
export function invoiceDifference(invoice: Invoice): bigint | null {
  if (invoice.informed_total_cents === null) return null;
  return BigInt(invoice.informed_total_cents) - BigInt(invoice.items_total_cents)
    - BigInt(invoice.previous_balance_cents ?? 0) - BigInt(invoice.informed_adjustments_cents ?? 0);
}

const abs = (cents: bigint) => (cents < 0n ? -cents : cents);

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
  if (difference === 0n) return `A fatura de ${name} bate com o total impresso.`;
  return `A fatura de ${name} tem diferença de ${money(abs(difference), invoice.currency ?? undefined)}.`;
}

const capital = (text: string) => `${text[0].toUpperCase()}${text.slice(1)}`;
const reviewWhat = (pending: number) => (pending === 1 ? "o lançamento" : "os lançamentos");
const missingTotal = "A fatura está sem o total impresso. Informe o total para conciliar.";

export interface InvoiceStep {
  /** Qual é a primária: conciliar, revisar os pendentes, informar o total, voltar ao fechamento, ou nada (mês fechado). */
  kind: "conciliar" | "revisar" | "total" | "conciliada" | "fechado";
  title: string;
  meta: string;
}

/** O próximo passo da fatura. Com lançamento para revisar ou sem total impresso o backend recusa
 *  conciliar (invoices.py, update_invoice), então a primária é o que destrava, na ordem da manchete. */
export function invoiceStep(invoice: Invoice, pending: number, closed: boolean): InvoiceStep {
  const name = monthName(invoice.competence_month);
  const why = `Conciliar confere o total impresso com os lançamentos ligados. Sem isso, o fechamento de ${name} fica esperando.`;
  if (closed) return { kind: "fechado", title: `${capital(name)} está fechado`, meta: "Reabra o mês no Fechamento para mudar a fatura." };
  if (invoice.reconciled_at) return { kind: "conciliada", title: "A fatura confere com os lançamentos", meta: `Volte ao fechamento para fechar ${name}.` };
  if (pending > 0) return { kind: "revisar", title: `Revise ${reviewWhat(pending)} antes de conciliar`, meta: why };
  if (invoice.informed_total_cents === null) return { kind: "total", title: "Conciliar a fatura", meta: missingTotal };
  return { kind: "conciliar", title: "Conciliar a fatura", meta: why };
}

/** Recusa do PATCH de conciliar com as palavras da tela; null quando a mensagem do backend serve. */
export function reconcileError(code: string, invoice: Invoice, pending: number): string | null {
  if (code === "revision_conflict") return "A fatura mudou desde a última leitura. Os números foram recarregados: confira e tente de novo.";
  if (code === "invoice_pending") return `Revise ${pending > 1 ? `os ${pending} lançamentos` : reviewWhat(pending)} antes de conciliar.`;
  if (code !== "invoice_difference") return null;
  const difference = invoiceDifference(invoice);
  if (difference === null) return missingTotal;
  const text = "A soma dos lançamentos não bate com o total impresso.";
  return difference === 0n ? text : `${text} Diferença de ${money(abs(difference), invoice.currency ?? undefined)}.`;
}

/** Estorno e IOF ligados: o nome da compra quando ela está na mesma fatura. */
export function linkNote(item: Transaction, items: Transaction[]): string | null {
  if (item.kind === "estorno") {
    if (item.reversal_of_id === null) return "Estorno, reduz as saídas";
    const bought = items.find((entry) => entry.id === item.reversal_of_id);
    return bought ? `Estorno ligado à compra ${bought.description_original}` : "Estorno ligado à compra";
  }
  if (item.iof_of_id === null) return null;
  const bought = items.find((entry) => entry.id === item.iof_of_id);
  return bought ? `IOF da compra ${bought.description_original}` : "IOF de compra internacional";
}

/** "Parcela 2 de 10" pela identidade explícita (parcela ligada ao lançamento), nunca pela descrição. */
export function installmentLabel(item: Transaction, installments: Installment[], purchases: Purchase[]): string | null {
  const installment = installments.find((entry) => entry.transaction_id === item.id || (item.installment_id !== null && entry.id === item.installment_id));
  if (!installment) return null;
  const purchase = purchases.find((entry) => entry.id === installment.purchase_id);
  return purchase ? `Parcela ${installment.number} de ${purchase.total_count}` : `Parcela ${installment.number}`;
}

export function iofNote(item: Transaction, currency?: Currency): string | null {
  if (item.iof_cents === null || item.iof_mode === null) return null;
  return `IOF de ${money(item.iof_cents, currency)} ${item.iof_mode === "separate" ? "à parte" : "incluído"}`;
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

export const looksIof = (item: Transaction) => /\bIOF\b/i.test(item.description_original);

/** O convite de ligar fica em destaque no estorno e quando há indício de IOF: a descrição diz IOF ou a
 *  conta tem compra em moeda estrangeira no período lido. Nas outras despesas, um link discreto. */
export function linkInvite(item: Transaction, pool: Transaction[]): "destaque" | "discreto" {
  if (item.kind === "estorno" || looksIof(item)) return "destaque";
  const foreign = pool.some((entry) => entry.id !== item.id && entry.account_id === item.account_id && entry.kind === "despesa"
    && entry.voided_at === null && entry.original_currency !== null);
  return foreign ? "destaque" : "discreto";
}

export function linkEffect(item: Transaction, categoryName: string | undefined, currency?: Currency): string {
  if (item.kind === "estorno") return `O estorno passa a seguir a categoria da compra: ${categoryName ?? "sem categoria"}.`;
  return `A compra passa a mostrar o IOF de ${money(Math.abs(item.amount_cents), currency)} à parte.`;
}

export interface PurchaseForm {
  description: string; purchasedOn: string; count: string; total: string; firstMonth: string; quality: string; cancelled: boolean;
}

export const purchaseForm = (purchase: Purchase): PurchaseForm => ({
  description: purchase.description, purchasedOn: displayInput(purchase.purchased_on ?? "", "date"), count: String(purchase.total_count),
  total: purchase.total_cents === null ? "" : money(purchase.total_cents).replace(/^R\$\s/, ""), firstMonth: displayInput(purchase.first_month ?? "", "month"),
  quality: purchase.quality, cancelled: purchase.cancelled_at !== null,
});

/** Corpo do PATCH com só o que mudou; campo vazio que já era vazio fica de fora, e campo que tinha
 *  valor e foi apagado vai como null (o backend limpa). */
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
  } else if (purchase.total_cents !== null) changes.total_cents = null;
  // Os dois campos podem ficar vazios; o texto sempre vira AAAA-MM ou AAAA-MM-DD antes de ir para a API.
  const firstMonth = form.firstMonth.trim() ? parseMonthInput(form.firstMonth) : "";
  if (firstMonth === null) errors.firstMonth = inputError("month");
  else if (firstMonth && firstMonth !== purchase.first_month) changes.first_month = firstMonth;
  else if (!firstMonth && purchase.first_month !== null) changes.first_month = null;
  const purchasedOn = form.purchasedOn.trim() ? parseDateInput(form.purchasedOn) : "";
  if (purchasedOn === null) errors.purchasedOn = inputError("date");
  else if (purchasedOn && purchasedOn !== purchase.purchased_on) changes.purchased_on = purchasedOn;
  else if (!purchasedOn && purchase.purchased_on !== null) changes.purchased_on = null;
  if (form.quality !== purchase.quality) changes.quality = form.quality;
  if (form.cancelled !== (purchase.cancelled_at !== null)) changes.cancelled = form.cancelled;
  return { changes, errors };
}

export interface InvoiceForm { total: string; closes: string; due: string }

/** Centavos no formato do campo ("4.312,80", "−10,50"): o mesmo texto de money(), sem o "R$". */
const centsText = (cents: number) => money(cents).replace(/R\$\s/, "");

export const invoiceForm = (invoice: Invoice): InvoiceForm => ({
  total: invoice.informed_total_cents === null ? "" : centsText(invoice.informed_total_cents), closes: displayInput(invoice.closes_on, "date"), due: displayInput(invoice.due_on, "date"),
});

/** Corpo do PATCH da fatura com só o que mudou: um PATCH sem mudança desfaria a conciliação à toa.
 *  O total impresso pode ser negativo (saldo credor) e pode ser apagado (vai null). */
export function invoiceChanges(invoice: Invoice, form: InvoiceForm): { changes: Record<string, unknown>; errors: Record<string, string> } {
  const errors: Record<string, string> = {};
  const changes: Record<string, unknown> = { expected_revision: invoice.revision };
  const text = form.total.trim();
  if (text) {
    const negative = /^[-−]/.test(text);
    const cents = centsInput(negative ? text.slice(1) : text);
    if (cents === null) errors.total = "Use só números, como 1.600 ou 1.600,00.";
    else if ((negative ? -cents : cents) !== invoice.informed_total_cents) changes.informed_total_cents = negative ? -cents : cents;
  } else if (invoice.informed_total_cents !== null) changes.informed_total_cents = null;
  const closes = parseDateInput(form.closes);
  const due = parseDateInput(form.due);
  if (!closes) errors.closes = form.closes ? inputError("date") : "Escolha a data do fechamento.";
  if (!due) errors.due = form.due ? inputError("date") : "Escolha a data do vencimento.";
  else if (closes && due < closes) errors.due = "O vencimento vem depois do fechamento.";
  if (closes && closes !== invoice.closes_on) changes.closes_on = closes;
  if (due && due !== invoice.due_on) changes.due_on = due;
  return { changes, errors };
}
