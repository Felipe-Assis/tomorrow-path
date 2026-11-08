// Regras puras da sugestão por IA no mapeamento (ADR-13). A amostra sai da inspeção que já está na
// tela; o servidor mascara e monta o texto. Aqui só se decide o que pedir, quando a confirmação
// deixa de valer e como a resposta volta para o formulário, sempre para revisão.
import type { Delimiter, Encoding, ImportSample } from "../../../../api/ai";
import { DATE_FORMATS, fitToInspection, type Mapping, type Sample } from "./model";

export const MAX_COLUMNS = 64;
export const MAX_ROWS = 30;
const MAX_CELL = 2000;
const DELIMITERS: Delimiter[] = [";", ",", "\t", "|"];
const ENCODINGS: Encoding[] = ["utf-8", "utf-8-sig", "cp1252"];

/** O corpo de /preview e /send, ou o motivo de não dar para pedir. */
export function sampleFor(inspection: Sample): { ok: true; sample: ImportSample } | { ok: false; reason: string } {
  if (inspection.kind !== "csv" && inspection.kind !== "xlsx") return { ok: false, reason: "A IA só lê planilha CSV ou XLSX." };
  if (!inspection.headers.length) return { ok: false, reason: "O arquivo não tem cabeçalho para a IA ler." };
  if (inspection.headers.length > MAX_COLUMNS) return { ok: false, reason: `A planilha tem ${inspection.headers.length} colunas; a IA aceita até ${MAX_COLUMNS}.` };
  const width = inspection.headers.length;
  const types = inspection.sample_types.slice(0, MAX_ROWS);
  // Data nativa do XLSX chega como "2026-11-02T00:00:00"; o mascaramento só mantém data inteira, então
  // a célula de tipo data vai como "2026-11-02", igual ao scripts/ai_eval_mapping.py. Texto comum não muda.
  const cell = (value: string, type: string | undefined) => (type === "date" && /^\d{4}-\d{2}-\d{2}(?:[T ]|$)/.test(value) ? value.slice(0, 10) : value.slice(0, MAX_CELL));
  const rows = inspection.sample_rows.slice(0, MAX_ROWS).map((row, line) => Array.from({ length: width }, (_, index) => cell(row[index] ?? "", types[line]?.[index])));
  const native = inspection.kind === "xlsx"
    ? inspection.headers.map((_, column) => column).filter((column) => types.some((row) => row[column] === "date"))
    : [];
  return {
    ok: true,
    sample: {
      file_kind: inspection.kind,
      headers: inspection.headers.map((header) => header.slice(0, MAX_CELL)),
      rows,
      delimiter: DELIMITERS.includes(inspection.delimiter as Delimiter) ? inspection.delimiter as Delimiter : null,
      encoding: ENCODINGS.includes(inspection.encoding as Encoding) ? inspection.encoding as Encoding : null,
      header_row: inspection.header_row,
      native_date_columns: native,
    },
  };
}

/** A confirmação vale para esta amostra com este modelo e esta revisão dos ajustes. Mudou qualquer
 * um, a prévia antiga não serve (o servidor também confere pelo hash). */
export function consentKey(sample: ImportSample, model: string, revision: number): string {
  return JSON.stringify([model, revision, sample]);
}

const MESSAGES: Record<string, string> = {
  ia_desligada: "A IA está desligada. Ligue em Ajustes › IA para pedir a sugestão.",
  ia_sem_chave: "Falta a chave da OpenAI. Guarde a chave em Ajustes › IA.",
  previa_mudou: "A prévia mudou ou já foi usada. Abra a prévia de novo e confira o texto antes de enviar.",
  ia_recusou: "A OpenAI recusou o pedido. Nada foi aplicado; você pode mapear as colunas à mão.",
  ia_indisponivel: "A OpenAI não respondeu. Nada foi aplicado. Um novo envio pede uma nova prévia e uma nova confirmação.",
  ia_resposta_invalida: "A resposta da OpenAI não coube no formato do mapeamento e foi descartada. Nada foi aplicado.",
  not_on_mobile: "A sugestão da IA só é pedida no PC.",
  validation_error: "Esta amostra não cabe no pedido à IA (até 64 colunas e 30 linhas). Mapeie as colunas à mão.",
};

/** Mensagem da tela para um erro da API. Falha de rede no envio é ambígua: o pedido pode ter saído. */
export function aiErrorMessage(code: string, serverMessage: string, during: "preview" | "send"): string {
  if (code === "network") {
    return during === "send"
      ? "A conexão com o servidor local caiu durante o envio. O pedido pode ter saído: confira em Ajustes › IA › O que saiu deste PC antes de pedir de novo."
      : "Não foi possível falar com o servidor local. Nada foi enviado. Tente de novo.";
  }
  return MESSAGES[code] ?? serverMessage;
}

/** Depois destes erros a prévia não vale mais: o servidor consumiu a confirmação ou recusa o hash. */
export function needsNewPreview(code: string): boolean {
  return code !== "not_on_mobile";
}

const isText = (value: unknown): value is string => typeof value === "string";
const isNullableText = (value: unknown) => value === null || isText(value);

/** A sugestão como Mapping, presa à amostra da tela, e quais colunas sugeridas não existem nela.
 * O servidor já validou o schema; aqui se confere a forma de novo antes de entrar no formulário. */
export function applySuggestion(raw: unknown, inspection: Sample): { ok: true; mapping: Mapping; missing: string[] } | { ok: false } {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { ok: false };
  const value = raw as Record<string, unknown>;
  const columns = value.columns as Record<string, unknown> | null | undefined;
  // date_format fora do contrato quebraria a conversão da amostra: só os formatos que o leitor conhece.
  if (value.version !== 1 || !columns || typeof columns !== "object" || !isText(columns.date) || !Array.isArray(columns.description)
    || !columns.description.every(isText) || !["amount", "debit", "credit", "installment", "category", "original_amount", "original_currency"].every((key) => isNullableText(columns[key]))
    || !Array.isArray(value.ignore_rows_containing) || !value.ignore_rows_containing.every(isText)
    || ![",", "."].includes(value.decimal as string) || !["natural", "invertido", "debit_credit"].includes(value.sign as string)
    || !DATE_FORMATS.some(([format]) => format === value.date_format)) {
    return { ok: false };
  }
  const mapping = value as unknown as Mapping;
  const named = [columns.date, ...columns.description, ...["amount", "debit", "credit", "installment", "category", "original_amount", "original_currency"].map((key) => columns[key])]
    .filter((name): name is string => isText(name) && name !== "");
  const missing = [...new Set(named.filter((name) => !inspection.headers.includes(name)))];
  return { ok: true, mapping: fitToInspection(mapping, inspection), missing };
}

/** "US$ 0,0021" com vírgula decimal; null vira o texto de indisponível. */
export function usd(value: string | null): string {
  if (value === null) return "indisponível para este modelo";
  return `US$ ${value.replace(/0+$/, "").replace(/\.$/, ".00").replace(".", ",")}`;
}
