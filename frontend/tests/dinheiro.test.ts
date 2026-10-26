import { describe, expect, it } from "vitest";
import {
  categoryTree, centsInput, importHeadline, ledgerFilters, ledgerSearch, limitLine, limitsHeadline,
  ruleSentence, signedMoney, transactionsHeadline,
} from "../src/views/Dinheiro/model";
import { categories, limits } from "../e2e/dinheiro-data";

describe("dinheiro", () => {
  it("valor com sinal colado ao R$, estorno e transferência sem virar entrada", () => {
    expect(signedMoney(-3800, "despesa")).toBe("−R$ 38,00");
    expect(signedMoney(1240000, "receita")).toBe("+R$ 12.400,00");
    expect(signedMoney(6490, "estorno")).toBe("+R$ 64,90");
    expect(signedMoney(-500000, "transferencia")).toBe("R$ 5.000,00");
    expect(signedMoney(9007199254740991, "receita")).toBe("+R$ 90.071.992.547.409,91");
  });

  it("aceita reais em pt-BR e recusa formato ambíguo", () => {
    expect(centsInput("1.600")).toBe(160000);
    expect(centsInput("1.600,00")).toBe(160000);
    expect(centsInput("600,5")).toBe(60050);
    expect(centsInput(" 0 ")).toBe(0);
    for (const value of ["", "1,600.00", "-20", "1.60", "12,345", "abc", "99999999999999999"]) expect(centsInput(value)).toBeNull();
  });

  it("filtros da URL: mês válido ou o atual, estado e ids só positivos", () => {
    expect(ledgerFilters(new URLSearchParams("mes=2026-09&estado=revisar&conta=2&categoria=7"), "2026-10"))
      .toEqual({ month: "2026-09", state: "revisar", accountId: 2, categoryId: 7 });
    expect(ledgerFilters(new URLSearchParams("mes=2026-13&estado=x&conta=-1&categoria=a"), "2026-10"))
      .toEqual({ month: "2026-10", state: "todos", accountId: null, categoryId: null });
    expect(ledgerSearch({ month: "2026-10", state: "revisar", accountId: null, categoryId: 3 })).toBe("mes=2026-10&estado=revisar&categoria=3");
  });

  it("manchete dos lançamentos diz o que falta, sem 'sem dado' na frase", () => {
    expect(transactionsHeadline({ pending: 4, total: 57, monthName: "outubro" })).toBe("Faltam 4 lançamentos de outubro para revisar.");
    expect(transactionsHeadline({ pending: 1, total: 57, monthName: "outubro" })).toBe("Falta 1 lançamento de outubro para revisar.");
    expect(transactionsHeadline({ pending: 0, total: 57, monthName: "outubro" })).toBe("Os 57 lançamentos de outubro estão revisados.");
    expect(transactionsHeadline({ pending: 0, total: 1, monthName: "outubro" })).toBe("O lançamento de outubro está revisado.");
    expect(transactionsHeadline({ pending: 0, total: 0, monthName: "outubro" })).toBe("Nenhum lançamento em outubro.");
  });

  it("limites: nome da categoria que passou, resto e pendência", () => {
    const names = new Map(categories.map((item) => [item.id, item.name]));
    expect(limitsHeadline(limits.items, names, "outubro")).toBe("Restaurantes passou do limite em R$ 212,40.");
    const two = [...limits.items, { ...limits.items[1], category_id: 9, exceeded_cents: 100, remaining_cents: -100 }];
    expect(limitsHeadline(two, names, "outubro")).toBe("Restaurantes e Lazer passaram do limite.");
    expect(limitsHeadline([limits.items[1]], names, "outubro")).toBe("Nenhuma categoria passou do limite em outubro.");
    expect(limitsHeadline([], names, "outubro")).toBe("Nenhum limite em outubro.");
    expect(limitLine(limits.items[0])).toBe("Com o que falta revisar, passa R$ 250,40");
    expect(limitLine(limits.items[1])).toBe("Restam R$ 119,78");
    expect(limitLine({ ...limits.items[1], remaining_cents: 0 })).toBe("No limite");
  });

  it("limite considera a revisão na fronteira e preserva centavos acima do inteiro seguro", () => {
    const item = { ...limits.items[0], spent_cents: 0, exceeded_cents: 0, remaining_cents: 60000 };
    const names = new Map([[5, "Restaurantes"]]);
    expect(limitsHeadline([{ ...item, pending_cents: 60000 }], names, "outubro")).toBe("Nenhuma categoria passou do limite em outubro.");
    expect(limitLine({ ...item, pending_cents: 60001 })).toBe("Com o que falta revisar, passa R$ 0,01");
    expect(limitLine({ ...item, limit_cents: 0, spent_cents: Number.MAX_SAFE_INTEGER, pending_cents: 2 }))
      .toBe("Com o que falta revisar, passa R$ 90.071.992.547.409,93");
  });

  it("regra em frase, com conta e faixa quando existem", () => {
    const rule = { description: "PAG*JOSEMARIA", match_mode: "contains" as const, category_id: 5, account_id: null, min_amount_cents: null, max_amount_cents: null };
    expect(ruleSentence(rule, "Restaurantes", null)).toBe("Sempre que a descrição tiver “PAG*JOSEMARIA”, usar Restaurantes.");
    expect(ruleSentence({ ...rule, match_mode: "exact", account_id: 1, min_amount_cents: -5000, max_amount_cents: -1000 }, "Restaurantes", "Cartão Nubank"))
      .toBe("Quando a descrição for “PAG*JOSEMARIA”, no Cartão Nubank, de −R$ 50,00 a −R$ 10,00, usar Restaurantes.");
  });

  it("categorias em dois níveis, filhas logo abaixo da mãe, arquivadas à parte", () => {
    const tree = categoryTree(categories);
    expect(tree.active.map((node) => node.category.name)).toEqual(["Casa e manutenção", "Lazer", "Mercado", "Moradia", "Restaurantes", "Salário", "Transporte"]);
    expect(tree.active.find((node) => node.category.name === "Moradia")!.children.map((item) => item.name)).toEqual(["Aluguel"]);
    expect(tree.archived.map((item) => item.name)).toEqual(["Academia"]);
  });

  it("manchete da prévia da importação conta o que foi lido", () => {
    expect(importHeadline({ positions: 3, movements: 2, prices: 3 }, "b3")).toBe("3 posições e 2 movimentos lidos no relatório.");
    expect(importHeadline({ positions: 0, movements: 1, prices: 0 }, "okx")).toBe("1 movimento lido no arquivo da OKX.");
    expect(importHeadline({ positions: 0, movements: 0, prices: 0 }, "okx")).toBe("Nenhum movimento no arquivo da OKX.");
  });
});
