import { expect, test } from "vitest";
import { pastedLines, lineError } from "../src/components/QuickCapture/lines";

test("uma linha só não vira lista", () => {
  expect(pastedLines("Comprar pão")).toBeNull();
  expect(pastedLines("Comprar pão\n\n   \n")).toBeNull();
  expect(pastedLines("- Comprar pão\r\n")).toBeNull();
});

test("quebra em linhas não vazias, com \\n, \\r\\n e \\r", () => {
  expect(pastedLines("Comprar pão\r\n\r\nLigar para a escola\rPagar luz\n  \n")).toEqual(["Comprar pão", "Ligar para a escola", "Pagar luz"]);
});

test("tira marcadores comuns do começo da linha", () => {
  const text = ["- hífen", "* asterisco", "• bolinha", "[ ] caixa", "- [ ] caixa com hífen", "1. número", "12) número com parêntese", "  -   recuado"].join("\n");
  expect(pastedLines(text)).toEqual(["hífen", "asterisco", "bolinha", "caixa", "caixa com hífen", "número", "número com parêntese", "recuado"]);
});

test("mantém o que não é marcador", () => {
  expect(pastedLines("-5 graus amanhã\n2026 começa bem\n*importante*\n1.5 kg de arroz")).toEqual(["-5 graus amanhã", "2026 começa bem", "*importante*", "1.5 kg de arroz"]);
});

test("número depois de um marcador é conteúdo, não outro marcador (revisão M1)", () => {
  expect(pastedLines("- 2. via do boleto\n1. 2. via do RG\n- 12. dezembro: IPVA")).toEqual([
    "2. via do boleto",
    "2. via do RG",
    "12. dezembro: IPVA",
  ]);
});

test("tira travessão, caixa marcada e caixa do Keep (revisão B5)", () => {
  expect(pastedLines("– travessão\n☐ caixa do Keep\n[x] feita\n- [x] feita com hífen")).toEqual([
    "travessão",
    "caixa do Keep",
    "feita",
    "feita com hífen",
  ]);
});

test("linha só com marcador some", () => {
  expect(pastedLines("- Uma\n-\n[ ]\n2. Duas")).toEqual(["Uma", "Duas"]);
});

test("linha acima de 500 caracteres continua na lista, com erro", () => {
  const long = "a".repeat(501);
  expect(pastedLines(`Curta\n${long}`)).toEqual(["Curta", long]);
  expect(lineError(long)).toBe("Passa de 500 caracteres e não vai ser guardada.");
  expect(lineError("a".repeat(500))).toBeNull();
  expect(lineError("   ")).toBe("Sem texto, não vai ser guardada.");
});
