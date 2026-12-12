import AxeBuilder from "@axe-core/playwright";
import { test as httpFailureTest } from "@playwright/test";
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

// O Chromium emite console.error para o 409 esperado, que o guard geral recusa.
httpFailureTest("revisão M1 associa os erros aos tipos e à confirmação", async ({ page }) => {
  const consoleErrors: { text: string; url: string }[] = [];
  const pageErrors: string[] = [];
  page.on("console", message => { if (message.type() === "error") consoleErrors.push({ text: message.text(), url: message.location().url }); });
  page.on("pageerror", error => pageErrors.push(error.message));
  await page.route("**/api/money/accounts", route => route.fulfill({ json: [{ id: 1, name: "Inter EUA", kind: "investimento", custodian: "DriveWealth", currency: "USD", archived_at: null }] }));
  await page.route("**/api/investments/imports/drivewealth/preview?*", route => route.fulfill({ json: { ...preview, classifications_required: ["XRIT", "BRK.B"] } }));
  await page.route("**/api/investments/imports/drivewealth/confirm?*", route => route.fulfill({ status: 409, json: { code: "drivewealth_preview_changed", message: "O extrato mudou. Leia o PDF de novo." } }));
  await page.goto("/dinheiro/importar");
  await page.getByRole("radio", { name: /Extrato mensal da DriveWealth/ }).check();
  await page.getByLabel("Arquivo PDF").setInputFiles({ name: "sintetico.pdf", mimeType: "application/pdf", buffer: Buffer.from("sintetico") });
  await page.getByRole("button", { name: "Ver a prévia", exact: true }).click();
  await page.getByRole("button", { name: "Importar o extrato", exact: true }).click();
  const type = page.getByLabel("Tipo de XRIT", { exact: true });
  await expect(type).toBeFocused();
  for (const symbol of ["XRIT", "BRK.B"]) {
    const field = page.getByLabel(`Tipo de ${symbol}`, { exact: true });
    await expect(field).toHaveAttribute("aria-invalid", "true");
    await expect(field).toHaveAccessibleDescription("Informe o tipo deste investimento, incluindo se é REIT.");
    await expect(field.locator("..").locator(".field__error")).toBeVisible();
    await field.selectOption("reit");
    await expect(field).not.toHaveAttribute("aria-invalid", "true");
  }
  await page.getByRole("button", { name: "Importar o extrato", exact: true }).click();
  const difference = page.getByLabel(/Conferi a diferença/);
  await expect(difference).toBeFocused();
  await expect(difference).toHaveAttribute("aria-invalid", "true");
  await expect(difference).toHaveAccessibleDescription("Confira a diferença entre o resumo e as posições antes de importar.");
  await expect(difference.locator("../..").locator(".field__error")).toBeVisible();
  await difference.check();
  await expect(difference).not.toHaveAttribute("aria-invalid", "true");
  await expect(page.getByRole("alert")).toHaveCount(0);
  await page.getByRole("button", { name: "Importar o extrato", exact: true }).click();
  await expect(page.getByRole("alert")).toHaveText("O extrato mudou. Leia o PDF de novo.");
  await expect(type).toHaveValue("reit");
  await expect(difference).toBeChecked();
  expect(pageErrors).toEqual([]);
  expect(consoleErrors).toHaveLength(1);
  expect(consoleErrors[0].text).toContain("409");
  expect(new URL(consoleErrors[0].url).pathname).toBe("/api/investments/imports/drivewealth/confirm");
});

test("revisão M2 abre DriveWealth pelo único botão de Investimentos", async ({ page }) => {
  await page.route("**/api/investments/overview*", route => route.fulfill({ json: portfolio() }));
  await page.route("**/api/money/accounts", route => route.fulfill({ json: [{ id: 1, name: "Inter EUA", kind: "investimento", custodian: "DriveWealth", currency: "USD", archived_at: null }] }));
  await page.goto("/dinheiro/investimentos");
  const link = page.getByRole("link", { name: "Importar extrato mensal", exact: true });
  await expect(link).toHaveCount(1);
  await expect(page.getByRole("button", { name: "Informar custo inicial", exact: true })).toBeVisible();
  await link.click();
  await expect(page).toHaveURL(/\/dinheiro\/importar\?origem=drivewealth$/);
  await expect(page.getByRole("radio", { name: /Extrato mensal da DriveWealth/ })).toBeChecked();
  await expect(page.getByLabel("Arquivo PDF")).toBeVisible();
});

test("revisão M3 muda a manchete na prévia, no fim e ao recomeçar", async ({ page }) => {
  await page.route("**/api/money/accounts", route => route.fulfill({ json: [{ id: 1, name: "Inter EUA", kind: "investimento", custodian: "DriveWealth", currency: "USD", archived_at: null }] }));
  await page.route("**/api/investments/imports/drivewealth/preview?*", route => route.fulfill({ json: preview }));
  await page.route("**/api/investments/imports/drivewealth/confirm?*", route => route.fulfill({ json: { positions: 1, movements: 4, prices: 1, assets_created: 1 } }));
  await page.goto("/dinheiro/importar");
  const source = page.getByRole("radio", { name: /Extrato mensal da DriveWealth/ });
  await source.press("Space");
  const headline = page.getByRole("heading", { level: 1 });
  await expect(headline).toHaveText("O extrato da DriveWealth entra por aqui.");
  await expect(source).toBeFocused();
  await expect(page.getByRole("heading", { level: 2, name: "Escolher o PDF do mês" })).toBeVisible();
  await page.getByLabel("Arquivo PDF").setInputFiles({ name: "sintetico.pdf", mimeType: "application/pdf", buffer: Buffer.from("sintetico") });
  await page.getByRole("button", { name: "Ver a prévia", exact: true }).click();
  await expect(headline).toHaveText("Confira o extrato de setembro de 2026 da DriveWealth.");
  await expect(page.getByRole("heading", { level: 2, name: "Extrato de setembro de 2026 da DriveWealth" })).toBeFocused();
  await page.getByLabel("Tipo de XRIT").selectOption("reit");
  await page.getByLabel(/Conferi a diferença/).check();
  // O resultado já está disponível enquanto as preferências são recarregadas em segundo plano.
  let finishReload = () => {};
  const pending = new Promise<void>(resolve => { finishReload = resolve; });
  await page.route("**/api/settings", async route => { await pending; await route.fallback(); });
  try {
    await page.getByRole("button", { name: "Importar o extrato", exact: true }).click();
    await expect(headline).toHaveText("O extrato de setembro de 2026 da DriveWealth entrou.");
    await expect(page.getByRole("heading", { level: 2, name: "Extrato importado." })).toBeFocused();
  } finally {
    finishReload();
  }
  await expect(page.getByText("1 posição e 2 dividendos de setembro de 2026 importados.", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Importar outro extrato", exact: true }).click();
  await expect(headline).toHaveText("O extrato da DriveWealth entra por aqui.");
  await expect(page.getByRole("heading", { level: 2, name: "Escolher o PDF do mês" })).toBeFocused();
});

test("revisão M3 mostra a ação de cadastro sem repetir a manchete", async ({ page }) => {
  await page.route("**/api/money/accounts", route => route.fulfill({ json: [] }));
  await page.goto("/dinheiro/importar");
  await page.getByRole("radio", { name: /Extrato mensal da DriveWealth/ }).check();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("O extrato da DriveWealth entra por aqui.");
  await expect(page.getByRole("heading", { level: 2, name: "Cadastrar a conta do Inter em dólar" })).toBeVisible();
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
    await expect(page.getByText(/Imposto retido.*−US\$\s0,90/)).toBeVisible();
    await expect(page.getByText(/Compra \(BUY\).*não.*importad/)).toBeVisible();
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
  await expect(page.locator("dl div").filter({ has: page.getByText("Diferença", { exact: true }) })).toContainText("−US$\u00a00,90");
});
