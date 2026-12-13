// Diário: semanas com achados sobre um ano fictício de cerca de 1.100 lançamentos (e2e/journal.ts).
import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { test, expect } from "./fixtures";
import { serveJournal, type Scenario } from "./journal";

const SATURDAY = "2026-11-21";
const day = (page: Page, date: string) => page.locator(`[data-dia="${date}"]`);
const sheetOf = (page: Page, name: RegExp) => page.getByRole("region", { name });

async function open(page: Page, scenario: Scenario) {
  const data = await serveJournal(page, scenario);
  await page.goto("/diario");
  return data;
}

async function noSideScroll(page: Page) {
  const [content, viewport] = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
  expect(content).toBeLessThanOrEqual(viewport);
}

test("o achado escolhido muda a manchete, a explicação e os dias em destaque", async ({ page }) => {
  const { entries, view } = await open(page, "semanas");
  expect(entries).toBeGreaterThan(1000);
  const title = page.getByRole("heading", { level: 1 });
  await expect(title).toHaveText(/^Semana de 23 a 29: \d+% acima do costume\.$/);
  await expect(page.locator(".diario-day--marked")).toHaveCount(view.findings[0].days.length);
  const findings = page.getByRole("group", { name: "Achados" }).getByRole("radio");
  await expect(findings).toHaveCount(3);
  await expect(page.getByText("dia do achado escolhido")).toBeVisible();
  await expect(page.getByRole("link", { name: "Escrever sobre hoje" })).toHaveAttribute("href", "/hoje/encerrar");
  await findings.nth(0).focus();
  await page.keyboard.press("ArrowDown");
  await expect(title).toHaveText("Sábado foi o dia mais caro, 8 de 8.");
  await expect(day(page, SATURDAY)).toHaveClass(/diario-day--marked/);
  await expect(day(page, "2026-11-20")).not.toHaveClass(/diario-day--marked/);
  await expect(day(page, SATURDAY)).toHaveAccessibleName(/^sábado, 21 de novembro, R\$.* dia encerrado, destaque do achado/);
  await page.getByText("Como calculamos").click();
  await expect(page.getByText(/^Olhamos 8 semanas completas/)).toBeVisible();
  // Os sábados de outubro estão recolhidos: o mês diz quantos dias do achado guarda.
  await expect(page.getByText(/dias do achado/).first()).toBeVisible();
  await noSideScroll(page);
});

test("um dia abre a folha com compras, parcelas, sono, hábito e a linha; Esc devolve o foco", async ({ page }, info) => {
  await open(page, "semanas");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  if (info.project.name === "celular") await expect(page.locator(".diario-sheet")).toHaveCount(0);
  else await expect(sheetOf(page, /29 de novembro/)).toBeVisible();
  await day(page, SATURDAY).focus();
  await page.keyboard.press("Enter");
  const sheet = sheetOf(page, /sábado, 21 de novembro/);
  await expect(page.locator("#diario-dia")).toBeFocused();
  await expect(day(page, SATURDAY)).toHaveAttribute("aria-pressed", "true");
  await expect(sheet.getByText("Casa Tijolo")).toBeVisible();
  await expect(sheet.getByText("em 3 vezes, total estimado; faltam parcelas para confirmar")).toBeVisible();
  await expect(sheet.getByText("Sono")).toBeVisible();
  await expect(sheet.getByText("Caminhada")).toBeVisible();
  await expect(sheet.getByText("Almoço comprido; voltamos a pé pela orla.")).toHaveCSS("font-family", /Shantell Sans/);
  await sheet.getByRole("button", { name: /^Dia anterior/ }).click();
  await expect(sheetOf(page, /sexta-feira, 20 de novembro/)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(day(page, "2026-11-20")).toBeFocused();
  await noSideScroll(page);
});

test("ir para uma data abre o mês recolhido e a folha do dia", async ({ page }) => {
  await open(page, "semanas");
  await expect(day(page, "2026-10-07")).toHaveCount(0);
  await page.getByRole("button", { name: "Ir para uma data" }).click();
  await expect(page.getByLabel("Data", { exact: true })).toBeFocused();
  await page.getByLabel("Data", { exact: true }).fill("2026-10-07");
  await page.keyboard.press("Enter");
  await expect(sheetOf(page, /quarta-feira, 7 de outubro/)).toBeVisible();
  await expect(day(page, "2026-10-07")).toBeVisible();
  await expect(page.locator("#diario-dia")).toBeFocused();
});

test("escolher de novo o mesmo dia devolve o foco à folha", async ({ page }) => {
  await open(page, "semanas");
  for (let turn = 0; turn < 2; turn += 1) {
    await page.getByRole("button", { name: "Ir para uma data" }).click();
    await page.getByLabel("Data", { exact: true }).fill(SATURDAY);
    await page.keyboard.press("Enter");
    await expect(page.locator("#diario-dia")).toBeFocused();
  }
});

test("dia só com estorno mostra o valor devolvido", async ({ page }) => {
  await open(page, "pouco");
  await expect(day(page, "2026-11-18")).toHaveAccessibleName(/só estorno de R\$\s20/);
  await day(page, "2026-11-18").click();
  await expect(sheetOf(page, /18 de novembro/).getByText("Desconta do gasto")).toBeVisible();
});

test("meses anteriores ficam recolhidos e abrem no lugar", async ({ page }) => {
  await open(page, "semanas");
  const toggle = page.getByRole("button", { name: "Ver as semanas de outubro" });
  await expect(page.getByText(/mês fechado/)).toBeVisible();
  await toggle.click();
  await expect(day(page, "2026-10-14")).toBeVisible();
  await page.getByRole("button", { name: "Recolher de outubro" }).click();
  await expect(day(page, "2026-10-14")).toHaveCount(0);
  await page.getByRole("button", { name: /^Ver mais \d+ meses$/ }).click();
  await expect(page.getByRole("button", { name: "Ver as semanas de janeiro" })).toBeVisible();
});

test("só com a fatura, sem nenhum dia encerrado, a tela já tem achados", async ({ page }) => {
  const { view } = await open(page, "fatura");
  expect(view.total_stones).toBe(0);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(/^Padaria Girassol apareceu em \d+ dias\.$/);
  await expect(page.getByRole("group", { name: "Achados" }).getByRole("radio")).toHaveCount(3);
  await expect(day(page, "2026-11-18")).toHaveAccessibleName(/sem compra$/);
  await expect(page.locator(".diario-stone--closed")).toHaveCount(0);
});

test("com quase tudo para revisar, a tela não inventa total nem achado", async ({ page }) => {
  const { view } = await open(page, "revisar");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(`Faltam ${view.pending_count} lançamentos para revisar.`);
  await expect(page.getByRole("group", { name: "Achados" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: /para revisar/ })).toHaveAttribute("href", new RegExp(`mes=${view.pending_month}`));
  await expect(page.getByText("parcial", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("14 para revisar").first()).toBeVisible();
  await expect(page.getByText(/Maior compra revisada: Cantina do Porto, R\$\s42/).first()).toBeVisible();
  await expect(page.locator(".diario-week__head").getByText(/R\$\s0/)).toHaveCount(0);
});

test("sem nada, o estado vazio leva a importar a fatura", async ({ page }) => {
  await open(page, "vazio");
  await expect(page.getByRole("heading", { name: "Nenhum dia para mostrar ainda" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Importar fatura ou extrato" })).toHaveAttribute("href", "/mes/2026-12/importacao");
});

for (const theme of ["light", "dark"] as const) {
  test(`acessível no tema ${theme}, com alvos de toque grandes`, async ({ page }, info) => {
    await open(page, "semanas");
    await page.evaluate((value) => document.documentElement.setAttribute("data-theme", value), theme);
    await day(page, SATURDAY).click();
    await expect(sheetOf(page, /21 de novembro/).getByText("Casa Tijolo")).toBeVisible();
    await page.getByText("Como calculamos").click();
    const { violations } = await new AxeBuilder({ page }).include("main").analyze();
    expect(violations.map((item) => `${item.id}: ${item.nodes.map((node) => node.target).join(" ")}`)).toEqual([]);
    if (info.project.name !== "celular") return;
    const small = await page.locator("main").getByRole("button").evaluateAll((items) =>
      items.filter((item) => item.getBoundingClientRect().height < 44).map((item) => item.textContent));
    expect(small).toEqual([]);
    await noSideScroll(page);
  });
}
