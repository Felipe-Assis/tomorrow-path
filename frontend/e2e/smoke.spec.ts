import AxeBuilder from "@axe-core/playwright";
import { test, expect } from "./fixtures";

for (const theme of ["light", "dark"]) {
  test(`SPA local e acessível (${theme})`, async ({ page }) => {
    await page.clock.setFixedTime(new Date("2026-10-24T23:50:00-03:00"));
    await page.route("**/api/rituals/today", (route) => route.fulfill({ json: {
      date: "2026-10-24", window: null, sleep_enabled: false, night: null,
      margin_pct: 30, margin_offer: false, calendar_coverage: false, calendar_connected: false,
      capacity: null, events: [], tasks: [], carried: [], invoices: [], previous_open_on: null, close_state: null,
    } }));
    await page.route("**/api/rituals/today/visit", (route) => route.fulfill({ json: { previous_open_on: null } }));
    await page.goto("/");
    await page.evaluate((value) => document.documentElement.dataset.theme = value, theme);
    await expect(page.getByRole("heading", { name: "Nenhuma tarefa ficou aberta hoje.", exact: true, level: 1 })).toBeVisible();
    const violations = (await new AxeBuilder({ page }).analyze()).violations;
    expect(violations.filter((item) => item.impact === "serious" || item.impact === "critical")).toEqual([]);
    const response = await page.request.get("/api/health");
    expect(await response.json()).toEqual({ status: "ok" });
  });
}
