import { describe, expect, it } from "vitest";
import {
  bankImportHeadline, biggestPurchases, categorySlug, closingHeadline, closingSub, closingTitle, futureInstallments, invoiceDates,
  exceededShare, pendingCounts, previewFlow, ruleConfirmLabel, stepNote,
} from "../src/views/Mes/model";

// Outubro do apêndice (dados-do-dia.md, "Fatos"): entradas R$ 12.400,00, saídas R$ 9.870,35.
const october = { entradas_cents: 1200000, saidas_cents: 950000, fluxo_cents: 250000, entradas_pendentes_cents: 40000, saidas_pendentes_cents: 37035 };
const restaurantes = { month: "2026-10", category_id: 5, limit_cents: 60000, revision: 1, spent_cents: 81240, pending_cents: 0, remaining_cents: -21240, exceeded_cents: 21240 };
const mercado = { ...restaurantes, category_id: 3, limit_cents: 160000, spent_cents: 148022, remaining_cents: 11978, exceeded_cents: 0 };
// O money() de Dinheiro põe espaço sem quebra depois de R$ (voz §4).
const nb = (text: string) => text.replaceAll("R$ ", "R$ ");
const names = new Map([[5, "Restaurantes"], [3, "Mercado"], [6, "Casa e manutenção"]]);

describe("mês", () => {
  it("prévia soma o revisado e o que falta revisar", () => {
    expect(previewFlow(october)).toEqual({ entradas: 1240000, saidas: 987035, sobra: 252965 });
  });

  it("manchete do fechamento igual à tabela 6.4", () => {
    expect(closingHeadline(october, [restaurantes, mercado], names, "outubro")).toBe(nb("Sobram R$ 2.529,65 em outubro. Restaurantes passou do limite."));
    expect(closingHeadline(october, [mercado], names, "outubro")).toBe(nb("Sobram R$ 2.529,65 em outubro."));
    expect(closingHeadline(october, [restaurantes, { ...mercado, exceeded_cents: 100 }], names, "outubro"))
      .toBe(nb("Sobram R$ 2.529,65 em outubro. Restaurantes e Mercado passaram do limite."));
    const negative = { ...october, entradas_cents: 900000, entradas_pendentes_cents: 0 };
    expect(closingHeadline(negative, [], names, "outubro")).toBe(nb("Faltam R$ 870,35 em outubro."));
    expect(closingHeadline({ ...october, entradas_cents: 947035 }, [], names, "outubro")).toBe(nb("Sobram R$ 0,00 em outubro."));
  });

  it("subtítulo com entradas, saídas e o passo", () => {
    expect(closingSub(october, "importado", 4)).toBe(nb("Entradas R$ 12.400,00 · Saídas R$ 9.870,35 · Importado, 4 para revisar"));
    expect(closingSub(october, "importado", 0)).toBe(nb("Entradas R$ 12.400,00 · Saídas R$ 9.870,35 · Importado, nada para revisar"));
    expect(closingSub(october, "revisado", 0)).toBe(nb("Entradas R$ 12.400,00 · Saídas R$ 9.870,35 · Revisado"));
    expect(closingSub(october, "fechado", 0)).toBe(nb("Entradas R$ 12.400,00 · Saídas R$ 9.870,35 · Fechado"));
  });

  it("título do próximo passo diz o que falta, na ordem da voz", () => {
    const none = { transactions: 0, invoices: 0, imports: 0 };
    expect(closingTitle("importado", { ...none, transactions: 4 }, "outubro")).toBe("Faltam 4 lançamentos para revisar, depois fechar outubro");
    expect(closingTitle("importado", { ...none, transactions: 1, invoices: 1 }, "outubro")).toBe("Falta 1 lançamento para revisar, depois fechar outubro");
    expect(closingTitle("importado", { ...none, invoices: 2 }, "outubro")).toBe("Faltam 2 faturas para conciliar, depois fechar outubro");
    expect(closingTitle("importado", { ...none, imports: 1 }, "outubro")).toBe("Falta 1 importação para concluir, depois fechar outubro");
    expect(closingTitle("revisado", none, "outubro")).toBe("Tudo revisado, falta fechar outubro");
    expect(closingTitle("fechado", none, "outubro")).toBe("Outubro está fechado");
  });

  it("nota do passo Revisado sem trocar o nome do passo", () => {
    expect(stepNote(4)).toBe("faltam 4 para revisar");
    expect(stepNote(1)).toBe("falta 1 para revisar");
    expect(stepNote(0)).toBe("nada para revisar");
  });

  it("conta as pendências por tipo", () => {
    expect(pendingCounts([{ kind: "sem_categoria", transaction_id: 1 }, { kind: "sem_categoria", transaction_id: 2 }, { kind: "fatura_sem_conciliar", invoice_id: 3 }, { kind: "importacao_aberta", batch_id: 4 }]))
      .toEqual({ transactions: 2, invoices: 1, imports: 1 });
  });

  it("manchete da importação dos bancos, sem ponto e vírgula", () => {
    expect(bankImportHeadline(4, 1)).toBe("4 lançamentos lidos e 1 valor para conferir.");
    expect(bankImportHeadline(6, 2)).toBe("6 lançamentos lidos e 2 valores para conferir.");
    expect(bankImportHeadline(1, 0)).toBe("1 lançamento lido.");
    expect(bankImportHeadline(0, 0)).toBe("Nenhum lançamento lido.");
  });

  it("categoria para a cor do token, sem acento e sem 'e'", () => {
    expect(categorySlug("Casa e manutenção")).toBe("casa-manutencao");
    expect(categorySlug("Restaurantes")).toBe("restaurantes");
    expect(categorySlug("Saúde")).toBe("saude");
  });

  it("datas da fatura pelo dia de hoje", () => {
    const invoice = { closes_on: "2026-10-24", due_on: "2026-11-01" };
    expect(invoiceDates(invoice, "2026-10-24")).toBe("Fecha hoje · vence 01/11");
    expect(invoiceDates(invoice, "2026-10-20")).toBe("Fecha 24/10 · vence 01/11");
    expect(invoiceDates(invoice, "2026-10-28")).toBe("Fechou 24/10 · vence 01/11");
  });

  it("parcelas futuras somam só as previstas depois do mês", () => {
    const item = (expected_month: string, cents: number, state: "prevista" | "lancada" = "prevista") => ({ expected_month, expected_amount_cents: cents, state });
    expect(futureInstallments([item("2026-10", 15790, "lancada"), item("2026-11", 98000), item("2026-12", 98000), item("2027-03", 98000)], "2026-10"))
      .toEqual({ cents: 294000, last: "2027-03" });
    expect(futureInstallments([item("2026-10", 15790)], "2026-10")).toEqual({ cents: 0, last: null });
  });

  it("botão das regras diz o objeto, no singular e no plural", () => {
    expect(ruleConfirmLabel(1)).toBe("Confirmar 1 lançamento com categoria pela regra");
    expect(ruleConfirmLabel(3)).toBe("Confirmar 3 lançamentos com categoria pela regra");
  });

  it("trecho da barra que passou do limite, em porcentagem do segmento", () => {
    expect(exceededShare(81240, 21240)).toBeCloseTo(26.14, 2);
    expect(exceededShare(10000, 0)).toBe(0);
    expect(exceededShare(10000, 25000)).toBe(100);
  });

  it("maiores compras: só saída nova, parcela 1 conta e parcela 2 ou mais não", () => {
    const base = { account_id: 1, kind: "despesa", category_id: null, installment_id: null, reversal_of_id: null, iof_of_id: null, posted_on: "2026-10-05" };
    const tx = (id: number, cents: number, extra = {}) => ({ ...base, id, amount_cents: cents, description_original: `Compra ${id}`, ...extra }) as never;
    const installment = (id: number, number: number, purchase_id: number) => ({ id, number, purchase_id }) as never;
    const items = [
      tx(1, -5000), tx(2, -90000, { kind: "transferencia" }), tx(3, 20000, { kind: "receita" }),
      tx(4, -30000), tx(5, -30000, { kind: "estorno", reversal_of_id: 4 }), tx(6, -80000, { installment_id: 61 }),
      tx(7, -70000, { installment_id: 62 }), tx(8, -1200, { iof_of_id: 1 }), tx(9, -4000), tx(10, -3000), tx(11, -2000), tx(12, -100000, { installment_id: 99 }),
    ];
    const result = biggestPurchases(items, [installment(61, 3, 6), installment(62, 1, 7)], [{ id: 7, total_count: 10 } as never]);
    expect(result.map((entry) => entry.item.id)).toEqual([7, 1, 9, 10, 11]);
    expect(result[0].parcel).toEqual({ number: 1, total: 10 });
    expect(result[1].parcel).toBeNull();
    expect(biggestPurchases(items.slice(0, 3), [], [])).toHaveLength(1);
    expect(biggestPurchases([tx(1, -100, { installment_id: 62 })], [installment(62, 1, 7)], [])[0].parcel).toEqual({ number: 1, total: null });
  });
});
