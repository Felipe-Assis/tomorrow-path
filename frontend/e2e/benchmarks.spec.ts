import AxeBuilder from "@axe-core/playwright";
import { test, expect } from "./fixtures";
import { portfolio, investmentSettings } from "./investimentos-data";

const comparison = {
  start: "2025-10-24", end: "2026-10-24", cash_flows_since: "2021-01-01",
  cdi_cents: 8995179, ipca_cents: 8110354, current_cents: 8868472,
  cdi_as_of: "2026-10-23", ipca_as_of: "2026-09-01", time_weighted_pct: "4.5",
  time_weighted_approximate: true, photo_dates: ["2025-10-24", "2026-06-30", "2026-10-24"],
  estimated: false, reason: null, source: "Banco Central · SGS 12 e 433",
};
const settings = { enabled: true, sources: [
  { name: "sgs_cdi", status: "atrasada", last_success_at: "2026-10-23T11:38:00Z", last_error_code: "unavailable", detail: null, position_as_of: "2026-10-22" },
  { name: "sgs_ipca", status: "ok", last_success_at: "2026-10-23T11:38:00Z", last_error_code: null, detail: null, position_as_of: "2026-09-01" },
] };

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-10-24T11:40:00Z"));
  await page.route("**/api/settings", route => route.fulfill({ json: investmentSettings }));
  await page.route("**/api/investments/overview*", route => route.fulfill({ json: portfolio() }));
  await page.route("**/api/investments/benchmarks", route => route.fulfill({ json: comparison }));
  await page.route("**/api/investments/benchmarks/settings", route => route.fulfill({ json: settings }));
});

for (const theme of ["light", "dark"] as const) {
  test(`comparação com datas e percentual apenas no detalhe, tema ${theme}`, async ({ page }, info) => {
    await page.route("**/api/settings", route => route.fulfill({ json: { ...investmentSettings, theme } }));
    await page.goto("/dinheiro/investimentos");
    await expect(page.getByText("Percentual ponderado pelo tempo", { exact: true })).toHaveCount(0);
    const opener = page.getByRole("button", { name: "Comparar investimentos", exact: true });
    await opener.click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toContainText("No CDI, seria R$ 89.951,79.");
    await expect(dialog).toContainText("Guardado, corrigido pela inflação");
    await expect(dialog).toContainText("81.103,54");
    await expect(dialog).toContainText("setembro de 2026");
    await expect(dialog).toContainText("4,5% · aproximado");
    await expect(dialog).toContainText("30/06");
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
    if (info.project.name === "celular") for (const element of await dialog.getByRole("button").all()) {
      const box = await element.boundingBox();
      expect(box!.width).toBeGreaterThanOrEqual(44);
      expect(box!.height).toBeGreaterThanOrEqual(44);
    }
    await page.screenshot({ path: info.outputPath(`comparacao-${theme}.png`), fullPage: true });
    await page.keyboard.press("Escape");
    await expect(opener).toBeFocused();
  });
}

test("comparação sem dados e falha de atualização", async ({ page }) => {
  await page.route("**/api/investments/benchmarks", route => route.fulfill({ json: { ...comparison, cdi_cents: null, ipca_cents: null, time_weighted_pct: null, estimated: true } }));
  await page.goto("/dinheiro/investimentos");
  await page.getByRole("button", { name: "Comparar investimentos", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("A comparação ainda está sem dado.");
  await expect(dialog).not.toContainText("R$ 0,00");
  await expect(dialog).toContainText("Leitura desatualizada");
});

test("fonte SGS em Ajustes mostra última leitura e permite desligar", async ({ page }) => {
  let enabled = true;
  await page.route("**/api/investments/benchmarks/settings", async route => {
    if (route.request().method() === "PATCH") enabled = route.request().postDataJSON().enabled;
    await route.fulfill({ json: { ...settings, enabled } });
  });
  await page.goto("/ajustes#cotacoes");
  const block = page.getByRole("region", { name: "CDI e inflação", exact: true });
  await expect(block).toContainText("Sem atualização desde 23/10");
  await expect(block).toContainText("setembro de 2026");
  await block.getByRole("button", { name: "Desligar CDI e inflação", exact: true }).click();
  await expect(block.getByRole("button", { name: "Ligar CDI e inflação", exact: true })).toBeVisible();
  expect(enabled).toBe(false);
});
