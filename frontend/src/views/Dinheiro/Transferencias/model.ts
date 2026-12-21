// Regras de texto da tela de transferências (F-2; ADR-04; 03 §4.1). Sem I/O: testado em
// tests/transferencias.test.ts. Quem decide se o par vale é sempre o POST; a tela só monta o pedido.
import type { components } from "../../../api/types";
import { monthLabel, parseMonth } from "../../../app/month";
import { money, plural, shortDate, type Account, type Currency } from "../model";

type S = components["schemas"];
export type Suggestion = S["TransferSuggestion"];
export type Transfer = S["TransferView"];
export type TransferBody = S["TransferIn"];
export type Invoice = S["InvoiceChoice"];
export type Leg = S["TransferLeg"];

/** Por que o backend sugeriu o par, nas palavras da tela. */
export const reasonText: Record<Suggestion["reason"], string> = {
  par: "Mesmo valor saiu de uma conta e entrou em outra com até 3 dias de diferença.",
  investimento: "O extrato descreve aplicação, resgate ou remessa para investimento.",
  pagamento_fatura: "Parece o pagamento da fatura do cartão.",
};

/** Uma sugestão não tem id: as pontas e as contas a identificam (a mesma ponta pode ter várias contas candidatas). */
export const suggestionKey = (item: Suggestion) =>
  `${item.out_transaction_id ?? "x"}-${item.in_transaction_id ?? "x"}-${item.from_account_id}-${item.to_account_id}`;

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

/** Texto do botão: o pagamento diz a fatura que quita, depois de escolhida. */
export function confirmText(item: Suggestion, invoice: Invoice | null): string {
  if (item.reason !== "pagamento_fatura") return "Confirmar transferência";
  return invoice ? `Confirmar pagamento da fatura de ${monthName(invoice.competence_month)}` : "Confirmar pagamento";
}

/** Sugestões que sobram depois de confirmar uma: as que dividiam uma ponta com ela também saem. */
export function withoutLegs(items: Suggestion[], done: Suggestion): Suggestion[] {
  const taken = new Set([done.out_transaction_id, done.in_transaction_id].filter((id) => id !== null));
  return items.filter((item) => !taken.has(item.out_transaction_id ?? -1) && !taken.has(item.in_transaction_id ?? -1));
}

/** "Fatura de outubro · vence 01/11 · total R$ 4.312,80". */
export function invoiceLabel(invoice: Invoice, currency: Currency): string {
  const total = invoice.informed_total_cents === null ? "sem o total impresso" : `total ${money(invoice.informed_total_cents, currency)}`;
  return `Fatura de ${monthName(invoice.competence_month)} · vence ${shortDate(invoice.due_on)} · ${total}`;
}

export function accountName(accounts: Account[], id: number): string {
  return accounts.find((account) => account.id === id)?.name ?? "Conta";
}

export function accountCurrency(accounts: Account[], id: number): Currency | undefined {
  return accounts.find((account) => account.id === id)?.currency;
}

export function transferMoney(cents: number | bigint, currency: Currency | undefined): string {
  return currency ? money(cents, currency) : "Moeda não disponível";
}

/** Uma remessa pode ter apenas o débito observado. Um vínculo antigo pode ter duas moedas. */
export function transferAmount(item: Suggestion | Transfer, accounts: Account[]): string {
  const { out_leg: out, in_leg: incoming } = item;
  const outCurrency = out ? accountCurrency(accounts, out.account_id) : undefined;
  const inCurrency = incoming ? accountCurrency(accounts, incoming.account_id) : undefined;
  if (out && incoming) {
    if (outCurrency && outCurrency === inCurrency) return money(item.amount_cents, outCurrency);
    return `Saída ${transferMoney(-out.amount_cents, outCurrency)} · Entrada ${transferMoney(incoming.amount_cents, inCurrency)}`;
  }
  if (out) return transferMoney(-out.amount_cents, outCurrency);
  if (incoming) return transferMoney(incoming.amount_cents, inCurrency);
  return "Moeda não disponível";
}

export function confirmationIssue(item: Suggestion, accounts: Account[]): string | null {
  const source = accounts.find((account) => account.id === item.from_account_id);
  const target = accounts.find((account) => account.id === item.to_account_id);
  if (!source?.currency || !target?.currency) return "Não foi possível identificar a moeda das contas.";
  if (source.currency === target.currency) return null;
  // A remessa sugerida pelo extrato registra apenas o débito em reais (ADR-11).
  if (item.reason === "investimento" && item.out_leg && !item.in_leg && item.in_transaction_id === null
    && source.kind === "corrente" && source.currency === "BRL" && target.kind === "investimento" && target.currency === "USD") return null;
  return "As contas desta sugestão estão em moedas diferentes.";
}

export function transfersHeadline(pending: number, more: boolean, waiting = 0): string {
  // Grupos e pagamentos do extrato têm contagem própria em cada seção.
  if (waiting > 0) return "Transferências para conferir.";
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

const DAY = 86_400_000;

/** Sugestões que o lote confirma (pedido do orquestrador, 02/11/2026): par ou investimento com as duas
 *  pontas, mesmo valor nos dois lados, contas ativas da pessoa e até 1 dia entre as datas; até 3 quando
 *  os extratos dos dois bancos dizem que o Pix foi entre contas do titular. Pagamento de
 *  fatura fica fora (pede a fatura). Ponta que aparece em mais de uma sugestão é ambígua: o backend conta
 *  em todas as sugestões, antes da paginação, e as dela ficam para a confirmação uma a uma. */
export function highConfidence(items: Suggestion[], accounts: Account[]): Suggestion[] {
  const active = new Map(accounts.filter((account) => !account.archived_at).map((account) => [account.id, account.currency]));
  return items.filter((item) => {
    const { out_leg: out, in_leg: incoming } = item;
    if (item.reason === "pagamento_fatura" || item.ambiguous || !out || !incoming) return false;
    const currency = active.get(item.from_account_id);
    if (!currency || currency !== active.get(item.to_account_id)) return false;
    if (BigInt(out.amount_cents) !== -BigInt(incoming.amount_cents) || BigInt(incoming.amount_cents) !== BigInt(item.amount_cents)) return false;
    return Math.abs(Date.parse(incoming.posted_on) - Date.parse(out.posted_on)) <= (item.between_own_accounts ? 3 : 1) * DAY;
  });
}

/** Parada do lote: quantas entraram e, em frase própria, a que não entrou e o motivo. */
export function batchStopped(confirmed: number, total: number, pair: string, amount: string, reason: string): string {
  const head = confirmed === 0 ? `Nenhuma das ${total} foi confirmada.`
    : `${confirmed} de ${total} ${confirmed === 1 ? "confirmada" : "confirmadas"}.`;
  return `${head} A de ${amount}, ${pair}, não entrou. ${reason}`;
}

export function batchTotal(items: Suggestion[], accounts: Account[]): string {
  const totals = new Map<Currency, bigint>();
  for (const item of items) {
    const currency = accountCurrency(accounts, item.from_account_id);
    if (!currency || currency !== accountCurrency(accounts, item.to_account_id)) return "Moeda não disponível";
    totals.set(currency, (totals.get(currency) ?? 0n) + BigInt(item.amount_cents));
  }
  // Ordem fixa para a lista e a folha, independentemente da ordem em que os pares chegaram.
  return [...totals].sort(([left], [right]) => left.localeCompare(right)).map(([currency, sum]) => money(sum, currency)).join(" e ");
}
