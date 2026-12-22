// Preparar lista, em Salas: limpa títulos copiados sem estragar os que começam por número.
import { expect, test } from "vitest";
import { cleanList, countTitles } from "../src/views/Salas/lista";

test("tira marcadores, caixas, numeração e linhas vazias", () => {
  expect(cleanList("- Hades\r\n\r\n* Celeste\n[ ] Tunic\n- [x] Gris\n☐ Inside\n   \n• Limbo")).toBe("Hades\nCeleste\nTunic\nGris\nInside\nLimbo");
  expect(cleanList("1. Hades\n2) Celeste\n\n3. Tunic")).toBe("Hades\nCeleste\nTunic");
  expect(cleanList("Para jogar\n1. Hades\n1. Celeste")).toBe("Para jogar\nHades\nCeleste");
  expect(cleanList("10. Hades\n9. Celeste")).toBe("Hades\nCeleste");
});

test("tira marcadores que vêm de editores de texto e notas", () => {
  expect(cleanList("●\tHades\n○ Celeste\n▪ Tunic\n☑ Gris\n•\u00a0Inside")).toBe("Hades\nCeleste\nTunic\nGris\nInside");
});

test("aceita uma linha só", () => {
  expect(cleanList("- Duna;Frank Herbert")).toBe("Duna;Frank Herbert");
  expect(cleanList("Hades")).toBe("Hades");
});

test("preserva títulos que começam por número", () => {
  const titles = "1984\n2048\n7 Days to Die\n3.5 kg\n1. FC Köln\n100. Geburtstag\n-5 graus\n*importante*";
  expect(cleanList(titles)).toBe(titles);
  expect(cleanList("1. FC Köln")).toBe("1. FC Köln");
  expect(cleanList("- 2. via\n- 3. via\n● 4. via")).toBe("2. via\n3. via\n4. via");
  expect(cleanList("1. 1984;George Orwell\n2. 2. via")).toBe("1984;George Orwell\n2. via");
});

test("na mesma lista, só o número em sequência com um vizinho sai", () => {
  expect(cleanList("1. Duna\n2. Hades\n100. Geburtstag")).toBe("Duna\nHades\n100. Geburtstag");
  expect(cleanList("100. Geburtstag\n1. Duna\n2. Hades")).toBe("100. Geburtstag\nDuna\nHades");
  expect(cleanList("1. Duna\n\n- 12. Round\nTunic\n2. Hades")).toBe("Duna\n12. Round\nTunic\nHades");
});

test("número repetido só é numeração quando é 1", () => {
  expect(cleanList("7. Sinfonia\n7. Selo")).toBe("7. Sinfonia\n7. Selo");
  expect(cleanList("1. Duna\n1. Hades\n1. Tunic")).toBe("Duna\nHades\nTunic");
});

test("o título que se chama fim continua na lista", () => {
  expect(cleanList("- Hades\n- fim\n- fim")).toBe("Hades\nfim\nfim");
});

test("mantém repetidos, ordem e autor", () => {
  expect(cleanList("- Duna;Frank Herbert\n- Hades\n- Duna;Frank Herbert")).toBe("Duna;Frank Herbert\nHades\nDuna;Frank Herbert");
});

test("texto sem título fica vazio", () => {
  expect(cleanList("")).toBe("");
  expect(cleanList(" \n-\n[ ]\n2.\n●")).toBe("");
});

test("conta só as linhas com texto", () => {
  expect(countTitles("Hades\n\n  \r\nCeleste\n")).toBe(2);
  expect(countTitles(" \n")).toBe(0);
});
