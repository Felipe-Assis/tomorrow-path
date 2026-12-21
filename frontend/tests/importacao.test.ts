import { describe, expect, it } from "vitest";
import {
  amountCurrencyProblems, baseMapping, convertSample, fitToInspection, importKind, mappingProblems, newCategories, parseCents, parseDate, profileNameFrom, signExample, suggestedCutoff,
  type Inspection, type Mapping, type Sample,
} from "../src/views/Mes/Importacao/Mapeamento/model";

// O money() de Dinheiro põe espaço sem quebra depois de R$ (voz §4).
const nb = (text: string) => text.replaceAll("R$ ", "R$ ");

const csv: Sample = {
  kind: "csv", encoding: "utf-8", delimiter: ";", sheet: null, sheets: [], header_row: 4,
  headers: ["Data", "Descrição", "Valor", "Parcela"],
  sample_rows: [
    ["20/10/2026", "Loja sintética", "-109,15", ""],
    ["", "", "", ""],
    ["21/10/2026", "SALDO DO DIA", "1.000,00", ""],
    ["22/10/2026", "Padaria sintética", "45,99", "2/3"],
    ["23/10/2026", "Feira sintética", "38", ""],
    ["24/10/2026", "Mercado sintético", "1.600,00", ""],
    ["25/10/2026", "Posto sintético", "-12,5", ""],
    ["26/10/2026", "Sexta linha", "-1,00", ""],
  ],
  sample_types: [],
  date1904: false,
};
csv.sample_types = csv.sample_rows.map((row) => row.map((value) => (value ? "text" : "empty")));

const mapping = (changes: Partial<Mapping> = {}, columns: Partial<Mapping["columns"]> = {}): Mapping => ({
  ...baseMapping(csv),
  ...changes,
  columns: { ...baseMapping(csv).columns, date: "Data", description: ["Descrição"], amount: "Valor", ...columns },
});

describe("arquivo da importação", () => {
  it("separa OFX e PDF de planilha pela extensão", () => {
    expect(importKind("extrato.OFX")).toBe("ofx");
    expect(importKind("extrato.csv")).toBe("tabular");
    expect(importKind("fatura.xlsx")).toBe("tabular");
    expect(importKind("antigo.xls")).toBe("tabular");
    expect(importKind("fatura.pdf")).toBe("pdf");
    expect(importKind("fatura.PDF")).toBe("pdf");
    expect(importKind("sem-extensao")).toBeNull();
  });

  it("sugere o nome do perfil pelo nome do arquivo sem a data", () => {
    expect(profileNameFrom("extrato-2026-10.csv")).toBe("extrato");
    expect(profileNameFrom("Fatura Cartão 10-2026.xlsx")).toBe("Fatura Cartão");
    expect(profileNameFrom("conta_corrente_20261031.csv")).toBe("conta_corrente");
    expect(profileNameFrom("extrato 01.10.2026 a 31.10.2026.csv")).toBe("extrato");
    expect(profileNameFrom("2026-10.csv")).toBe("Planilha");
  });
});

describe("leitura da amostra", () => {
  it("lê as datas em cada formato do contrato", () => {
    expect(parseDate("03/10/2026", "dd/mm/aaaa")).toBe("2026-10-03");
    expect(parseDate("3/1/2026", "dd/mm/aaaa")).toBe("2026-01-03");
    expect(parseDate("03/10/26", "dd/mm/aa")).toBe("2026-10-03");
    expect(parseDate("03/10/69", "dd/mm/aa")).toBe("1969-10-03");
    expect(parseDate("2026-10-03", "aaaa-mm-dd")).toBe("2026-10-03");
    expect(parseDate("10/03/2026", "mm/dd/aaaa")).toBe("2026-10-03");
    expect(parseDate("03-10-2026", "dd-mm-aaaa")).toBe("2026-10-03");
    expect(parseDate("03.10.2026", "dd.mm.aaaa")).toBe("2026-10-03");
    expect(parseDate("46298", "serial_excel", "number")).toBe("2026-10-03");
    expect(parseDate("2026-10-03T00:00:00", "data_excel", "date")).toBe("2026-10-03");
    expect(parseDate("2026-10-03", "data_excel", "date")).toBe("2026-10-03");
    expect(parseDate("31/02/2026", "dd/mm/aaaa")).toBeNull();
    expect(parseDate("03/10/2026", "aaaa-mm-dd")).toBeNull();
    expect(parseDate("", "dd/mm/aaaa")).toBeNull();
  });

  it("lê o valor como o leitor local: centavos inteiros, sem adivinhar", () => {
    expect(parseCents("-109,15", ",")).toBe(-10915);
    expect(parseCents("1.600,00", ",")).toBe(160000);
    expect(parseCents("R$ 38", ",")).toBe(3800);
    expect(parseCents("1,600.50", ".")).toBe(160050);
    expect(parseCents("12,5", ",")).toBe(1250);
    expect(parseCents("1.60,00", ",")).toBeNull();
    expect(parseCents("38,005", ",")).toBeNull();
    expect(parseCents("abc", ",")).toBeNull();
    // Célula numérica do XLSX chega como o número em texto, com ponto, qualquer que seja o separador.
    expect(parseCents("-38.0", ",", "number")).toBe(-3800);
    expect(parseCents("109.15", ",", "number")).toBe(10915);
    expect(parseCents("1600", ",", "number")).toBe(160000);
  });

  it("interpreta os prefixos monetários explícitos da amostra na moeda da conta", () => {
    for (const [marker, currency, other] of [["R$", "BRL", "USD"], ["BRL", "BRL", "USD"], ["US$", "USD", "BRL"], ["USD", "USD", "BRL"]] as const) {
      expect(parseCents(`${marker} -10,00`, ",", "text", currency), marker).toBe(-1000);
      expect(parseCents(`${marker} -10,00`, ",", "text", other), marker).toBeNull();
    }
    expect(parseCents("EUR 10,00", ",", "text", "USD")).toBeNull();
    expect(parseCents("GBP 10,00", ",", "text", "BRL")).toBeNull();
    expect(parseCents("10.00", ",", "number", "USD")).toBe(1000);
  });

  // Os mesmos valores de tests/test_import_inspect_options.py::test_reader_values_that_the_screen_repeats.
  it("célula de texto do XLSX lê como texto, não como número", () => {
    expect(parseCents("109.15", ",", "text")).toBeNull();
    expect(parseCents("109.15", ".", "text")).toBe(10915);
    expect(parseDate("2026-10-03", "data_excel", "text")).toBeNull();
    expect(parseDate("2026-10-03T00:00:00", "data_excel", "text")).toBeNull();
  });

  it("número de série segue o calendário do arquivo", () => {
    expect(parseDate("44836", "serial_excel", "number")).toBe("2022-10-02");
    expect(parseDate("44836", "serial_excel", "number", true)).toBe("2026-10-03");
    expect(parseDate("60", "serial_excel", "number")).toBe("1900-02-28");
    expect(parseDate("61", "serial_excel", "number")).toBe("1900-03-01");
    expect(parseDate("2026-10-03T00:00:00", "serial_excel", "date")).toBeNull();
  });

  it("converte a amostra do XLSX pelo tipo de cada célula", () => {
    const xlsx: Sample = {
      kind: "xlsx", encoding: null, delimiter: null, sheet: "Plan1", sheets: ["Plan1"], header_row: 0,
      headers: ["Data", "Serial", "Descrição", "Obs", "Valor"],
      sample_rows: [["2026-10-01T00:00:00", "44836", "Loja sintética", "nota", "109.15"], ["2026-10-02T00:00:00", "44837", "Padaria sintética", "", "109.15"]],
      sample_types: [["date", "number", "text", "text", "text"], ["date", "number", "text", "empty", "number"]],
      date1904: true,
    };
    const typed = { ...baseMapping(xlsx), date_format: "data_excel" as const, columns: { ...baseMapping(xlsx).columns, date: "Data", description: ["Descrição"], amount: "Valor" } };
    expect(convertSample(xlsx, typed)).toEqual([
      { ok: false, reason: "valor", description: "Loja sintética" },
      { ok: true, date: "2026-10-02", description: "Padaria sintética", cents: 10915 },
    ]);
    const serial = { ...typed, date_format: "serial_excel" as const, decimal: "." as const, columns: { ...typed.columns, date: "Serial" } };
    expect(convertSample(xlsx, serial)[0]).toEqual({ ok: true, date: "2026-10-03", description: "Loja sintética", cents: 10915 });
  });

  it("converte as cinco primeiras linhas úteis, pulando as vazias e as ignoradas", () => {
    const rows = convertSample(csv, mapping({ ignore_rows_containing: ["saldo do dia"] }));
    expect(rows).toHaveLength(5);
    expect(rows[0]).toEqual({ ok: true, date: "2026-10-20", description: "Loja sintética", cents: -10915 });
    expect(rows.map((row) => row.ok && row.description)).toEqual(["Loja sintética", "Padaria sintética", "Feira sintética", "Mercado sintético", "Posto sintético"]);
  });

  it("sinal invertido transforma o positivo em saída", () => {
    const rows = convertSample(csv, mapping({ sign: "invertido" }));
    expect(rows[0]).toMatchObject({ ok: true, cents: 10915 });
    expect(rows[1]).toMatchObject({ ok: true, cents: -100000 });
  });

  it("débito e crédito sem sinal viram saída e entrada", () => {
    const sample: Sample = { ...csv, headers: ["Data", "Histórico", "Débito", "Crédito"], sample_rows: [
      ["01/10/2026", "Compra sintética", "38,00", ""], ["02/10/2026", "Pix sintético", "", "100,00"], ["03/10/2026", "Sem valor", "", ""], ["04/10/2026", "Negativo", "-1,00", ""],
    ] };
    const rows = convertSample(sample, { ...baseMapping(sample), sign: "debit_credit", columns: { ...baseMapping(sample).columns, date: "Data", description: ["Histórico"], amount: null, debit: "Débito", credit: "Crédito" } });
    expect(rows.map((row) => (row.ok ? row.cents : row.reason))).toEqual([-3800, 10000, "valor", "valor"]);
  });

  it("descrição junta até três colunas e linha com data ruim diz o motivo", () => {
    const rows = convertSample(csv, mapping({ date_format: "aaaa-mm-dd" }, { description: ["Descrição", "Parcela"] }));
    expect(rows[0]).toEqual({ ok: false, reason: "data", description: "Loja sintética" });
    const good = convertSample(csv, mapping({}, { description: ["Descrição", "Parcela"] }));
    expect(good[2]).toMatchObject({ ok: true, description: "Padaria sintética 2/3" });
  });

  it("o exemplo do sinal diz se a primeira linha vira saída ou entrada", () => {
    expect(signExample(convertSample(csv, mapping()))).toBe(nb("Esta linha vira saída de R$ 109,15: Loja sintética, 20/10/2026."));
    expect(signExample(convertSample(csv, mapping({ sign: "invertido" })))).toBe(nb("Esta linha vira entrada de R$ 109,15: Loja sintética, 20/10/2026."));
    expect(signExample([{ ok: false, reason: "data", description: "x" }])).toBeNull();
  });
});

describe("mapeamento", () => {
  it("usa a moeda registrada pela inspeção mesmo com cabeçalho neutro", () => {
    // Uma célula numérica do XLSX pode chegar como 10 na amostra, sem o R$ do formato.
    const amount = { name: "Valor", kind: "amount", decimal: ".", currencies: ["BRL"] };
    expect(amountCurrencyProblems(mapping(), "USD", [amount])).toHaveProperty("amount");
    expect(amountCurrencyProblems(mapping(), "BRL", [amount])).toEqual({});
    expect(amountCurrencyProblems(mapping(), "USD", [{ ...amount, currencies: ["BRL", "USD"] }])).toHaveProperty("amount");
    expect(amountCurrencyProblems(mapping(), "USD", [{ ...amount, currencies: [] }])).toEqual({});
    const oldColumn = { name: "Valor (BRL)", kind: "amount", decimal: "." };
    expect(amountCurrencyProblems(mapping({}, { amount: oldColumn.name }), "USD", [oldColumn])).toEqual({});
  });

  it("confere débito e crédito sem limitar a moeda documental do original", () => {
    const separated = mapping({ sign: "debit_credit" }, {
      amount: "Valor", debit: "Débito", credit: "Crédito", description: ["Descrição"],
      original_amount: "Original", original_currency: "Moeda",
    });
    const columns = [
      { name: "Valor", currencies: ["unsupported"] }, { name: "Débito", currencies: ["BRL"] },
      { name: "Crédito", currencies: ["USD"] }, { name: "Original", currencies: ["EUR"] }, { name: "Moeda", currencies: ["GBP"] },
    ];
    expect(Object.keys(amountCurrencyProblems(separated, "USD", columns))).toEqual(["debit"]);
    expect(Object.keys(amountCurrencyProblems(separated, "BRL", columns))).toEqual(["credit"]);
    expect(amountCurrencyProblems(separated, "BRL", columns.filter((column) => column.name !== "Crédito"))).toEqual({});
  });

  it("parte do arquivo inspecionado, sem colunas escolhidas", () => {
    expect(baseMapping(csv)).toEqual({
      version: 1, file: { kind: "csv", encoding: "utf-8", delimiter: ";", sheet: null, header_row: 4 },
      columns: { date: "", description: [""], amount: null, debit: null, credit: null, installment: null, category: null, original_amount: null, original_currency: null },
      date_format: "dd/mm/aaaa", decimal: ",", sign: "natural", ignore_rows_containing: [],
    });
  });

  it("aponta o que falta antes de salvar", () => {
    expect(mappingProblems(baseMapping(csv))).toEqual({ date: "Escolha a coluna da data.", description: "Escolha a coluna da descrição.", amount: "Escolha a coluna do valor." });
    expect(mappingProblems(mapping())).toEqual({});
    expect(mappingProblems(mapping({ sign: "debit_credit" }, { amount: null, debit: "Valor" }))).toEqual({ credit: "Escolha a coluna do crédito." });
    expect(mappingProblems(mapping({}, { original_amount: "Valor" }))).toEqual({ original_currency: "Escolha também a coluna da moeda original." });
    expect(mappingProblems(mapping({ ignore_rows_containing: ["x"] }))).toEqual({ ignore: "Cada texto precisa ter de 2 a 40 letras." });
    expect(mappingProblems(mapping({ ignore_rows_containing: Array.from({ length: 11 }, (_, i) => `texto ${i}`) }))).toEqual({ ignore: "Use no máximo 10 textos." });
  });
});

describe("editar um perfil com outro arquivo", () => {
  const inspection = (changes: Partial<Inspection>): Inspection => ({
    ...csv, columns: [], header_fingerprint: "f", ...changes,
  } as Inspection);
  const saved = mapping({ file: { kind: "csv", encoding: "cp1252", delimiter: ";", sheet: null, header_row: 4 } }, { category: "Categoria" });

  it("o perfil passa a ler como a amostra que está na tela", () => {
    const fitted = fitToInspection(saved, inspection({ encoding: "utf-8", delimiter: ",", header_row: 0 }));
    expect(fitted.file).toEqual({ kind: "csv", encoding: "utf-8", delimiter: ",", sheet: null, header_row: 0 });
    expect(fitted.columns).toMatchObject({ date: "Data", description: ["Descrição"], amount: "Valor", category: null });
  });

  it("CSV que virou XLSX leva o tipo e a aba do arquivo novo", () => {
    const fitted = fitToInspection(saved, inspection({ kind: "xlsx", encoding: null, delimiter: null, sheet: "Plan1", sheets: ["Plan1"], header_row: 2 }));
    expect(fitted.file).toEqual({ kind: "xlsx", encoding: null, delimiter: null, sheet: "Plan1", header_row: 2 });
  });
});

describe("categorias novas do histórico", () => {
  const existing = [{ name: "Mercado" }, { name: "Saúde" }];

  it("cria cada nome uma vez, sem diferença de maiúsculas e acentos", () => {
    const plan = newCategories({
      padaria: { kind: "nova", name: "Padaria", type: "despesa" },
      "padaria e cafe": { kind: "nova", name: " padária ", type: "despesa" },
      salario: { kind: "nova", name: "Salário", type: "receita" },
      lazer: { kind: "categoria", id: 4 },
    }, existing);
    expect(plan.problems).toEqual({});
    expect(plan.create).toEqual([
      { name: "Padaria", type: "despesa", keys: ["padaria", "padaria e cafe"] },
      { name: "Salário", type: "receita", keys: ["salario"] },
    ]);
  });

  it("recusa nome vazio, nome de categoria que já existe e tipos diferentes para o mesmo nome", () => {
    const plan = newCategories({
      vazio: { kind: "nova", name: "  ", type: "despesa" },
      mercado: { kind: "nova", name: "mercado", type: "despesa" },
      saude: { kind: "nova", name: "Saude", type: "despesa" },
      pix: { kind: "nova", name: "Pix", type: "despesa" },
      "pix recebido": { kind: "nova", name: "PIX", type: "receita" },
    }, existing);
    expect(plan.problems).toEqual({
      vazio: "Dê um nome à categoria nova.",
      mercado: "Já existe “Mercado”. Escolha ela na lista.",
      saude: "Já existe “Saúde”. Escolha ela na lista.",
      "pix recebido": "Use o mesmo tipo nas linhas que criam “Pix”.",
    });
  });
});

describe("carga histórica", () => {
  it("corta no dia anterior ao primeiro mês que a conta já tem", () => {
    const overlap = [{ month: "2025-11", active_count: 0 }, { month: "2025-12", active_count: 0 }, { month: "2026-01", active_count: 12 }, { month: "2026-02", active_count: 3 }];
    expect(suggestedCutoff(overlap)).toBe("2025-12-31");
    expect(suggestedCutoff([{ month: "2026-03", active_count: 1 }])).toBe("2026-02-28");
    expect(suggestedCutoff([{ month: "2024-03", active_count: 1 }])).toBe("2024-02-29");
    expect(suggestedCutoff([{ month: "2026-03", active_count: 0 }])).toBeNull();
    expect(suggestedCutoff([])).toBeNull();
  });
});
