import type { Account } from "../../Dinheiro/model";

export const CURRENCY_MISMATCH = "A moeda do arquivo não serve para esta conta. Confira as colunas de valor e separe os lançamentos por moeda. Para uma conta em USD, use uma planilha genérica com valores em dólar. Para extratos e faturas em reais, escolha uma conta em BRL.";
export const USD_SHEET = "Use uma planilha genérica. Valores sem marca de moeda entram em USD. O TomorrowPath não converte os valores.";
export const XLSX_CURRENCY_HINT = "No Excel, uma moeda diferente em qualquer parte numérica do formato torna o valor incompatível, mesmo que só apareça nos negativos. Corrija o formato das células.";

export function accountLabel(account: Account | undefined): string {
  if (!account) return "Conta";
  return account.currency === "USD" ? `${account.name} · USD` : account.name;
}
