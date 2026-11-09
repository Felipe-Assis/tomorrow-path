import { afterEach, expect, test, vi } from "vitest";
import { billName, dismissKey, monthsLine, readDismissed, recurringSentence, saveDismissed, visibleSuggestions, type Recurring } from "../src/views/Mes/Calendario/recurring";

const item = (name: string, account = 1): Recurring => ({
  description: name, description_normalized: name.toUpperCase(), account_id: account, amount_cents: 3990,
  day_of_month: 12, category_id: null, category_name: null, months: ["2026-08", "2026-09", "2026-10"],
});

afterEach(() => vi.unstubAllGlobals());

test("a frase diz o dia e o valor", () => {
  expect(recurringSentence(item("Netflix"))).toBe("Netflix todo dia 12, R$ 39,90.");
  expect(recurringSentence({ ...item("Aluguel"), day_of_month: 5, amount_cents: 150000 })).toBe("Aluguel todo dia 5, R$ 1.500,00.");
});

test("caixa alta do extrato vira nome próprio; texto misto fica como está", () => {
  expect(billName("NETFLIX.COM")).toBe("Netflix.com");
  expect(billName("  SPOTIFY   BRASIL ")).toBe("Spotify Brasil");
  expect(billName("iFood Clube")).toBe("iFood Clube");
  expect(recurringSentence(item("SPOTIFY"))).toBe("Spotify todo dia 12, R$ 39,90.");
});

test("os meses de onde a sugestão veio", () => {
  expect(monthsLine(["2026-08", "2026-09", "2026-10"])).toBe("Apareceu em ago, set e out.");
  expect(monthsLine(["2026-11", "2026-12", "2027-01"])).toBe("Apareceu em nov, dez e jan.");
});

test("no máximo duas por vez, sem as dispensadas", () => {
  const all = [item("A"), item("B"), item("C"), item("D")];
  expect(visibleSuggestions(all, []).map((i) => i.description)).toEqual(["A", "B"]);
  expect(visibleSuggestions(all, [dismissKey(item("A"))]).map((i) => i.description)).toEqual(["B", "C"]);
  expect(visibleSuggestions(all, all.map(dismissKey))).toEqual([]);
  expect(visibleSuggestions([], [])).toEqual([]);
});

test("a mesma descrição em outra conta é outra sugestão", () => {
  expect(visibleSuggestions([item("A", 2)], [dismissKey(item("A", 1))])).toHaveLength(1);
});

test("localStorage que lança ou vem torto não derruba a tela", () => {
  const broken = { getItem: () => { throw new Error("bloqueado"); }, setItem: () => { throw new Error("bloqueado"); } };
  vi.stubGlobal("localStorage", broken);
  expect(readDismissed()).toEqual([]);
  expect(() => saveDismissed(["1|A"])).not.toThrow();
  vi.stubGlobal("localStorage", { getItem: () => '{"x":1}', setItem: () => {} });
  expect(readDismissed()).toEqual([]);
  vi.stubGlobal("localStorage", { getItem: () => '["1|A",2]', setItem: () => {} });
  expect(readDismissed()).toEqual(["1|A"]);
});
