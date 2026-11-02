// Áreas da vida (WP G-1): contas puras da tela e a área padrão do formulário de meta.
import { expect, test } from "vitest";
import { goalCount, sameName } from "../src/views/Metas/Areas/model";
import { draftFrom } from "../src/views/Metas/GoalForm";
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
