import { expect, test } from "vitest";
import { areas, isCurrent, periods, settings, shortcutPath } from "../src/app/nav";

const tecla = (key: string, extra: Partial<Parameters<typeof shortcutPath>[0]> = {}) => ({
  key, ctrlKey: false, metaKey: false, altKey: false, repeat: false, inField: false, dialogOpen: false, keysOff: false, ...extra,
});

test("ordem fixa: períodos, depois áreas, depois Ajustes (05 §7)", () => {
  expect(periods.map((item) => item.label)).toEqual(["Hoje", "Semana", "Mês", "Ano", "Diário"]);
  expect(areas.map((item) => item.label)).toEqual(["Dinheiro", "Tempo", "Metas", "Salas"]);
  expect(settings.label).toBe("Ajustes");
});

test("atalhos 1 Hoje, 2 Semana, 3 Mês, 4 Ano e 5 Diário (decisão 9)", () => {
  expect(periods.map((item) => item.shortcut)).toEqual(["1", "2", "3", "4", "5"]);
  expect(shortcutPath(tecla("1"), "/mes/2026-10")).toBe("/hoje");
  expect(shortcutPath(tecla("2"), "/hoje")).toBe("/semana");
  expect(shortcutPath(tecla("3"), "/hoje")).toBe("/mes");
  expect(shortcutPath(tecla("4"), "/hoje")).toBe("/ano");
  expect(shortcutPath(tecla("4"), "/ano/2026")).toBeNull();
  expect(shortcutPath(tecla("5"), "/hoje")).toBe("/diario");
  expect(shortcutPath(tecla("5"), "/diario")).toBeNull();
  expect(shortcutPath(tecla("6"), "/hoje")).toBeNull();
});

test("atalho não age com modificador, repetição, campo de texto, diálogo aberto ou na própria tela", () => {
  expect(shortcutPath(tecla("2", { ctrlKey: true }), "/hoje")).toBeNull();
  expect(shortcutPath(tecla("2", { altKey: true }), "/hoje")).toBeNull();
  expect(shortcutPath(tecla("2", { metaKey: true }), "/hoje")).toBeNull();
  expect(shortcutPath(tecla("2", { repeat: true }), "/hoje")).toBeNull();
  expect(shortcutPath(tecla("2", { inField: true }), "/hoje")).toBeNull();
  expect(shortcutPath(tecla("2", { dialogOpen: true }), "/hoje")).toBeNull();
  // Atalho de uma tecla desligado em Ajustes (MASTER §5.1; WCAG 2.1.4).
  expect(shortcutPath(tecla("2", { keysOff: true }), "/hoje")).toBeNull();
  expect(shortcutPath(tecla("1"), "/hoje")).toBeNull();
  expect(shortcutPath(tecla("3"), "/mes/2026-10")).toBeNull();
});

test("subtela marca o pai e tela de área marca a área (MASTER §5.1)", () => {
  const atual = (pathname: string) =>
    [...periods, ...areas, settings].filter((item) => isCurrent(item, pathname)).map((item) => item.label);
  expect(atual("/hoje")).toEqual(["Hoje"]);
  expect(atual("/hoje/encerrar")).toEqual(["Hoje"]);
  expect(atual("/mes/2026-10")).toEqual(["Mês"]);
  expect(atual("/dinheiro/faturas/7")).toEqual(["Dinheiro"]);
  // Importação → Mês, sem depender do prefixo /mes.
  expect(atual("/dinheiro/importar")).toEqual(["Mês"]);
  expect(atual("/dinheiro/importar/x")).toEqual(["Mês"]);
  expect(atual("/tempo/habitos")).toEqual(["Tempo"]);
  expect(atual("/metas/3")).toEqual(["Metas"]);
  expect(atual("/listas/2")).toEqual(["Salas"]);
  expect(atual("/salas")).toEqual(["Salas"]);
  expect(atual("/ajustes")).toEqual(["Ajustes"]);
  expect(atual("/hojex")).toEqual([]);
});
