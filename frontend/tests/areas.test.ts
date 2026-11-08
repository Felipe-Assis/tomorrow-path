// Áreas da vida (WP G-1): contas puras da tela e a área padrão do formulário de meta.
import { expect, test } from "vitest";
import { goalCount, sameName } from "../src/views/Metas/Areas/model";
import { draftFrom, numberLimit, parseNumber } from "../src/views/Metas/GoalForm";
import type { Area, Goal } from "../src/views/Metas/model";

const area = (id: number, name: string, archived = false): Area => ({ id, name, position: id, archived, revision: 1 });

test("nome repetido ignora caixa, acento e espaços, só entre as ativas e sem contar a própria", () => {
  const areas = [area(1, "Saúde"), area(2, "Estudo", true)];
  expect(sameName(areas, "  saude ")?.id).toBe(1);
  expect(sameName(areas, "SAÚDE")?.id).toBe(1);
  expect(sameName(areas, "Saúde", 1)).toBeUndefined();
  expect(sameName(areas, "estudo")).toBeUndefined();
  expect(sameName(areas, "   ")).toBeUndefined();
});

test("conta só as metas ativas e pausadas da área, no texto da tela", () => {
  const goals = [
    { area_id: 1, state: "ativa" }, { area_id: 1, state: "pausada" }, { area_id: 1, state: "concluida" },
    { area_id: 1, state: "desisti" }, { area_id: 2, state: "ativa" },
  ] as Goal[];
  expect(goalCount(goals, 1)).toBe("2 metas");
  expect(goalCount(goals, 2)).toBe("1 meta");
  expect(goalCount(goals, 3)).toBe("Nenhuma meta");
});

test("formulário de meta nunca começa numa área arquivada", () => {
  expect(draftFrom(undefined, [area(1, "Velha", true), area(2, "Saúde")]).area).toBe("2");
  expect(draftFrom(undefined, [area(1, "Velha", true)]).area).toBe("nova");
});

test("número da meta segue o limite da API: 6 casas, 24 dígitos, centavos inteiros", () => {
  expect(parseNumber("1,123456", "item")).toBe("1.123456");
  expect(parseNumber("1,1234567", "item")).toBeUndefined();
  expect(numberLimit("1,1234567", "item")).toBe("Use até 6 casas depois da vírgula.");
  expect(parseNumber("123456789012345678,5", "livro")).toBe("123456789012345678.5");
  expect(parseNumber("1234567890123456789", "livro")).toBeUndefined();
  expect(numberLimit("1234567890123456789", "livro")).toBe("Use um número menor.");
  expect(parseNumber("60.000,00", "BRL")).toBe("6000000");
  expect(parseNumber("1,234", "BRL")).toBeUndefined();
  expect(numberLimit("1,234", "BRL")).toBe("Use até 2 casas nos centavos, como 1.400,50.");
  expect(parseNumber("90071992547409,91", "BRL")).toBe("9007199254740991");
  expect(parseNumber("90071992547409,92", "BRL")).toBeUndefined();
  expect(numberLimit("90071992547409,92", "BRL")).toBe("Use um valor menor.");
  // Texto fora do formato não é limite: o campo usa a mensagem de sempre.
  expect(numberLimit("abc", "item")).toBeNull();
  expect(numberLimit("", "item")).toBeNull();
  expect(numberLimit("4", "hours")).toBeNull();
});

test("a folha mostra o decimal da API sem perder dígitos", () => {
  const goal = {
    id: 1, area_id: 2, title: "Páginas", unit: "pagina", target: "123456789012345678.123456", initial_value: "0.500000",
    tolerance: "0", start_date: "2026-01-01", due_date: null, pace: null, period_days: null, effort_minutes: 0,
    contribution_cents: null, state: "ativa", revision: 1,
  } as unknown as Goal;
  const draft = draftFrom(goal, [area(2, "Estudo")]);
  expect(draft.target).toBe("123456789012345678,123456");
  expect(draft.initial).toBe("0,5");
  expect(draft.tolerance).toBe("0");
  expect(parseNumber(draft.target, "pagina")).toBe("123456789012345678.123456");
});
