// Transferências do extrato da conta: grupos à espera do destino e pagamentos de fatura. Sem I/O:
// testado em tests/accountStatement.test.ts.
import type { components } from "../../../api/types";
import { money, plural, shortDate, type Account } from "../model";
import { accountName, monthName } from "./model";

type S = components["schemas"];
export type TransferGroup = S["TransferGroup"];
export type GroupLeg = S["GroupLeg"];
export type InvoicePayment = S["InvoicePayment"];
export type InvoiceMatch = S["InvoiceMatch"];
export type TransferRef = S["TransferRef"];

const reasons: Record<TransferGroup["reason"], { name: string; question: string }> = {
  propria: { name: "Pix entre suas contas", question: "Qual é a sua outra conta?" },
  investimento: { name: "Investimentos", question: "Em qual conta de investimento?" },
  automatica: { name: "BB Rende Fácil", question: "Em qual conta de investimento?" },
  pix_credito: { name: "Pix no crédito", question: "De qual cartão?" },
  escolha: { name: "Transferência", question: "Qual é a outra conta?" },
};

export const groupKey = (group: TransferGroup) => `${group.account_id}-${group.reason}-${group.party ?? ""}`;
export const groupName = (group: TransferGroup) => group.party ?? reasons[group.reason].name;
export const targetQuestion = (group: TransferGroup) => reasons[group.reason].question;

export const targets = (group: TransferGroup, accounts: Account[]) => accounts.filter((account) =>
  !account.archived_at && account.currency === "BRL" && account.id !== group.account_id && group.target_kinds.includes(account.kind));

/** Com o outro lado já importado na conta escolhida, o par se confirma inteiro, não por aqui. */
export const paired = (leg: GroupLeg, target: number | null) => target !== null && (leg.pair_account_ids ?? []).includes(target);

export const legsTotal = (legs: GroupLeg[]) => ({
  in_cents: legs.reduce((sum, leg) => sum + Math.max(leg.amount_cents, 0), 0),
  out_cents: legs.reduce((sum, leg) => sum + Math.max(-leg.amount_cents, 0), 0),
});

export const matchKey = (match: InvoiceMatch) => `${match.account_id}-${match.competence_month}`;

export function matchLabel(match: InvoiceMatch, accounts: Account[]): string {
  const due = match.due_on ? ` · vence ${shortDate(match.due_on)}` : "";
  const rest = match.remaining_cents === match.total_cents ? "" : ` · falta ${money(match.remaining_cents)}`;
  return `${accountName(accounts, match.account_id)}, fatura de ${monthName(match.competence_month)}${due} · total ${money(match.total_cents)}${rest}`;
}

/** Sem as compras que explicam o total, ligar o pagamento tira dos gastos um valor que não está em lugar nenhum. */
export function missingText(match: InvoiceMatch): string {
  if (!match.missing_cents) return "";
  return match.missing_cents > 0
    ? `Faltam ${money(match.missing_cents)} em compras nesta fatura. Se você ligar o pagamento, esse valor sai dos gastos.`
    : `As compras desta fatura passam do total em ${money(-match.missing_cents)}. Confira a fatura antes de ligar.`;
}

export const paymentBody = (item: InvoicePayment, match: InvoiceMatch) => ({
  transaction_id: item.leg.id, expected_revision: item.leg.revision,
  account_id: match.account_id, competence_month: match.competence_month,
});

export function doubleWarning(items: InvoicePayment[]): string {
  const count = items.filter((item) => item.counts_as_expense).length;
  if (!count) return "";
  return `${plural(count, "pagamento de fatura pode", "pagamentos de fatura podem")} estar contando em dobro com as compras do cartão.`;
}
