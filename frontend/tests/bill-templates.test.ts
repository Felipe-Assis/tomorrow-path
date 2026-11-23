import { expect, test } from "vitest";
import { billTemplates, firstDueElsewhere, firstMonthOptions, scheduleFor, templateCategory } from "../src/views/Mes/Calendario/templates";

const category = (id: number, name: string, extra: object = {}) =>
  ({ id, name, type: "despesa" as const, parent_id: null, archived_at: null, revision: 1, ...extra });

test("IPVA sai em até 3 parcelas e IPTU em até 10", () => {
  expect(billTemplates.ipva).toMatchObject({ name: "IPVA", category: "Transporte", installments: 3 });
  expect(billTemplates.iptu).toMatchObject({ name: "IPTU", category: "Moradia", installments: 10 });
});

test("a categoria só vem quando existe uma de despesa, ativa, com o nome exato", () => {
  const all = [category(1, "Moradia"), category(2, "Transporte")];
  expect(templateCategory("ipva", all)?.id).toBe(2);
  expect(templateCategory("iptu", all)?.id).toBe(1);
  expect(templateCategory("ipva", [category(3, "transporte"), category(4, "Transporte público")])).toBeUndefined();
  expect(templateCategory("ipva", [category(5, "Transporte", { archived_at: "2026-10-01T00:00:00Z" })])).toBeUndefined();
  expect(templateCategory("ipva", [category(6, "Transporte", { type: "receita" })])).toBeUndefined();
  expect(templateCategory("iptu", [])).toBeUndefined();
});

test("sem modelo a conta repete todo mês; com modelo, vai o mês e o número de parcelas", () => {
  expect(scheduleFor(null, true, "2026-01")).toEqual({});
  expect(scheduleFor("ipva", false, "2026-01")).toEqual({ first_month: "2026-01", months_count: 1 });
  expect(scheduleFor("ipva", true, "2026-11")).toEqual({ first_month: "2026-11", months_count: 3 });
  expect(scheduleFor("iptu", true, "2026-02")).toEqual({ first_month: "2026-02", months_count: 10 });
});

test("o mês da primeira parcela vai de 11 meses antes a 12 depois do mês aberto", () => {
  const options = firstMonthOptions("2026-10");
  expect(options).toHaveLength(24);
  expect(options[0]).toBe("2025-11");
  expect(options[11]).toBe("2026-10");
  expect(options.slice(13, 16)).toEqual(["2026-12", "2027-01", "2027-02"]);
  expect(options.at(-1)).toBe("2027-10");
  // Os limites do calendário (0002-01 a 9998-12) cortam a lista em vez de oferecer mês inválido.
  expect(firstMonthOptions("0002-03")[0]).toBe("0002-01");
  expect(firstMonthOptions("9998-11").at(-1)).toBe("9998-12");
});

test("a conta que vence no mês aberto não precisa de aviso", () => {
  expect(firstDueElsewhere("2026-10", "2026-10", {})).toBeNull();
  expect(firstDueElsewhere("2026-12", "2026-10", {})).toBeNull();
  expect(firstDueElsewhere("2026-10", "2026-10", { first_month: "2026-10", months_count: 1 })).toBeNull();
  expect(firstDueElsewhere("2026-12", "2026-10", { first_month: "2026-10", months_count: 3 })).toBeNull();
  // A sequência atravessa a virada do ano.
  expect(firstDueElsewhere("2027-01", "2026-10", { first_month: "2026-11", months_count: 3 })).toBeNull();
  expect(firstDueElsewhere("2027-11", "2026-10", { first_month: "2026-11", months_count: 3 })).toBeNull();
});

test("fora do mês aberto, o aviso aponta o próximo mês em que a conta vence", () => {
  // Primeira parcela ainda por vir.
  expect(firstDueElsewhere("2026-10", "2026-10", { first_month: "2027-01", months_count: 3 })).toBe("2027-01");
  expect(firstDueElsewhere("2026-10", "2026-10", { first_month: "2026-11", months_count: 1 })).toBe("2026-11");
  // As parcelas deste ano já passaram: a próxima é a do ano que vem.
  expect(firstDueElsewhere("2026-10", "2026-10", { first_month: "2026-01", months_count: 3 })).toBe("2027-01");
  expect(firstDueElsewhere("2026-04", "2026-10", { first_month: "2026-01", months_count: 3 })).toBe("2027-01");
  expect(firstDueElsewhere("2028-06", "2026-10", { first_month: "2026-02", months_count: 1 })).toBe("2029-02");
  // Conta de todo mês criada com um mês antigo aberto: começa no mês de hoje.
  expect(firstDueElsewhere("2026-08", "2026-10", {})).toBe("2026-10");
});
