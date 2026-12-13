// O que se repete, com API simulada e lojas fictícias.
import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import type { components } from "../src/api/types";
import { test, expect } from "./fixtures";
import { investmentSettings } from "./investimentos-data";
import { money } from "../src/views/Dinheiro/model";

type S = components["schemas"];
type Line = S["RecurringSpendLine"];

const months = ["2025-12", ...Array.from({ length: 11 }, (_, index) => `2026-${String(index + 1).padStart(2, "0")}`)];
const line = (group: Line["group"], name: string | null, category_name: string | null, month_cents: number[], extra: Partial<Line> = {}): Line => {
  const total_cents = month_cents.reduce((sum, value) => sum + value, 0);
  const mean = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / 3;
  return {
    group, name, category_id: category_name ? category_name.length : null, category_name, total_cents, month_cents, stopped: false, month_ledgers: month_cents.map((value, index) => (value > 0 ? [months.slice(-month_cents.length)[index]] : [])), stores: [],
    monthly_cents: group === "fixo" ? month_cents.filter((value) => value > 0).at(-1)! : Math.round(total_cents / month_cents.length),
    average_cents: Math.round(total_cents / month_cents.length), change_month: null,
    change_cents: group === "fixo" || month_cents.length < 6 ? null : Math.round(mean(month_cents.slice(-3)) - mean(month_cents.slice(-6, -3))), ...extra,
  };
};
const year = (cents: number) => months.map(() => cents);
const lines = [
  line("fixo", "ACADEMIA CORPO LEVE", "Saúde", year(12990)),
  line("fixo", "FIBRAVELOZ", "Moradia", [...year(9990).slice(3), 10990, 10990, 10990], { change_cents: 1000, change_month: "2026-09" }),
  line("fixo", "ACMEFLIX", "Assinaturas", [...Array(7).fill(0), ...Array(5).fill(3990)]),
  line("fixo", "REVISTA LUAR", "Assinaturas", [...Array(8).fill(2490), 0, 0, 0, 0], { stopped: true }),
  line("habito", "SUPERMERCADO BOM VIZINHO", "Mercado", [61240, 58810, 70200, 64480, 59930, 72110, 66050, 63500, 71020, 68840, 74910, 79230], {
    // Compras do cartão: agosto só na fatura seguinte, outubro em duas faturas.
    month_ledgers: months.map((month) => (month === "2026-08" ? ["2026-09"] : month === "2026-10" ? ["2026-10", "2026-11"] : [month])),
  }),
  line("habito", "PADARIA DO PORTO", "Restaurantes", [8200, 9100, 0, 7600, 8800, 12100, 9400, 10200, 9900, 7100, 6400, 5200]),
  line("habito", "TAXI JA", null, [0, 2300, 4100, 0, 1800, 2600, 0, 3900, 2100, 0, 2400, 3100]),
  ...["FARMACIA SERENA", "LIVRARIA FAROL", "FLORICULTURA IPE", "CINE AURORA"].map((name, index) => line("habito", name, "Lazer", year(1900 - index * 300).map((value, month) => value + (month % 3) * 200))),
  line("espalhado", null, "Software e nuvem", [4900, 0, 12900, 3500, 0, 8900, 2900, 0, 14900, 5900, 9900, 7900], {
    stores: [["NUVEM CLARA", 24900], ["EDITOR LUMEN", 17900], ["BACKUP SERENO", 9900], ["FONTES AURORA", 7900], ["PAGTO BOLETO", 5900]].map(([name, total_cents]) => ({ name: String(name), total_cents: Number(total_cents) })),
  }),
];
const full: S["RecurringSpendOut"] = {
  months, lines, monthly_cents: lines.reduce((sum, item) => sum + (item.stopped ? 0 : item.monthly_cents), 0), pending_count: 7, pending_month: "2026-11", refund_count: 1, refund_month: "2026-09",
};
const empty = { months, lines: [], monthly_cents: 0, pending_count: 0, pending_month: null, refund_count: 0, refund_month: null };

async function open(page: Page, body: S["RecurringSpendOut"]) {
  await page.route("**/api/money/recurring-spend", (route) => route.fulfill({ json: body }));
  await page.goto("/dinheiro/recorrentes");
}
const heading = (page: Page) => page.getByRole("heading", { level: 1 });

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-12-12T14:00:00Z"));
});

for (const theme of ["light", "dark"] as const) {
  test(`responde quanto se repete e abre a linha pelo teclado (${theme})`, async ({ page }, info) => {
    await page.route("**/api/settings", (route) => route.fulfill({ json: { ...investmentSettings, theme } }));
    await open(page, full);
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
    await expect(heading(page)).toHaveText(`${money(Math.round(full.monthly_cents / 100) * 100).replace(",00", "")} se repetem por mês.`);
    await expect(page.getByRole("link", { name: "O que se repete" })).toHaveAttribute("aria-current", "page");
    await expect(page.getByRole("link", { name: "7 lançamentos para revisar" })).toHaveAttribute("href", "/dinheiro/lancamentos?mes=2026-11&estado=revisar");
    const fixed = page.getByRole("region", { name: "Valor fixo" });
    await expect(fixed.locator("details").last()).toContainText("Revista Luar");
    await expect(fixed.locator("details").last()).toContainText("Parou em jul/26fora da soma");
    await expect(page.getByRole("link", { name: "1 estorno sem categoria para revisar" })).toHaveAttribute("href", "/dinheiro/lancamentos?mes=2026-09");
    const market = page.getByRole("region", { name: "Hábito" }).locator("details").first();
    await expect(market).toContainText("subiu");
    await expect(fixed.locator("details").nth(1)).toContainText("subiu R$\u00a010,00 em set/26");
    await expect(fixed.locator("details").nth(2)).not.toContainText("subiu");
    await page.screenshot({ path: info.outputPath("lista.png"), fullPage: true });

    await market.locator("summary").focus();
    await page.keyboard.press("Enter");
    await expect(market.getByRole("listitem")).toHaveCount(12);
    await page.keyboard.press("Tab");
    await expect(market.getByRole("link", { name: "Lançamentos de dez/25" })).toBeFocused();
    await expect(market.getByRole("link", { name: "lançado em set/26" })).toHaveAttribute("href", /mes=2026-09&/);
    await expect(market.getByRole("listitem").nth(10).getByRole("link")).toHaveText(["Lançamentos de out/26", "Lançamentos de nov/26"]);
    const spread = page.getByRole("region", { name: "Espalhado" }).locator("details");
    await spread.locator("summary").click();
    await expect(spread.locator(".repeat__stores li")).toHaveCount(5);
    await expect(spread.getByRole("link")).toHaveCount(9); // mês sem gasto não tem link
    await page.screenshot({ path: info.outputPath("linha-aberta.png"), fullPage: true });

    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
    for (const target of await page.locator("main summary:visible, main a:visible").all()) expect((await target.boundingBox())!.height).toBeGreaterThanOrEqual(info.project.name === "celular" ? 44 : 24);
    await market.getByRole("listitem").last().getByRole("link").press("Enter");
    await expect(page).toHaveURL(/\/dinheiro\/lancamentos\?mes=2026-11&estado=revisados&categoria=\d+$/);
  });
}

test("grupo longo mostra 5 linhas e abre as outras pelo teclado, sem perder o foco", async ({ page }) => {
  await open(page, full);
  const habit = page.getByRole("region", { name: "Hábito" });
  const more = habit.locator("summary", { hasText: "Ver mais" });
  const hidden = lines.filter((item) => item.group === "habito").slice(5);
  await expect(more).toHaveText(`Ver mais 2${money(hidden.reduce((sum, item) => sum + item.monthly_cents, 0))} já na soma`);
  await expect(habit.locator(".repeat:visible")).toHaveCount(5);
  await more.focus();
  await page.keyboard.press("Enter");
  await expect(habit.locator(".repeat:visible")).toHaveCount(7);
  await expect(more).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(habit.locator(".repeat > summary").nth(5)).toBeFocused();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

test("poucos meses: linhas sem comparação e, antes de 3 meses, o que falta", async ({ page }, info) => {
  const few = [line("fixo", "ACMEFLIX", "Assinaturas", [3990, 3990, 3990, 3990])];
  await open(page, { months: months.slice(-4), lines: few, monthly_cents: 3990, pending_count: 0, pending_month: null, refund_count: 0, refund_month: null });
  await expect(heading(page)).toHaveText("R$ 40 se repetem por mês.");
  await expect(page.locator("summary").getByText(/subiu|caiu/)).toHaveCount(0);
  await open(page, { ...empty, months: months.slice(-2), pending_count: 1, pending_month: "2026-10" });
  await expect(heading(page)).toHaveText("Ainda faltam meses para comparar.");
  await expect(page.getByRole("heading", { name: "2 de 3 meses completos" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Importar outros meses" })).toHaveAttribute("href", "/mes/2026-12/importacao");
  await expect(page.getByRole("link", { name: "1 lançamento para revisar" })).toBeVisible();
  await page.screenshot({ path: info.outputPath("poucos-meses.png"), fullPage: true });
});

test("vazio, carregando e erro com nova tentativa", async ({ page }, info) => {
  await open(page, empty);
  await expect(heading(page)).toHaveText("Nenhum gasto se repetiu.");
  await page.screenshot({ path: info.outputPath("vazio.png"), fullPage: true });

  let release!: () => void;
  const held = new Promise<void>((resolve) => { release = resolve; });
  let fail = true;
  await page.unroute("**/api/money/recurring-spend");
  // Corpo inválido em vez de 500: o erro de rede sairia no console e reprovaria o guard.
  await page.route("**/api/money/recurring-spend", async (route) => {
    await held;
    await route.fulfill(fail ? { body: "x", contentType: "application/json" } : { json: full });
  });
  try {
    await page.reload();
    await expect(page.getByText("Carregando o que se repete…")).toBeVisible();
  } finally { release(); }
  await expect(page.getByRole("alert")).toContainText("Não foi possível carregar o que se repete");
  fail = false;
  await page.getByRole("button", { name: "Tentar de novo" }).click();
  await expect(heading(page)).toContainText("se repetem por mês.");
});
