// Regras puras do mapeamento de planilha (I-2). O leitor de verdade é o do servidor
// (core/imports/tabular.py); aqui só se repete o bastante para mostrar, antes de salvar, como as
// primeiras linhas vão ficar. Nada disto grava nem guarda o arquivo.
import type { components } from "../../../../api/types";
import { money, shortDate, type Currency } from "../../../Dinheiro/model";

type S = components["schemas"];
export type Inspection = S["TabularInspection"];
export type Sample = Pick<Inspection, "kind" | "encoding" | "delimiter" | "sheet" | "sheets" | "header_row" | "headers" | "sample_rows" | "sample_types" | "date1904">;
/** Tipo da célula na amostra: no XLSX, texto e número com o mesmo conteúdo leem diferente. */
export type CellType = Inspection["sample_types"][number][number];
export type DateFormat = "dd/mm/aaaa" | "dd/mm/aa" | "aaaa-mm-dd" | "mm/dd/aaaa" | "dd-mm-aaaa" | "dd.mm.aaaa" | "serial_excel" | "data_excel";
export type Sign = "natural" | "invertido" | "debit_credit";

/** O contrato `docs/contracts/import-mapping-v1.schema.json`. */
export interface Mapping {
  version: 1;
  file: { kind: "csv" | "xlsx"; encoding: "utf-8" | "utf-8-sig" | "cp1252" | null; delimiter: ";" | "," | "\t" | "|" | null; sheet: string | null; header_row: number };
  columns: {
    date: string; description: string[]; amount: string | null; debit: string | null; credit: string | null;
    installment: string | null; category: string | null; original_amount: string | null; original_currency: string | null;
  };
  date_format: DateFormat;
  decimal: "," | ".";
  sign: Sign;
  ignore_rows_containing: string[];
}

export type Converted = { ok: true; date: string; description: string; cents: number } | { ok: false; reason: "data" | "valor"; description: string };

export const DATE_FORMATS: [DateFormat, string][] = [
  ["dd/mm/aaaa", "dd/mm/aaaa (31/10/2026)"], ["dd/mm/aa", "dd/mm/aa (31/10/26)"], ["aaaa-mm-dd", "aaaa-mm-dd (2026-10-31)"],
  ["mm/dd/aaaa", "mm/dd/aaaa (10/31/2026)"], ["dd-mm-aaaa", "dd-mm-aaaa (31-10-2026)"], ["dd.mm.aaaa", "dd.mm.aaaa (31.10.2026)"],
  ["serial_excel", "Número de série do Excel"], ["data_excel", "Data do Excel"],
];

/** Por onde o arquivo entra; PDF Inter não passa pelo mapeamento de planilha. */
export function importKind(filename: string): "ofx" | "pdf" | "tabular" | null {
  const extension = filename.toLowerCase().match(/\.([a-z0-9]+)$/)?.[1];
  if (extension === "ofx") return "ofx";
  if (extension === "pdf") return "pdf";
  if (extension === "csv" || extension === "xlsx" || extension === "xls") return "tabular";
  return null;
}

/** "extrato-2026-10.csv" → "extrato": o perfil vale para todo mês, então a data sai do nome. */
export function profileNameFrom(filename: string): string {
  const name = filename.replace(/\.[^.]+$/, "")
    .replace(/\d{1,2}[-_./]\d{1,2}[-_./]\d{2,4}|\d{4}[-_./]\d{1,2}(?:[-_./]\d{1,2})?|\d{1,2}[-_./]\d{4}|(?<!\d)\d{6,8}(?!\d)/g, " ")
    .replace(/(?:\s+(?:a|de|até))+\s*$/i, " ")
    .replace(/^[\s_.-]+|[\s_.-]+$/g, "")
    .replace(/\s{2,}/g, " ");
  return name || "Planilha";
}

const pad = (value: number) => String(value).padStart(2, "0");
function isoDate(year: number, month: number, day: number): string | null {
  const value = new Date(Date.UTC(year, month - 1, day));
  if (value.getUTCFullYear() !== year || value.getUTCMonth() !== month - 1 || value.getUTCDate() !== day) return null;
  return `${year}-${pad(month)}-${pad(day)}`;
}

const PATTERNS: Partial<Record<DateFormat, [RegExp, ...("d" | "m" | "y" | "yy")[]]>> = {
  "dd/mm/aaaa": [/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/, "d", "m", "y"],
  "dd/mm/aa": [/^(\d{1,2})\/(\d{1,2})\/(\d{2})$/, "d", "m", "yy"],
  "aaaa-mm-dd": [/^(\d{4})-(\d{1,2})-(\d{1,2})$/, "y", "m", "d"],
  "mm/dd/aaaa": [/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/, "m", "d", "y"],
  "dd-mm-aaaa": [/^(\d{1,2})-(\d{1,2})-(\d{4})$/, "d", "m", "y"],
  "dd.mm.aaaa": [/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/, "d", "m", "y"],
};

/** Data da amostra em ISO, ou null. Ano de dois dígitos segue o Python: 69–99 é 1900. */
export function parseDate(text: string, format: DateFormat, type: CellType = "text", date1904 = false): string | null {
  const value = text.trim();
  if (format === "data_excel") {
    // O leitor só aceita célula de data do Excel; texto com cara de data não serve.
    const match = type === "date" ? value.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T ]\d{2}:\d{2}:\d{2}(?:\.\d+)?)?$/) : null;
    return match ? isoDate(Number(match[1]), Number(match[2]), Number(match[3])) : null;
  }
  if (format === "serial_excel") {
    if (!/^\d+(?:\.\d+)?$/.test(value)) return null;
    const days = Math.floor(Number(value));
    // Como o openpyxl: o calendário de 1904 conta de 01/01/1904; o de 1900 conta um 29/02/1900
    // que não existiu, por isso a série abaixo de 60 anda um dia.
    const base = date1904 ? Date.UTC(1904, 0, 1) : Date.UTC(1899, 11, days >= 60 ? 30 : 31);
    const date = new Date(base + days * 86_400_000);
    return days < 1 ? null : `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
  }
  const [pattern, ...parts] = PATTERNS[format]!;
  const match = value.match(pattern);
  if (!match) return null;
  const found: Record<string, number> = {};
  parts.forEach((part, index) => { found[part] = Number(match[index + 1]); });
  const year = found.y ?? (found.yy >= 69 ? 1900 + found.yy : 2000 + found.yy);
  return isoDate(year, found.m, found.d);
}

/** Centavos, ou null. Célula numérica do XLSX vem como texto do número, com ponto; célula de
 * texto segue a gramática do separador escolhido, como no leitor. */
export function parseCents(text: string, decimal: "," | ".", type: CellType = "text", currency?: Currency): number | null {
  if (type === "number") return toCents(text.trim());
  let value = text.trim().replace(/ /g, " ");
  const prefix = /^(R\$|BRL|US\$|USD)\s*/.exec(value);
  if (prefix) {
    const marked = prefix[1] === "R$" || prefix[1] === "BRL" ? "BRL" : "USD";
    if (currency && marked !== currency) return null;
    value = value.slice(prefix[0].length);
  }
  const thousands = decimal === "," ? "." : ",";
  const grouped = `(?:[0-9]+|[0-9]{1,3}(?:\\${thousands}[0-9]{3})+)`;
  if (!new RegExp(`^[+-]?${grouped}(?:\\${decimal}[0-9]+)?$`).test(value)) return null;
  value = value.split(thousands).join("").replace(decimal, ".");
  return toCents(value);
}

function toCents(value: string): number | null {
  const match = value.match(/^([+-]?)(\d+)(?:\.(\d+))?$/);
  if (!match) return null;
  const fraction = (match[3] ?? "").replace(/0+$/, "");
  if (fraction.length > 2) return null;
  const cents = Number(match[2]) * 100 + Number(fraction.padEnd(2, "0"));
  return match[1] === "-" ? -cents : cents;
}

/** O perfil passa a ler o arquivo como a amostra na tela: tipo, codificação, separador, aba e linha
 * do cabeçalho vêm da inspeção, e as colunas que não existem mais saem. */
export function fitToInspection(mapping: Mapping, inspection: Sample): Mapping {
  const has = (name: string | null) => (name && inspection.headers.includes(name) ? name : null);
  const columns = mapping.columns;
  return {
    ...mapping,
    file: { ...baseMapping(inspection).file },
    columns: {
      date: has(columns.date) ?? "", description: columns.description.map((name) => has(name) ?? "").filter((name, index) => name || index === 0),
      amount: has(columns.amount), debit: has(columns.debit), credit: has(columns.credit), installment: has(columns.installment),
      category: has(columns.category), original_amount: has(columns.original_amount), original_currency: has(columns.original_currency),
    },
  };
}

export function baseMapping(sample: Sample): Mapping {
  return {
    version: 1,
    file: { kind: sample.kind as Mapping["file"]["kind"], encoding: sample.encoding as Mapping["file"]["encoding"], delimiter: sample.delimiter as Mapping["file"]["delimiter"], sheet: sample.sheet, header_row: sample.header_row },
    columns: { date: "", description: [""], amount: null, debit: null, credit: null, installment: null, category: null, original_amount: null, original_currency: null },
    date_format: "dd/mm/aaaa", decimal: ",", sign: "natural", ignore_rows_containing: [],
  };
}

function convertRow(values: string[], types: CellType[], headers: string[], mapping: Mapping, date1904: boolean, currency?: Currency): Converted | "ignorar" | "vazia" {
  if (!values.some((value) => value.trim())) return "vazia";
  const cell = (name: string | null) => (name ? values[headers.indexOf(name)] ?? "" : "").trim();
  const type = (name: string | null): CellType => (name ? types[headers.indexOf(name)] ?? "text" : "text");
  const description = mapping.columns.description.filter(Boolean).map(cell).join(" ").trim();
  if (mapping.ignore_rows_containing.some((text) => text && description.toLowerCase().includes(text.toLowerCase()))) return "ignorar";
  const date = parseDate(cell(mapping.columns.date), mapping.date_format, type(mapping.columns.date), date1904);
  if (!date) return { ok: false, reason: "data", description };
  let cents: number | null;
  if (mapping.sign === "debit_credit") {
    const debitText = cell(mapping.columns.debit), creditText = cell(mapping.columns.credit);
    const debit = debitText ? parseCents(debitText, mapping.decimal, type(mapping.columns.debit), currency) : 0;
    const credit = creditText ? parseCents(creditText, mapping.decimal, type(mapping.columns.credit), currency) : 0;
    cents = debit === null || credit === null || debit < 0 || credit < 0 || (!debitText && !creditText) ? null : credit - debit;
  } else {
    const amount = parseCents(cell(mapping.columns.amount), mapping.decimal, type(mapping.columns.amount), currency);
    cents = amount === null ? null : mapping.sign === "invertido" ? -amount : amount;
  }
  if (cents === null) return { ok: false, reason: "valor", description };
  return { ok: true, date, description, cents: cents === 0 ? 0 : cents };
}

/** As primeiras linhas úteis da amostra convertidas pelo mapeamento atual. */
export function convertSample(sample: Sample, mapping: Mapping, count = 5, currency?: Currency): Converted[] {
  const result: Converted[] = [];
  for (const [index, values] of sample.sample_rows.entries()) {
    const row = convertRow(values, sample.sample_types[index] ?? [], sample.headers, mapping, sample.date1904, currency);
    if (row === "vazia" || row === "ignorar") continue;
    result.push(row);
    if (result.length === count) break;
  }
  return result;
}

const fullDate = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;

/** "Esta linha vira saída de R$ 38,00", da primeira linha que o mapeamento consegue ler. */
export function signExample(rows: Converted[], currency?: Currency): string | null {
  const row = rows.find((item) => item.ok && item.cents !== 0);
  if (!row || !row.ok) return null;
  return `Esta linha vira ${row.cents < 0 ? "saída" : "entrada"} de ${money(Math.abs(row.cents), currency)}: ${row.description}, ${fullDate(row.date)}.`;
}

export type Problems = Partial<Record<"date" | "description" | "amount" | "debit" | "credit" | "original_currency" | "original_amount" | "ignore", string>>;

type CurrencyColumn = Pick<Inspection["columns"][number], "name" | "currencies">;

export function amountCurrencyProblems(mapping: Mapping, currency: Currency, columns: readonly CurrencyColumn[]): Problems {
  const problems: Problems = {};
  const keys = mapping.sign === "debit_credit" ? ["debit", "credit"] as const : ["amount"] as const;
  for (const key of keys) {
    const name = mapping.columns[key];
    if (columns.some((column) => column.name === name && (column.currencies ?? []).some((marked) => marked !== currency))) {
      problems[key] = "A coluna indica outra moeda. Escolha uma coluna com os valores da conta em " + currency + ".";
    }
  }
  return problems;
}

export function mappingProblems(mapping: Mapping): Problems {
  const problems: Problems = {};
  const columns = mapping.columns;
  if (!columns.date) problems.date = "Escolha a coluna da data.";
  if (!columns.description[0]) problems.description = "Escolha a coluna da descrição.";
  if (mapping.sign === "debit_credit") {
    if (!columns.debit) problems.debit = "Escolha a coluna do débito.";
    if (!columns.credit) problems.credit = "Escolha a coluna do crédito.";
  } else if (!columns.amount) problems.amount = "Escolha a coluna do valor.";
  if (columns.original_amount && !columns.original_currency) problems.original_currency = "Escolha também a coluna da moeda original.";
  if (!columns.original_amount && columns.original_currency) problems.original_amount = "Escolha também a coluna do valor original.";
  if (mapping.ignore_rows_containing.length > 10) problems.ignore = "Use no máximo 10 textos.";
  else if (mapping.ignore_rows_containing.some((text) => text.length < 2 || text.length > 40)) problems.ignore = "Cada texto precisa ter de 2 a 40 letras.";
  return problems;
}

/** O mapeamento como o contrato pede: só as colunas do sinal escolhido e descrições preenchidas. */
export function cleanMapping(mapping: Mapping): Mapping {
  const debitCredit = mapping.sign === "debit_credit";
  return {
    ...mapping,
    columns: {
      ...mapping.columns,
      description: mapping.columns.description.filter(Boolean),
      amount: debitCredit ? null : mapping.columns.amount,
      debit: debitCredit ? mapping.columns.debit : null,
      credit: debitCredit ? mapping.columns.credit : null,
    },
  };
}

export type Choice = { kind: "categoria"; id: number } | { kind: "nova"; name: string; type: "despesa" | "receita" } | { kind: "nenhuma" } | { kind: "nome" };
export type NewCategory = { name: string; type: "despesa" | "receita"; keys: string[] };

export const fold = (text: string) => text.normalize("NFKD").replace(/\p{M}/gu, "").trim().toLowerCase();

/** Categorias novas da correspondência: cada nome uma vez (sem caixa e acento), e o motivo, por
 * linha, quando o nome falta, já existe ou aparece com tipos diferentes. */
export function newCategories(choices: Record<string, Choice>, existing: { name: string }[]): { create: NewCategory[]; problems: Record<string, string> } {
  const create = new Map<string, NewCategory>();
  const problems: Record<string, string> = {};
  for (const [key, choice] of Object.entries(choices)) {
    if (choice.kind !== "nova") continue;
    const name = choice.name.trim();
    const same = existing.find((item) => fold(item.name) === fold(name));
    const planned = create.get(fold(name));
    if (!name) problems[key] = "Dê um nome à categoria nova.";
    else if (same) problems[key] = `Já existe “${same.name}”. Escolha ela na lista.`;
    else if (planned && planned.type !== choice.type) problems[key] = `Use o mesmo tipo nas linhas que criam “${planned.name}”.`;
    else if (planned) planned.keys.push(key);
    else create.set(fold(name), { name, type: choice.type, keys: [key] });
  }
  return { create: [...create.values()], problems };
}

/** Último dia do mês anterior ao primeiro mês que a conta já tem; null se nenhum mês está ocupado. */
export function suggestedCutoff(overlap: { month: string; active_count: number }[]): string | null {
  const first = [...overlap].sort((a, b) => a.month.localeCompare(b.month)).find((item) => item.active_count > 0);
  if (!first) return null;
  const [year, month] = first.month.split("-").map(Number);
  const last = new Date(Date.UTC(year, month - 1, 0));
  return `${last.getUTCFullYear()}-${pad(last.getUTCMonth() + 1)}-${pad(last.getUTCDate())}`;
}

export { fullDate, shortDate };
