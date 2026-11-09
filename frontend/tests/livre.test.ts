import { describe, expect, it } from "vitest";
import { freeText, perDayText, type FreeToday } from "../src/views/Dinheiro/model";

const free = (free_cents: number, per_day_cents: number | null, until_day = 30): FreeToday => ({
  free_cents, per_day_cents, until_day, days_left: 22, accounts_cents: free_cents, invoices_cents: 0, installments_cents: 0,
});

describe("livre de verdade e quanto cabe por dia (D-13, C-10)", () => {
  it("por dia em reais inteiros, para baixo, até o último dia do mês", () => {
    expect(perDayText(free(93299, 4240))).toBe("R$ 42 por dia até o dia 30.");
    expect(perDayText(free(93299, 4299, 31))).toBe("R$ 42 por dia até o dia 31.");
    expect(perDayText(free(5000000, 227272))).toBe("R$ 2.272 por dia até o dia 30.");
  });

  it("abaixo de R$ 1 por dia mostra os centavos em vez de R$ 0", () => {
    expect(perDayText(free(150, 50))).toBe("R$ 0,50 por dia até o dia 30.");
  });

  it("sem número, ou com livre zero ou negativo, não há por dia", () => {
    expect(perDayText(null)).toBeNull();
    expect(perDayText(undefined)).toBeNull();
    expect(perDayText(free(-12000, null))).toBeNull();
    expect(perDayText(free(0, null))).toBeNull();
  });

  it("o livre aparece como está, negativo com o menos U+2212", () => {
    expect(freeText(free(88000, 4000))).toBe("Livre de verdade: R$ 880,00");
    expect(freeText(free(-12000, null))).toBe("Livre de verdade: −R$ 120,00");
  });
});
