// Demonstração do céu (decisão 14): Ajustes › Sobre abre o Hoje com ?h=, ?clima= e ?passar=1
// (drafts ajustes.html e hoje.html). Só o céu muda; a sobra e a agenda continuam as de agora.
import { expect, test } from "vitest";
import { demoHref, demoNote, parseDemo, skyTime } from "../src/views/Hoje/Ceu/demo";

test("sem parâmetros, não há demonstração", () => {
  expect(parseDemo("")).toBeNull();
  expect(parseDemo("?outra=1")).toBeNull();
});

test("hora e tempo pedidos", () => {
  expect(parseDemo("?h=15:30&clima=chuva")).toEqual({ minute: 930, clima: "chuva", passar: false });
  expect(parseDemo("?h=01:00")).toEqual({ minute: 1500, clima: "limpo", passar: false });
  expect(parseDemo("?clima=nenhum&h=21:00")).toEqual({ minute: 1260, clima: "nenhum", passar: false });
});

test("hora fora da escala das 05:00 à 01:00 ou tempo desconhecido não valem", () => {
  expect(parseDemo("?h=03:00")).toBeNull();
  expect(parseDemo("?h=ab")).toBeNull();
  expect(parseDemo("?h=08:40&clima=granizo")).toEqual({ minute: 520, clima: "limpo", passar: false });
});

test("passar o dia começa às 05:00", () => {
  expect(parseDemo("?passar=1&clima=neblina")).toEqual({ minute: 300, clima: "neblina", passar: true });
});

test("a hora do céu cai no dia do Hoje, e 01:00 no dia seguinte", () => {
  expect(skyTime("2026-10-24", 930).toISOString()).toBe("2026-10-24T18:30:00.000Z");
  expect(skyTime("2026-10-24", 1500).toISOString()).toBe("2026-10-25T04:00:00.000Z");
});

test("aviso e links da demonstração", () => {
  expect(demoNote(930, "chuva")).toBe("Demonstração do céu às 15:30, com chuva. A sobra e a agenda continuam as de agora.");
  expect(demoNote(520, "limpo")).toBe("Demonstração do céu às 08:40, com céu limpo. A sobra e a agenda continuam as de agora.");
  expect(demoNote(1260, "nenhum")).toBe("Demonstração do céu às 21:00, sem previsão do tempo. A sobra e a agenda continuam as de agora.");
  expect(demoHref(930, "chuva")).toBe("/hoje?h=15:30&clima=chuva");
  expect(demoHref(null, "limpo")).toBe("/hoje?passar=1&clima=limpo");
});
