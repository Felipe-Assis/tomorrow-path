import { describe, expect, it } from "vitest";
import { ApiError } from "../src/api/client";
import { accountGoneText, driveWealthCheck, lostText, okxCheck, targetAccount, wasRefused } from "../src/views/Dinheiro/Importar/envios";

const on = (...days: string[]) => days.map((posted_on) => ({ posted_on }));

describe("conta do arquivo", () => {
  const [a, b] = [{ id: 1 }, { id: 2 }];

  it("sem escolha vale a primeira, e a escolhida nunca é trocada por outra", () => {
    expect(targetAccount([a, b], "")).toBe(a);
    expect(targetAccount([a, b], "2")).toBe(b);
    // Só sobrou B, ou nenhuma: o arquivo ligado a A não segue para outra conta.
    expect(targetAccount([b], "1")).toBeUndefined();
    expect(targetAccount([], "1")).toBeUndefined();
    expect(targetAccount([], "")).toBeUndefined();
  });

  it("a orientação só oferece outra conta quando existe uma", () => {
    expect(accountGoneText("OKX", true)).toBe("A conta OKX não está mais disponível para importar. Escolha outra conta e confira uma nova prévia.");
    expect(accountGoneText(undefined, false)).toBe("A conta escolhida não está mais disponível para importar.");
  });
});

describe("envio sem confirmação", () => {
  it("só a recusa 4xx garante que nada foi gravado", () => {
    expect(wasRefused(new ApiError(409, "drivewealth_preview_changed", ""))).toBe(true);
    for (const failure of [new ApiError(0, "network", ""), new ApiError(200, "invalid_response", ""), new ApiError(503, "unavailable", ""), new TypeError("corte")]) expect(wasRefused(failure)).toBe(false);
  });

  it("OKX conta só o que a prévia listou, com as datas em ordem", () => {
    const rest = "Antes de repetir, confira a conta, as datas e os valores em Investimentos, que não lista cada movimento.";
    expect(okxCheck(on("2026-01-02", "2025-12-30", "2026-01-03"))).toBe(`A prévia listou 3 movimentos, de 30/12/2025 a 03/01/2026. ${rest}`);
    expect(okxCheck(on("2026-10-01", "2026-10-01"))).toBe(`A prévia listou 2 movimentos, de 01/10/2026. ${rest}`);
    expect(okxCheck(on("2026-10-01"))).toBe(`A prévia listou 1 movimento, de 01/10/2026. ${rest}`);
    expect(okxCheck([])).toMatch(/^A prévia não listou movimentos/);
  });

  it("DriveWealth conta dividendos sem contar o imposto como outro", () => {
    expect(driveWealthCheck({ positions: [{}], movements: [{ kind: "rendimento" }, { kind: "imposto_retido" }, { kind: "rendimento" }, { kind: "imposto_retido" }] }))
      .toBe("A prévia listou 1 posição e 2 dividendos. Antes de repetir, confira a data e o valor das posições em Investimentos.");
  });

  it("o aviso usa o dia e a hora de São Paulo", () => {
    expect(lostText("a/b.csv", "OKX", new Date("2026-10-25T01:30:00Z"), "Confira.")).toBe("Não foi possível confirmar a importação de a_b.csv na conta OKX, enviada em 24/10/2026 às 22:30. Ela pode já ter entrado. Confira.");
  });
});
