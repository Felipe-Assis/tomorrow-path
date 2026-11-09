import { expect, test } from "vitest";
import { suggestionLine } from "../src/components/QuickCapture/suggest";

test("diz em quantas tarefas se baseou e o que foi pré-selecionado", () => {
  expect(suggestionLine(4, 30, null)).toBe("Como nas últimas 4: 30 min");
  expect(suggestionLine(3, 60, "Casa")).toBe("Como nas últimas 3: 1 h, Casa");
  expect(suggestionLine(5, null, "Saúde")).toBe("Como nas últimas 5: Saúde");
});

test("sem nada pré-selecionado, sem linha", () => {
  expect(suggestionLine(4, null, null)).toBeNull();
});
