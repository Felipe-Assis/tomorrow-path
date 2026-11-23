// Diário: manchete com número real, dias em lista real e paginação. A API entra simulada.
import type { Page } from "@playwright/test";
import type { components } from "../src/api/types";
import { test, expect } from "./fixtures";

type Journal = components["schemas"]["JournalView"];

const FIRST: Journal = {
  today: "2026-11-09",
  total_stones: 12,
  next_before: "2026-10-05",
  months: [{ month: "2026-11", name: "novembro", closed: false, stones: 2 }, { month: "2026-10", name: "outubro", closed: true, stones: 10 }],
  days: [
    { date: "2026-11-09", closed: true, line: "Choveu o dia inteiro, li no sofá.", mood: "leve", tasks_done: 3, habits_done: 2, largest_spend: { description: "PAG*MERCADO", amount_cents: 8450, category: "Mercado" }, goals_done: [], months_closed: [] },
    { date: "2026-11-08", closed: true, line: "Almoço com a Ana, voltei a pé.", mood: null, tasks_done: 1, habits_done: 0, largest_spend: null, goals_done: [], months_closed: [] },
    { date: "2026-10-20", closed: true, line: null, mood: "pesado", tasks_done: 0, habits_done: 1, largest_spend: null, goals_done: ["Ler 24 livros"], months_closed: [] },
  ],
};
const SECOND: Journal = {
  today: "2026-11-09", total_stones: 12, next_before: null,
  months: [{ month: "2026-10", name: "outubro", closed: true, stones: 10 }],
  days: [{ date: "2026-10-03", closed: true, line: "Dia antigo.", mood: null, tasks_done: 0, habits_done: 0, largest_spend: null, goals_done: [], months_closed: [] }],
};

async function mock(page: Page, first: Journal = FIRST) {
  await page.route(/\/api\/rituals\/journal/, (route) => route.fulfill({ json: new URL(route.request().url()).searchParams.get("before") ? SECOND : first }));
}

test("mostra pedras, a linha à mão, a lista real e pagina sem rolagem horizontal", async ({ page }) => {
  await mock(page);
  await page.goto("/diario");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Novembro já tem 2 pedras.");
  const days = page.locator("main ol > li");
  await expect(days).toHaveCount(3);
  const line = page.getByText("Choveu o dia inteiro, li no sofá.");
  await expect(line).toHaveCSS("font-family", /Shantell Sans/);
  await expect(page.getByRole("heading", { level: 2, name: "Outubro" })).toBeVisible();
  await expect(page.getByText("Mês fechado.")).toBeVisible();
  const more = page.getByRole("button", { name: "Ver mais dias" });
  await more.focus();
  await page.keyboard.press("Enter");
  await expect(days).toHaveCount(4);
  await expect(more).toHaveCount(0);
  // O botão some com a última página: o foco vai para o primeiro dia que chegou, com o anel visível.
  await expect(days.nth(3)).toBeFocused();
  await expect(days.nth(3)).not.toHaveCSS("outline-style", "none");
  const [content, viewport] = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
  expect(content).toBeLessThanOrEqual(viewport);
});

test("numa página do meio, o foco vai para o primeiro dia novo, sem anel no clique e sem salto (N-2)", async ({ page }) => {
  const MIDDLE: Journal = { ...SECOND, next_before: "2026-10-03" };
  const LAST: Journal = { ...SECOND, days: [{ ...SECOND.days[0], date: "2026-10-01", line: "Dia mais antigo." }] };
  await page.route(/\/api\/rituals\/journal/, (route) => {
    const before = new URL(route.request().url()).searchParams.get("before");
    return route.fulfill({ json: before === "2026-10-03" ? LAST : before ? MIDDLE : FIRST });
  });
  await page.goto("/diario");
  const days = page.locator("main ol > li");
  await expect(days).toHaveCount(3);
  const more = page.getByRole("button", { name: "Ver mais dias" });
  await more.scrollIntoViewIfNeeded();
  const before = await page.evaluate(() => scrollY);
  await more.click();
  await expect(days).toHaveCount(4);
  await expect(more).toBeVisible();
  await expect(days.nth(3)).toBeFocused();
  expect(await days.nth(3).evaluate((el) => el.matches(":focus-visible")), "anel de foco depois de clique").toBe(false);
  await expect(days.nth(3)).toBeInViewport();
  expect(Math.abs(await page.evaluate(() => scrollY) - before), "salto de rolagem").toBeLessThan(200);
  // Pelo teclado, o anel aparece; a última página leva o foco do mesmo jeito.
  await more.focus();
  await page.keyboard.press("Enter");
  await expect(days).toHaveCount(5);
  await expect(more).toHaveCount(0);
  await expect(days.nth(4)).toBeFocused();
  await expect(days.nth(4)).not.toHaveCSS("outline-style", "none");
});

test("sem nenhum dia, o estado vazio leva a encerrar o dia", async ({ page }) => {
  await mock(page, { today: "2026-11-09", total_stones: 0, next_before: null, months: [], days: [] });
  await page.goto("/diario");
  await expect(page.getByRole("heading", { name: "Nenhum dia encerrado ainda" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Encerrar o dia" })).toHaveAttribute("href", "/hoje/encerrar");
});
