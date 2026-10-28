import AxeBuilder from "@axe-core/playwright";
import { test, expect } from "./fixtures";
import { portfolio, investmentSettings } from "./investimentos-data";

const asset = { name: "Imóveis Exemplo", symbol: "XRIT", kind: "acao", market: "eua", quote_currency: "USD", price_source: "drivewealth-extrato" };
const preview = {
  source: "drivewealth", month: "2026-09", parser_version: "drivewealth-v1", preview_sha256: "a".repeat(64),
  warnings: ["drivewealth_total_mismatch"], classifications_required: ["XRIT"],
  positions: [{ asset, as_of: "2026-09-30", quantity: "1025.12345678", value_native: "2409.04", value_cents: null }],
  movements: [
    { asset, posted_on: "2026-09-03", kind: "rendimento", native_amount: "3.00" },
    { asset, posted_on: "2026-09-03", kind: "imposto_retido", native_amount: "-0.90" },
    { asset, posted_on: "2026-09-26", kind: "rendimento", native_amount: "9.30" },
    { asset, posted_on: "2026-09-26", kind: "imposto_retido", native_amount: "-2.79" },
  ], prices: [], ending_value_cents: 250000, holdings_value_cents: 240904, difference_cents: 9096,
  net_dividends_native: "8.61", unknown_activities: [{ posted_on: "2026-09-03", activity_type: "BUY", native_amount: "-40.00" }],
};

test.beforeEach(async ({ page }) => {
  await page.route("**/api/settings", route => route.fulfill({ json: investmentSettings }));
});

for (const theme of ["light", "dark"] as const) {
  test(`prévia exige REIT e confirmação da diferença no tema ${theme}`, async ({ page }, testInfo) => {
    let writes = 0;
    await page.route("**/api/settings", route => route.fulfill({ json: { ...investmentSettings, theme } }));
    await page.route("**/api/money/accounts", route => route.fulfill({ json: [{ id: 1, name: "Inter EUA", kind: "investimento", custodian: "DriveWealth", currency: "USD", archived_at: null }] }));
    await page.route("**/api/investments/imports/drivewealth/preview?*", route => route.fulfill({ json: preview }));
    await page.route("**/api/investments/imports/drivewealth/confirm?*", route => {
      const query = new URL(route.request().url()).searchParams;
      expect(JSON.parse(query.get("classifications")!)).toEqual({ XRIT: "reit" });
      expect(query.get("difference_confirmed")).toBe("true");
      writes += 1;
      return route.fulfill({ json: { positions: 1, movements: 0, prices: 1, assets_created: 1 } });
    });
    await page.goto("/dinheiro/importar");
    await page.getByRole("radio", { name: /Extrato mensal da DriveWealth/ }).check();
    await page.getByLabel("Arquivo PDF").setInputFiles({ name: "sintetico.pdf", mimeType: "application/pdf", buffer: Buffer.from("sintetico") });
    await page.getByRole("button", { name: "Ver a prévia", exact: true }).click();
    await expect(page.getByText("US$", { exact: false }).first()).toBeVisible();
    await expect(page.getByText(/8,61/)).toBeVisible();
    await page.getByText("Dividendos e imposto retido", { exact: true }).click();
    await expect(page.getByText(/Imposto retido.*-0,90/)).toBeVisible();
    await expect(page.getByText(/BUY.*não.*importad/)).toBeVisible();
    await page.getByRole("button", { name: "Importar o extrato", exact: true }).click();
    expect(writes).toBe(0);
    await page.getByLabel("Tipo de XRIT").selectOption("reit");
    await page.getByRole("button", { name: "Importar o extrato", exact: true }).click();
    expect(writes).toBe(0);
    await page.getByLabel(/Conferi a diferença/).check();
    expect((await new AxeBuilder({ page }).analyze()).violations.filter(v => ["serious", "critical"].includes(v.impact ?? ""))).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
    if (testInfo.project.name === "celular") {
      const small = await page.locator("main input, main select, main button, main a, main summary").evaluateAll(nodes => nodes.filter(node => { const box = node.getBoundingClientRect(); return box.width > 0 && box.height > 0 && (box.width < 44 || box.height < 44); }).map(node => node.tagName));
      expect(small).toEqual([]);
    }
    await page.screenshot({ path: testInfo.outputPath(`drivewealth-${theme}.png`), fullPage: true });
    await page.getByRole("button", { name: "Importar o extrato", exact: true }).click();
    await expect(page.getByText("Extrato importado.", { exact: true })).toBeVisible();
    expect(writes).toBe(1);
    expect(await page.evaluate(() => Object.keys(localStorage).filter(key => /drivewealth|reit|saldo|carteira/i.test(key)))).toEqual([]);
  });
}

for (const theme of ["light", "dark"] as const) {
test(`custo inicial valida, grava como estimado e devolve foco no tema ${theme}`, async ({ page }, testInfo) => {
  await page.route("**/api/settings", route => route.fulfill({ json: { ...investmentSettings, theme } }));
  await page.route("**/api/investments/overview*", route => route.fulfill({ json: portfolio() }));
  const writes: unknown[] = [];
  await page.route("**/api/investments/imports/drivewealth/initial-cost", route => {
    writes.push(route.request().postDataJSON());
    return route.fulfill({ json: {} });
  });
  await page.goto("/dinheiro/investimentos");
  const open = page.getByRole("button", { name: "Informar custo inicial", exact: true });
  await open.click();
  await page.getByLabel("Custo em dólar").fill("1.x");
  await page.getByRole("button", { name: "Salvar custo inicial", exact: true }).click();
  await expect(page.getByLabel("Custo em dólar")).toHaveAttribute("aria-invalid", "true");
  expect(writes).toEqual([]);
  await page.getByLabel("Custo em dólar").fill("1.000,01");
  await page.getByLabel("Data da migração").fill("2025-07-15");
  await page.getByLabel("PTAX de compra do relatório").fill("5,0377");
  await page.getByLabel("Data da PTAX").fill("2025-07-15");
  expect((await new AxeBuilder({ page }).analyze()).violations.filter(v => ["serious", "critical"].includes(v.impact ?? ""))).toEqual([]);
  await page.screenshot({ path: testInfo.outputPath("custo-inicial.png"), fullPage: true });
  await page.getByRole("button", { name: "Salvar custo inicial", exact: true }).click();
  await expect(page.getByRole("dialog")).not.toBeVisible();
  await expect(open).toBeFocused();
  expect(writes).toEqual([{ account_id: 2, asset_id: 7, posted_on: "2025-07-15", native_amount: "1000.01", fx_rate: "5.0377", fx_date: "2025-07-15" }]);
});
}

test("diferença negativa menor que um dólar preserva o sinal", async ({ page }) => {
  await page.route("**/api/money/accounts", route => route.fulfill({ json: [{ id: 1, name: "Inter EUA", kind: "investimento", custodian: "DriveWealth", currency: "USD", archived_at: null }] }));
  await page.route("**/api/investments/imports/drivewealth/preview?*", route => route.fulfill({ json: { ...preview, ending_value_cents: 240814, difference_cents: -90 } }));
  await page.goto("/dinheiro/importar");
  await page.getByRole("radio", { name: /Extrato mensal da DriveWealth/ }).check();
  await page.getByLabel("Arquivo PDF").setInputFiles({ name: "sintetico.pdf", mimeType: "application/pdf", buffer: Buffer.from("sintetico") });
  await page.getByRole("button", { name: "Ver a prévia", exact: true }).click();
  await expect(page.locator("dl div").filter({ has: page.getByText("Diferença", { exact: true }) })).toContainText("US$\u00a0-0,90");
});
