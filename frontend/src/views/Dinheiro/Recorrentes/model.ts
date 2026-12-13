// Textos da tela O que se repete. Sem I/O; testados em tests/recorrentes.test.ts.
import type { components } from "../../../api/types";
import { billName } from "../../Mes/Calendario/recurring";
import { ledgerSearch, money } from "../model";

type S = components["schemas"];
export type RecurringSpend = S["RecurringSpendOut"];
export type SpendLine = S["RecurringSpendLine"];

/** O mesmo mínimo do cálculo: com menos meses completos não há linhas. */
export const MIN_MONTHS = 3;

const MONTHS = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
export const shortMonth = (month: string) => `${MONTHS[Number(month.slice(5, 7)) - 1]}/${month.slice(2, 4)}`;

/** A manchete fala em reais inteiros; os centavos ficam nas linhas. */
export function headline(data: RecurringSpend): string {
  if (data.lines.some((line) => !line.stopped)) return `${money(Math.round(data.monthly_cents / 100) * 100).replace(/,00$/, "")} se repetem por mês.`;
  if (data.lines.length) return "Nada se repete hoje.";
  return data.months.length < MIN_MONTHS ? "Ainda faltam meses para comparar." : "Nenhum gasto se repetiu.";
}

export const lineName = (line: SpendLine) => (line.name === null ? line.category_name ?? "Sem categoria" : billName(line.name));

/** "subiu R$ 12,00"; sem seis meses, sem mudança ou com o gasto parado, não há o que dizer. */
export function changeText(line: SpendLine): string | null {
  if (line.stopped || !line.change_cents) return null;
  return `${line.change_cents > 0 ? "subiu" : "caiu"} ${money(Math.abs(line.change_cents))}`;
}

/** O filtro de Lançamentos é por mês e categoria; a loja não tem filtro. */
export const ledgerLink = (line: SpendLine) =>
  `/dinheiro/lancamentos?${ledgerSearch({ month: line.ledger_month, state: "revisados", accountId: null, categoryId: line.category_id })}`;
