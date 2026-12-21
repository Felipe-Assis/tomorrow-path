import { describe, expect, it } from "vitest";
import { allocation, day, decimalInput, dollars, money, source, sumKnown } from "../src/views/Investimentos/model";
import { portfolio } from "../e2e/investimentos-data";

describe("investimentos", () => {
  it("preserva imposto negativo menor que um dólar", () => {
    expect(dollars("-0.90")).toBe("−US$\u00a00,90");
    expect(dollars("-1234.50")).toBe("−US$\u00a01.234,50");
  });
  it("mantém ausência, centavos, sinal e valores grandes sem arredondar", () => {
    expect(money(null)).toBe("sem dado");
    expect(money(0)).toBe("R$\u00a00,00");
    expect(money(-1068472)).toBe("−R$\u00a010.684,72");
    expect(money(9007199254740991)).toBe("R$\u00a090.071.992.547.409,91");
    expect(sumKnown([100, null])).toBeNull();
    expect(sumKnown([])).toBeNull();
  });
  it("aceita números pt-BR sem aceitar agrupamento ou decimal ambíguos", () => {
    expect(decimalInput("2.486,30", 2)).toBe("2486.30");
    expect(decimalInput("5,0377", 8)).toBe("5.0377");
    for (const value of ["6.x", "1.23", "-20", "2,486.30", "1,123"]) expect(decimalInput(value, 2)).toBeNull();
  });
  it("alocação mantém ordem fixa, REIT separado e desconhecido não vira soma parcial", () => {
    const data = portfolio();
    expect(allocation(data).map(g => g.cents)).toEqual([2935415, 1964050, 1670000, 1249350, 1049657]);
    data.positions[0].vale_hoje_cents = null;
    expect(allocation(data)[0].cents).toBeNull();
    data.positions[4].kind = "reit";
    expect(allocation(data).some(group => group.label === "REITs nos EUA")).toBe(true);
  });
  it("fonte de extrato internacional nunca é atribuída à OKX", () => {
    const data = portfolio();
    data.positions[4].origin = "arquivo";
    expect(source(data.positions[4], data)).toContain("extrato da conta internacional do Inter");
    expect(source(data.positions[4], data)).not.toContain("OKX");
    data.positions[4].price_source = "drivewealth-extrato";
    data.positions[4].price_date = "2026-09-09";
    expect(source(data.positions[4], data)).not.toContain("drivewealth-extrato");
    expect(day("2025-12-31", "2026-10-24")).toBe("31/12/2025");
    // 22h em São Paulo já é o dia seguinte em UTC: a data continua a de São Paulo.
    expect(day("2026-10-25T01:30:00Z", "2026-10-26")).toBe("24/10");
    expect(day("2026-10-25T12:00:00-03:00", "2026-10-26")).toBe("25/10");
  });
  it.each([
    ["manual", "USD/BRL informado"],
    ["bcb", "PTAX de venda (fonte declarada como Banco Central)"],
    ["okx", "USD/BRL (fonte declarada como OKX)"],
    ["coingecko", "USD/BRL (fonte declarada · Powered by CoinGecko)"],
    [null, "USD/BRL"],
    [undefined, "USD/BRL"],
  ] as const)("identifica a taxa USD/BRL com origem %s e preserva a data", (fx_price_source, label) => {
    const data = portfolio();
    const position = { ...data.positions[4], fx_price_source };
    expect(source(position, data)).toBe(`à mão, 09/09 · ${label} de 23/10 · estimado`);
  });
  it("mantém USDT/BRL separado do câmbio em dólar", () => {
    const data = portfolio();
    const position = { ...data.positions[5], fx_source: "usdt-brl", fx_date: "2026-10-23", fx_price_source: "okx" } as const;
    expect(source(position, data)).toBe("arquivo da OKX, posição de 23/10 · USDT/BRL (fonte declarada como OKX) de 23/10");
  });
});
