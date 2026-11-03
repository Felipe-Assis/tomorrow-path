import { expect, test } from "vitest";
import { pastedLines, lineError, listCount, phoneFailure, saveLabel } from "../src/components/QuickCapture/lines";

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

test("contagem da lista bate com o botão: diz quantas ficam de fora (C-3 B6)", () => {
  const item = (title: string) => ({ client_id: title || "vazia", title });
  expect(listCount([item("Pão"), item("Luz")])).toBe("2 tarefas");
  expect(listCount([item("Pão"), item("")])).toBe("2 tarefas, 1 fica de fora");
  expect(listCount([item("Pão"), item(""), item("x".repeat(501))])).toBe("3 tarefas, 2 ficam de fora");
  expect(saveLabel(2)).toBe("Guardar 2 tarefas");
  expect(saveLabel(1)).toBe("Guardar 1 tarefa");
  expect(saveLabel(0)).toBe("Nenhuma tarefa para guardar");
});

test("falha no celular diz o que ficou guardado neste celular, sem 'entraram' (C-3 B7)", () => {
  expect(phoneFailure(0, 5)).toBe("Não foi possível guardar neste celular. Tente de novo.");
  expect(phoneFailure(2, 3)).toBe("2 tarefas ficaram guardadas neste celular. Não foi possível guardar as outras. Tente de novo.");
  expect(phoneFailure(1, 1)).toBe("1 tarefa ficou guardada neste celular. Não foi possível guardar a outra. Tente de novo.");
});
