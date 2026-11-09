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
  await page.getByRole("button", { name: "Ver mais dias" }).click();
  await expect(days).toHaveCount(4);
  await expect(page.getByRole("button", { name: "Ver mais dias" })).toHaveCount(0);
  const [content, viewport] = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
  expect(content).toBeLessThanOrEqual(viewport);
});

test("sem nenhum dia, o estado vazio leva a encerrar o dia", async ({ page }) => {
  await mock(page, { today: "2026-11-09", total_stones: 0, next_before: null, months: [], days: [] });
  await page.goto("/diario");
  await expect(page.getByRole("heading", { name: "Nenhum dia encerrado ainda" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Encerrar o dia" })).toHaveAttribute("href", "/hoje/encerrar");
});
