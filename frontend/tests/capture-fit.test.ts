import { expect, test } from "vitest";
import { fitLine } from "../src/components/QuickCapture/fit";

test("cabe: diz quanto sobra depois da tarefa", () => {
  expect(fitLine(233, 60)).toEqual({ fits: true, text: "Cabe: sobram 2 h 53." });
  expect(fitLine(240, 15)).toEqual({ fits: true, text: "Cabe: sobram 3 h 45." });
  expect(fitLine(45, 15)).toEqual({ fits: true, text: "Cabe: sobram 30 min." });
});

test("concordância igual à manchete do Hoje", () => {
  expect(fitLine(173, 60)?.text).toBe("Cabe: sobra 1 h 53.");
  expect(fitLine(125, 60)?.text).toBe("Cabe: sobra 1 h 05.");
  expect(fitLine(31, 30)?.text).toBe("Cabe: sobra 1 min.");
  expect(fitLine(30, 30)).toEqual({ fits: true, text: "Cabe: não sobra tempo." });
});

test("passa: diz por quanto, também quando o dia já passava", () => {
  expect(fitLine(35, 60)).toEqual({ fits: false, text: "Passa 25 min." });
  expect(fitLine(-20, 60)).toEqual({ fits: false, text: "Passa 1 h 20." });
});

test("em lote soma as durações", () => {
  expect(fitLine(100, 30 * 4)).toEqual({ fits: false, text: "Passa 20 min." });
});

test("sem conta, sem frase", () => {
  expect(fitLine(null, 30)).toBeNull();
  expect(fitLine(undefined, 30)).toBeNull();
  expect(fitLine(120, 0)).toBeNull();
});
