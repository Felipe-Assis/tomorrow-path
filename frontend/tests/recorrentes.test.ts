import { expect, test } from "vitest";
import { changeText, headline, lastMonth, ledgerLink, lineName, monthlySum, shortMonth, type RecurringSpend, type SpendLine } from "../src/views/Dinheiro/Recorrentes/model";

const line = (extra: Partial<SpendLine> = {}): SpendLine => ({
  group: "fixo", name: "ACMEFLIX", category_id: 3, category_name: "Assinaturas", monthly_cents: 5990, average_cents: 5990, total_cents: 59900,
  month_cents: [5990], change_cents: 0, change_month: null, stopped: false, month_ledgers: [["2026-11"]], stores: [], ...extra,
});
const data = (lines: SpendLine[], monthly_cents = 0, months = 10): RecurringSpend => ({
  months: Array.from({ length: months }, (_, index) => `2026-${String(index + 1).padStart(2, "0")}`), monthly_cents, lines, pending_count: 0, pending_month: null, refund_count: 0, refund_month: null,
});

test("a manchete responde quanto se repete por mês, em reais inteiros", () => {
  expect(headline(data([line()], 231450))).toBe("R$\u00a02.315 se repetem por mês.");
  expect(headline(data([line({ stopped: true })]))).toBe("Nada se repete hoje.");
  expect(headline(data([]))).toBe("Nenhum gasto se repetiu.");
  expect(headline(data([], 0, 2))).toBe("Ainda faltam meses para comparar.");
});

test("subiu e caiu aparecem em texto; parado ou sem comparação não", () => {
  expect(changeText(line({ change_cents: 1200 }))).toBe("subiu R$\u00a012,00");
  expect(changeText(line({ change_cents: 1000, change_month: "2026-07" }))).toBe("subiu R$\u00a010,00 em jul/26");
  expect(changeText(line({ change_cents: -350 }))).toBe("caiu R$\u00a03,50");
  for (const extra of [{ change_cents: 0 }, { change_cents: null }, { change_cents: -5990, stopped: true }]) expect(changeText(line(extra))).toBeNull();
});

test("a soma do grupo deixa de fora o que parou", () => {
  expect(monthlySum([line(), line({ monthly_cents: 1000 }), line({ stopped: true })])).toBe(6990);
});

test("a linha é a loja ou a categoria, e o link usa o mês da fatura", () => {
  expect(lineName(line())).toBe("Acmeflix");
  expect(lineName(line({ group: "espalhado", name: null }))).toBe("Assinaturas");
  expect(ledgerLink(line(), "2026-11")).toBe("/dinheiro/lancamentos?mes=2026-11&estado=revisados&categoria=3");
  expect(ledgerLink(line({ category_id: null }), "2026-11")).toBe("/dinheiro/lancamentos?mes=2026-11&estado=revisados");
  expect(shortMonth("2026-02")).toBe("fev/26");
});

test("parou no último mês em que houve gasto", () => {
  expect(lastMonth(line({ month_cents: [5990, 5990, 0, 0] }), ["2026-05", "2026-06", "2026-07", "2026-08"])).toBe("2026-06");
});
