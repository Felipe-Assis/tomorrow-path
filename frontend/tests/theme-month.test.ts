import { expect, test } from "vitest";
import { initialKeysOn, initialTheme, KEYS_KEY, nextTheme, THEME_KEY } from "../src/app/theme";
import { currentMonth, monthLabel, parseMonth } from "../src/app/month";

const memoria = (valor: string | null, chave = THEME_KEY) => ({ getItem: (key: string) => (key === chave ? valor : null) });

test("sem escolha o tema é Dia; Noite só por escolha explícita (03 §7; GC §8)", () => {
  expect(THEME_KEY).toBe("tp.theme");
  expect(initialTheme(memoria(null))).toBe("light");
  expect(initialTheme(memoria("auto"))).toBe("light");
  expect(initialTheme(memoria("dark"))).toBe("dark");
  expect(initialTheme(memoria("light"))).toBe("light");
});

test("armazenamento indisponível não quebra e fica no Dia", () => {
  const quebrado = { getItem: () => { throw new Error("bloqueado"); } };
  expect(initialTheme(quebrado)).toBe("light");
  expect(initialTheme(undefined)).toBe("light");
});

test("o botão Noite alterna entre as duas escolhas", () => {
  expect(nextTheme("light")).toBe("dark");
  expect(nextTheme("dark")).toBe("light");
});

test("atalho de uma tecla vem ligado e só desliga por escolha (MASTER §5.1; WCAG 2.1.4)", () => {
  expect(KEYS_KEY).toBe("tp.keys");
  expect(initialKeysOn(memoria(null, KEYS_KEY))).toBe(true);
  expect(initialKeysOn(memoria("on", KEYS_KEY))).toBe(true);
  expect(initialKeysOn(memoria("off", KEYS_KEY))).toBe(false);
  expect(initialKeysOn({ getItem: () => { throw new Error("bloqueado"); } })).toBe(true);
  expect(initialKeysOn(undefined)).toBe(true);
});

test("mês atual no fuso de São Paulo, na virada do mês", () => {
  expect(currentMonth(new Date("2026-11-01T02:59:00Z"))).toBe("2026-10");
  expect(currentMonth(new Date("2026-11-01T03:00:00Z"))).toBe("2026-11");
  expect(currentMonth(new Date("2027-01-01T02:00:00Z"))).toBe("2026-12");
});

test("mês da URL é validado e escrito por extenso", () => {
  expect(parseMonth("2026-10")).toEqual({ year: 2026, month: 10 });
  expect(parseMonth("2026-13")).toBeNull();
  expect(parseMonth("2026-00")).toBeNull();
  expect(parseMonth("26-10")).toBeNull();
  expect(parseMonth("2026-1")).toBeNull();
  expect(monthLabel({ year: 2026, month: 10 })).toEqual({ name: "outubro", full: "outubro de 2026" });
  expect(monthLabel({ year: 2027, month: 3 })).toEqual({ name: "março", full: "março de 2027" });
});
