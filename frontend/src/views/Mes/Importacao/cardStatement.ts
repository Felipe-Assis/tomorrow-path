import { parseDateInput, parseMonthInput } from "../../../components/FormInput/parse";
import type { components } from "../../../api/types";

export type CardStatement = NonNullable<components["schemas"]["BatchPreview"]["batch"]["card_statement"]>;
export type StatementDates = { competence_month: string; closes_on: string };

export function statementReady(statement: CardStatement, dates: StatementDates): boolean {
  return statement.confirmed && statement.difference_cents === 0 && Boolean(statement.competence_month && statement.closes_on)
    && statement.competence_month === parseMonthInput(dates.competence_month) && statement.closes_on === parseDateInput(dates.closes_on);
}

const PDF_FAILURES: Record<string, string> = {
  pdf_invalid: "Não foi possível abrir este PDF. Baixe a fatura de novo no Inter e envie outra vez.",
  pdf_password_required: "Este PDF está protegido por senha. Envie uma cópia sem proteção.",
  pdf_no_text: "Este PDF não tem texto legível. Envie a fatura original do Inter, sem digitalizar.",
  nao_suportado: "Este PDF não tem texto legível. Envie a fatura original do Inter, sem digitalizar.",
  pdf_layout_unknown: "Este PDF não parece a fatura do cartão Inter no formato que o TomorrowPath lê. Baixe a fatura em PDF no app ou site do Inter e envie de novo.",
  total_divergente: "A soma dos lançamentos lidos não bate com o total da fatura. Baixe o PDF de novo no Inter e envie outra vez.",
};

export function pdfFailure(code: string): string {
  return `${PDF_FAILURES[code] ?? "Não foi possível conferir esta fatura. Envie o PDF original da fatura do cartão Inter. Alguns formatos de fatura ainda não são reconhecidos."} Nenhum lançamento foi importado.`;
}
