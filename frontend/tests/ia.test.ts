// Sugestão por IA (ADR-13, I-2b): amostra que vai para a prévia, quando a confirmação cai, erros e
// a sugestão voltando ao formulário só para revisão. Dados sintéticos; nenhuma chamada de rede.
import { describe, expect, it } from "vitest";
import type { AIRequest } from "../src/api/ai";
import { modelProblem, pageLabel, resultLabel, settingsError, tokens, when } from "../src/views/Ajustes/Ia/model";
import { aiErrorMessage, applySuggestion, consentKey, MAX_COLUMNS, needsNewPreview, sampleFor, usd } from "../src/views/Mes/Importacao/Mapeamento/ia";
import type { Sample } from "../src/views/Mes/Importacao/Mapeamento/model";

const xlsx: Sample = {
  kind: "xlsx", encoding: null, delimiter: null, sheet: "Extrato", sheets: ["Extrato"], header_row: 3,
  headers: ["Data", "Histórico", "Valor"],
  sample_rows: [["2026-10-20", "Loja sintética", "-109.15"], ["2026-10-21", "Padaria sintética"]],
  sample_types: [["date", "text", "number"], ["date", "text", "empty"]],
  date1904: false,
};
const csv: Sample = { ...xlsx, kind: "csv", encoding: "cp1252", delimiter: ";", sheet: null, sheets: [], sample_types: [["text", "text", "text"], ["text", "text", "empty"]] };

const suggestion = {
  version: 1,
  file: { kind: "xlsx", encoding: null, delimiter: null, sheet: null, header_row: 0 },
  columns: { date: "Data", description: ["Histórico"], amount: "Valor", debit: null, credit: null, installment: null, category: null, original_amount: null, original_currency: null },
  date_format: "data_excel", decimal: ".", sign: "natural", ignore_rows_containing: ["SALDO DO DIA"],
};

describe("amostra para a prévia", () => {
  it("leva cabeçalho, linhas do tamanho do cabeçalho, linha do cabeçalho e colunas de data nativa", () => {
    const result = sampleFor(xlsx);
    expect(result).toEqual({ ok: true, sample: {
      file_kind: "xlsx", headers: ["Data", "Histórico", "Valor"], rows: [["2026-10-20", "Loja sintética", "-109.15"], ["2026-10-21", "Padaria sintética", ""]],
      delimiter: null, encoding: null, header_row: 3, native_date_columns: [0],
    } });
  });
  it("data nativa do XLSX vai só com o dia; texto com cara de data e outras células não mudam", () => {
    const real = { ...xlsx, sample_rows: [["2026-11-02T00:00:00", "2026-11-02T10:00:00 nota", "-109.15"], ["2026-11-03 00:00:00", "Padaria", "1"]],
      sample_types: [["date", "text", "number"], ["date", "text", "number"]] as Sample["sample_types"] };
    const result = sampleFor(real);
    expect(result.ok && result.sample.rows).toEqual([["2026-11-02", "2026-11-02T10:00:00 nota", "-109.15"], ["2026-11-03", "Padaria", "1"]]);
    expect(result.ok && result.sample.native_date_columns).toEqual([0]);
  });
  it("CSV não tem data nativa e mantém separador e codificação aceitos", () => {
    const result = sampleFor(csv);
    expect(result.ok && result.sample).toMatchObject({ file_kind: "csv", delimiter: ";", encoding: "cp1252", native_date_columns: [] });
    const odd = sampleFor({ ...csv, delimiter: ":", encoding: "latin-9" });
    expect(odd.ok && odd.sample).toMatchObject({ delimiter: null, encoding: null });
  });
  it("corta em 30 linhas e células em 2000 caracteres", () => {
    const many = { ...csv, sample_rows: Array.from({ length: 40 }, () => ["01/10/2026", "x".repeat(2500), "1,00"]), sample_types: [] };
    const result = sampleFor(many);
    expect(result.ok && result.sample.rows).toHaveLength(30);
    expect(result.ok && result.sample.rows[0][1]).toHaveLength(2000);
  });
  it("recusa mais de 64 colunas e arquivo sem cabeçalho, com o motivo", () => {
    expect(sampleFor({ ...csv, headers: Array.from({ length: MAX_COLUMNS + 1 }, (_, index) => `C${index}`) })).toEqual({ ok: false, reason: "A planilha tem 65 colunas; a IA aceita até 64." });
    expect(sampleFor({ ...csv, headers: [] }).ok).toBe(false);
  });
});

describe("confirmação", () => {
  const sample = (sampleFor(csv) as { ok: true; sample: Parameters<typeof consentKey>[0] }).sample;
  it("cai quando muda a amostra, o modelo ou a revisão dos ajustes", () => {
    const base = consentKey(sample, "gpt-6-luna", 3);
    expect(consentKey(sample, "gpt-6-luna", 3)).toBe(base);
    expect(consentKey(sample, "gpt-6-luna", 4)).not.toBe(base);
    expect(consentKey(sample, "outro-modelo", 3)).not.toBe(base);
    expect(consentKey({ ...sample, header_row: 0 }, "gpt-6-luna", 3)).not.toBe(base);
    expect(consentKey({ ...sample, rows: [...sample.rows, ["01/11/2026", "Nova", "1,00"]] }, "gpt-6-luna", 3)).not.toBe(base);
  });
  it("todo erro de envio, menos o do celular, exige nova prévia", () => {
    for (const code of ["previa_mudou", "ia_indisponivel", "ia_recusou", "ia_resposta_invalida", "ia_desligada", "network"]) expect(needsNewPreview(code)).toBe(true);
    expect(needsNewPreview("not_on_mobile")).toBe(false);
  });
  it("falha de rede no envio avisa que o pedido pode ter saído", () => {
    expect(aiErrorMessage("network", "", "send")).toContain("O pedido pode ter saído");
    expect(aiErrorMessage("network", "", "preview")).toContain("Nada foi enviado");
    expect(aiErrorMessage("previa_mudou", "x", "send")).toContain("Abra a prévia de novo");
    expect(aiErrorMessage("codigo_novo", "Mensagem do servidor.", "send")).toBe("Mensagem do servidor.");
  });
});

describe("sugestão volta ao formulário", () => {
  it("prende a sugestão à amostra da tela e não troca a linha do cabeçalho", () => {
    const result = applySuggestion(suggestion, xlsx);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.missing).toEqual([]);
    expect(result.mapping.file).toEqual({ kind: "xlsx", encoding: null, delimiter: null, sheet: "Extrato", header_row: 3 });
    expect(result.mapping.columns).toMatchObject({ date: "Data", description: ["Histórico"], amount: "Valor" });
    expect(result.mapping.ignore_rows_containing).toEqual(["SALDO DO DIA"]);
  });
  it("aponta colunas sugeridas que não existem e tira do formulário", () => {
    const result = applySuggestion({ ...suggestion, columns: { ...suggestion.columns, amount: "Montante", category: "Categoria" } }, xlsx);
    expect(result.ok && result.missing).toEqual(["Montante", "Categoria"]);
    expect(result.ok && result.mapping.columns.amount).toBeNull();
  });
  it("aceita todo formato de data do contrato, inclusive data nativa e série do Excel", () => {
    for (const format of ["dd/mm/aaaa", "dd/mm/aa", "aaaa-mm-dd", "mm/dd/aaaa", "dd-mm-aaaa", "dd.mm.aaaa", "serial_excel", "data_excel"]) {
      expect(applySuggestion({ ...suggestion, date_format: format }, xlsx).ok, format).toBe(true);
    }
  });
  it("recusa formato de data fora do contrato e resposta vazia sem quebrar", () => {
    expect(applySuggestion({ ...suggestion, date_format: "invalido" }, xlsx).ok).toBe(false);
    expect(applySuggestion({ ...suggestion, date_format: null }, xlsx).ok).toBe(false);
    for (const raw of [null, undefined, "texto", [], 1]) expect(applySuggestion(raw, xlsx).ok).toBe(false);
    expect(applySuggestion({ ...suggestion, columns: null }, xlsx).ok).toBe(false);
  });
  it("descarta resposta fora da forma do contrato", () => {
    expect(applySuggestion({ ...suggestion, version: 2 }, xlsx).ok).toBe(false);
    expect(applySuggestion({ ...suggestion, sign: "talvez" }, xlsx).ok).toBe(false);
    expect(applySuggestion({ ...suggestion, columns: { ...suggestion.columns, description: "Histórico" } }, xlsx).ok).toBe(false);
    expect(applySuggestion({ version: 1 }, xlsx).ok).toBe(false);
  });
});

describe("Ajustes › IA", () => {
  it("custo em dólar com vírgula e indisponível sem preço", () => {
    expect(usd("0.002100")).toBe("US$ 0,0021");
    expect(usd("1.000000")).toBe("US$ 1,00");
    expect(usd(null)).toBe("indisponível para este modelo");
  });
  it("modelo segue o padrão do servidor", () => {
    expect(modelProblem("gpt-6-luna")).toBeUndefined();
    expect(modelProblem("")).toContain("Escreva");
    expect(modelProblem("GPT 6")).toContain("minúsculas");
  });
  it("mensagens por código não repetem dados enviados", () => {
    expect(settingsError("revision_conflict", "")).toContain("outra aba");
    expect(settingsError("desconhecido", "Texto do servidor.")).toBe("Texto do servidor.");
  });
  it("registro mostra resultado, tokens e página", () => {
    const item: AIRequest = { id: 1, created_at: "2026-11-08T10:00:00+00:00", destino: "OpenAI, EUA", modelo: "gpt-6-luna", finalidade: "mapeamento_planilha", linhas: 4,
      payload_sha256: "a".repeat(64), tokens_entrada: null, tokens_saida: null, custo_usd: null, resultado: "erro", codigo_erro: "ia_indisponivel" };
    expect(resultLabel(item)).toBe("Sem resposta (ia_indisponivel)");
    expect(resultLabel({ ...item, resultado: "ok", codigo_erro: null })).toBe("Sugestão recebida");
    expect(tokens(item)).toBe("—");
    expect(tokens({ ...item, tokens_entrada: 900, tokens_saida: 120 })).toBe("900 entrada, 120 saída");
    expect(pageLabel(10, 3, 13)).toBe("11–13 de 13 pedidos");
    expect(pageLabel(0, 0, 0)).toBe("Nenhum pedido registrado.");
  });
  it("horário do registro é o de São Paulo, perto da meia-noite também", () => {
    expect(when("2026-11-08T00:30:00+00:00")).toBe("07/11/2026 21:30");
    expect(when("2026-11-08T03:00:00+00:00")).toBe("08/11/2026 00:00");
    expect(when("sem data")).toBe("sem data");
  });
});
