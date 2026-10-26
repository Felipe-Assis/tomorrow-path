import AxeBuilder from "@axe-core/playwright";
import { test, expect } from "./fixtures";

for (const theme of ["light", "dark"]) {
  test(`SPA local e acessível (${theme})`, async ({ page }) => {
    await page.goto("/");
    await page.evaluate((value) => document.documentElement.dataset.theme = value, theme);
    await expect(page.getByRole("heading", { name: "TomorrowPath", level: 1 })).toBeVisible();
    const violations = (await new AxeBuilder({ page }).analyze()).violations;
    expect(violations.filter((item) => item.impact === "serious" || item.impact === "critical")).toEqual([]);
    const response = await page.request.get("/api/health");
    expect(await response.json()).toEqual({ status: "ok" });
  });
}
