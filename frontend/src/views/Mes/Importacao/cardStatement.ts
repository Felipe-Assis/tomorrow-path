import type { components } from "../../../api/types";

export type CardStatement = NonNullable<components["schemas"]["BatchPreview"]["batch"]["card_statement"]>;
export type StatementDates = { competence_month: string; closes_on: string };

export function statementReady(statement: CardStatement, dates: StatementDates): boolean {
  return statement.confirmed && statement.difference_cents === 0 && Boolean(statement.competence_month && statement.closes_on)
    && statement.competence_month === dates.competence_month && statement.closes_on === dates.closes_on;
}

const PDF_FAILURES: Record<string, string> = {
  pdf_invalid: "Este PDF está inválido. Baixe a fatura de novo no Inter.",
  pdf_password_required: "Este PDF está protegido por senha. Envie uma cópia sem proteção.",
  pdf_no_text: "Este PDF não tem texto legível. Envie a fatura original do Inter, sem digitalizar.",
  nao_suportado: "Este PDF não tem texto legível. Envie a fatura original do Inter, sem digitalizar.",
  pdf_layout_unknown: "O layout deste PDF ainda não é reconhecido. O leitor aceita apenas o layout Inter validado.",
  total_divergente: "Não foi possível conferir esta fatura: o total interpretado difere do total do PDF.",
};

export function pdfFailure(code: string): string {
  return `${PDF_FAILURES[code] ?? "Não foi possível conferir esta fatura. Confira se é o PDF original do Inter no layout aceito."} Nenhum lançamento foi importado.`;
}
