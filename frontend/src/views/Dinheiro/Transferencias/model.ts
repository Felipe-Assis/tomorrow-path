// Regras de texto da tela de transferências (F-2; ADR-04; 03 §4.1). Sem I/O: testado em
// tests/transferencias.test.ts. Quem decide se o par vale é sempre o POST; a tela só monta o pedido.
import type { components } from "../../../api/types";
import { monthLabel, parseMonth } from "../../../app/month";
import { money, plural, shortDate, type Account } from "../model";

type S = components["schemas"];
export type Suggestion = S["TransferSuggestion"];
export type Transfer = S["TransferView"];
export type TransferBody = S["TransferIn"];
export type Invoice = S["InvoiceOut"];

/** Por que o backend sugeriu o par, nas palavras da tela. */
export const reasonText: Record<Suggestion["reason"], string> = {
  par: "Mesmo valor saiu de uma conta e entrou em outra com até 3 dias de diferença.",
  investimento: "O extrato descreve aplicação, resgate ou remessa para investimento.",
  pagamento_fatura: "O extrato descreve pagamento de fatura.",
};

/** Uma sugestão não tem id: as pontas e as contas a identificam (a mesma ponta pode ter várias contas candidatas). */
export const suggestionKey = (item: Suggestion) =>
  `${item.out_transaction_id ?? "x"}-${item.in_transaction_id ?? "x"}-${item.from_account_id}-${item.to_account_id}`;

/** A ponta observada que dá data e mês ao pagamento: a saída, se houver; senão, a entrada. */
const reference = (item: Suggestion) => item.out_leg ?? item.in_leg ?? null;

/** Faturas que podem ser a paga: do cartão de destino, com a competência da ponta ou vencimento a até
 *  10 dias da data dela. Mais de uma candidata vira escolha da pessoa, nunca da tela. */
export function invoiceCandidates(item: Suggestion, invoices: Invoice[]): Invoice[] {
  const leg = reference(item);
  if (item.reason !== "pagamento_fatura" || !leg) return [];
  const day = Date.parse(leg.posted_on);
  return invoices
    .filter((invoice) => invoice.account_id === item.to_account_id
      && (invoice.competence_month === leg.competence_month || Math.abs(Date.parse(invoice.due_on) - day) <= 10 * 86_400_000))
    .sort((a, b) => a.due_on.localeCompare(b.due_on) || a.id - b.id);
}

/** Corpo do POST /transfers com as revisões lidas das pontas; pagamento de fatura leva a fatura escolhida. */
export function transferBody(item: Suggestion, invoice: Invoice | null): TransferBody {
  const legs = [item.out_leg, item.in_leg].filter((leg) => leg != null);
  return {
    from_account_id: item.from_account_id,
    to_account_id: item.to_account_id,
    amount_cents: item.amount_cents,
    out_transaction_id: item.out_transaction_id,
    in_transaction_id: item.in_transaction_id,
    kind: invoice ? "pagamento_fatura" : "propria",
    invoice_id: invoice?.id ?? null,
    leg_revisions: Object.fromEntries(legs.map((leg) => [String(leg.id), leg.revision])),
  };
}

export function monthName(month: string): string {
  return monthLabel(parseMonth(month)!).name;
}

/** "Fatura de outubro · vence 01/11 · total R$ 4.312,80". */
export function invoiceLabel(invoice: Invoice): string {
  const total = invoice.informed_total_cents === null ? "sem o total impresso" : `total ${money(BigInt(invoice.informed_total_cents))}`;
  return `Fatura de ${monthName(invoice.competence_month)} · vence ${shortDate(invoice.due_on)} · ${total}`;
}

export function accountName(accounts: Account[], id: number): string {
  return accounts.find((account) => account.id === id)?.name ?? "Conta";
}

export function transfersHeadline(pending: number, more: boolean): string {
  if (pending === 0) return "Nenhuma transferência para confirmar.";
  const count = `${pending}${more ? " ou mais" : ""}`;
  return pending === 1 && !more ? "1 transferência para confirmar." : `${count} transferências para confirmar.`;
}

export const confirmedCaption = (count: number, more: boolean) =>
  `${plural(count, "transferência confirmada", "transferências confirmadas")}${more ? ", mais nas próximas páginas" : ""}`;

/** Ids de lançamento que aparecem numa sugestão: Lançamentos avisa e leva à tela. */
export function suggestedIds(items: Suggestion[]): Set<number> {
  const ids = new Set<number>();
  for (const item of items) {
    if (item.out_transaction_id !== null) ids.add(item.out_transaction_id);
    if (item.in_transaction_id !== null) ids.add(item.in_transaction_id);
  }
  return ids;
}

/** Recusa do POST ou do DELETE com as palavras da tela; null quando a mensagem do backend serve. */
export function linkError(code: string, action: "confirmar" | "desfazer"): string | null {
  if (code === "revision_conflict") {
    return action === "confirmar"
      ? "Um dos lançamentos mudou desde a última leitura. A lista foi recarregada: confira e tente de novo."
      : "A transferência mudou desde a última leitura. A lista foi recarregada: confira e tente de novo.";
  }
  if (code === "transfer_taken") return "Um dos lançamentos já está em outra transferência. A lista foi recarregada.";
  if (code === "not_found") return "Esta transferência não existe mais. A lista foi recarregada.";
  return null;
}
