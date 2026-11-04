import { describe, expect, it } from "vitest";
import { groupsFor, quickEligible } from "../src/views/Dinheiro/Lancamentos/quickModel";
import { transactions } from "../e2e/dinheiro-data";

it("agrupa só mesma conta, tipo e descrição, removendo apenas parcela final", () => {
  const base = { ...transactions()[0], description_normalized: "LOJA 24 PARC 01/03" };
  const groups = groupsFor([base, { ...base, id: 100, description_normalized: "LOJA 24 PARC 02/03" },
    { ...base, id: 101, account_id: 2 }, { ...base, id: 102, description_normalized: "LOJA 25 PARC 01/03" }]);
  expect(groups).toHaveLength(3);
  expect(groups[0].description).toBe("LOJA 24");
  expect(groups[0].items.map(item => item.id)).toEqual([11, 100]);
});
it("agrupa o sufixo do PDF e preserva datas/números sem marcador de parcela", () => {
  const base = transactions()[0];
  const groups = groupsFor([
    { ...base, description_normalized: "AMAZON LOJA 24 (PARCELA 07 DE 08)" },
    { ...base, id: 100, description_normalized: "AMAZON LOJA 24 (PARCELA 08 DE 08)" },
    { ...base, id: 101, description_normalized: "LOJA 01/03" },
    { ...base, id: 102, description_normalized: "LOJA 02/03" },
  ]);
  expect(groups.map(group => group.description)).toEqual(["AMAZON LOJA 24", "LOJA 01/03", "LOJA 02/03"]);
  expect(groups[0].items).toHaveLength(2);
});
describe("itens que exigem revisão individual", () => {
  it("exclui revisado, anulado, transferência e vínculo de IOF/estorno", () => {
    const item = transactions()[0];
    expect(quickEligible(item)).toBe(true);
    for (const patch of [{ review_state: "revisado" as const }, { voided_at: "2026-10-01" }, { kind: "transferencia" as const }, { reversal_of_id: 2 }, { iof_of_id: 2 }]) expect(quickEligible({ ...item, ...patch })).toBe(false);
  });
});
