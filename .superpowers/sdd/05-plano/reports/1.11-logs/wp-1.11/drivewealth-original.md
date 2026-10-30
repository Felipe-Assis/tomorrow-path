# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: drivewealth.spec.ts >> revisão M3 muda a manchete na prévia, no fim e ao recomeçar
- Location: e2e\drivewealth.spec.ts:80:1

# Error details

```
Error: expect(locator).toBeFocused() failed

Locator:  getByRole('heading', { name: 'Extrato de setembro de 2026 da DriveWealth', level: 2 })
Expected: focused
Received: inactive
Timeout:  5000ms

Call log:
  - Expect "toBeFocused" getByRole('heading', { name: 'Extrato de setembro de 2026 da DriveWealth', level: 2 }) with timeout 5000ms
  - waiting for getByRole('heading', { name: 'Extrato de setembro de 2026 da DriveWealth', level: 2 })
    14 × locator resolved to <h2 tabindex="-1">Extrato de setembro de 2026 da DriveWealth</h2>
       - unexpected value "inactive"

```

```yaml
- heading "Extrato de setembro de 2026 da DriveWealth" [level=2]
```

# Test source

```ts
  1   | import AxeBuilder from "@axe-core/playwright";
  2   | import { test as httpFailureTest } from "@playwright/test";
  3   | import { test, expect } from "./fixtures";
  4   | import { portfolio, investmentSettings } from "./investimentos-data";
  5   | 
  6   | const asset = { name: "Imóveis Exemplo", symbol: "XRIT", kind: "acao", market: "eua", quote_currency: "USD", price_source: "drivewealth-extrato" };
  7   | const preview = {
  8   |   source: "drivewealth", month: "2026-09", parser_version: "drivewealth-v1", preview_sha256: "a".repeat(64),
  9   |   warnings: ["drivewealth_total_mismatch"], classifications_required: ["XRIT"],
  10  |   positions: [{ asset, as_of: "2026-09-30", quantity: "1025.12345678", value_native: "2409.04", value_cents: null }],
  11  |   movements: [
  12  |     { asset, posted_on: "2026-09-03", kind: "rendimento", native_amount: "3.00" },
  13  |     { asset, posted_on: "2026-09-03", kind: "imposto_retido", native_amount: "-0.90" },
  14  |     { asset, posted_on: "2026-09-26", kind: "rendimento", native_amount: "9.30" },
  15  |     { asset, posted_on: "2026-09-26", kind: "imposto_retido", native_amount: "-2.79" },
  16  |   ], prices: [], ending_value_cents: 250000, holdings_value_cents: 240904, difference_cents: 9096,
  17  |   net_dividends_native: "8.61", unknown_activities: [{ posted_on: "2026-09-03", activity_type: "BUY", native_amount: "-40.00" }],
  18  | };
  19  | 
  20  | test.beforeEach(async ({ page }) => {
  21  |   await page.route("**/api/settings", route => route.fulfill({ json: investmentSettings }));
  22  | });
  23  | 
  24  | // O Chromium emite console.error para o 409 esperado, que o guard geral recusa.
  25  | httpFailureTest("revisão M1 associa os erros aos tipos e à confirmação", async ({ page }) => {
  26  |   const consoleErrors: { text: string; url: string }[] = [];
  27  |   const pageErrors: string[] = [];
  28  |   page.on("console", message => { if (message.type() === "error") consoleErrors.push({ text: message.text(), url: message.location().url }); });
  29  |   page.on("pageerror", error => pageErrors.push(error.message));
  30  |   await page.route("**/api/money/accounts", route => route.fulfill({ json: [{ id: 1, name: "Inter EUA", kind: "investimento", custodian: "DriveWealth", currency: "USD", archived_at: null }] }));
  31  |   await page.route("**/api/investments/imports/drivewealth/preview?*", route => route.fulfill({ json: { ...preview, classifications_required: ["XRIT", "BRK.B"] } }));
  32  |   await page.route("**/api/investments/imports/drivewealth/confirm?*", route => route.fulfill({ status: 409, json: { code: "drivewealth_preview_changed", message: "O extrato mudou. Leia o PDF de novo." } }));
  33  |   await page.goto("/dinheiro/importar");
  34  |   await page.getByRole("radio", { name: /Extrato mensal da DriveWealth/ }).check();
  35  |   await page.getByLabel("Arquivo PDF").setInputFiles({ name: "sintetico.pdf", mimeType: "application/pdf", buffer: Buffer.from("sintetico") });
  36  |   await page.getByRole("button", { name: "Ver a prévia", exact: true }).click();
  37  |   await page.getByRole("button", { name: "Importar o extrato", exact: true }).click();
  38  |   const type = page.getByLabel("Tipo de XRIT", { exact: true });
  39  |   await expect(type).toBeFocused();
  40  |   for (const symbol of ["XRIT", "BRK.B"]) {
  41  |     const field = page.getByLabel(`Tipo de ${symbol}`, { exact: true });
  42  |     await expect(field).toHaveAttribute("aria-invalid", "true");
  43  |     await expect(field).toHaveAccessibleDescription("Informe o tipo deste investimento, incluindo se é REIT.");
  44  |     await expect(field.locator("..").locator(".field__error")).toBeVisible();
  45  |     await field.selectOption("reit");
  46  |     await expect(field).not.toHaveAttribute("aria-invalid", "true");
  47  |   }
  48  |   await page.getByRole("button", { name: "Importar o extrato", exact: true }).click();
  49  |   const difference = page.getByLabel(/Conferi a diferença/);
  50  |   await expect(difference).toBeFocused();
  51  |   await expect(difference).toHaveAttribute("aria-invalid", "true");
  52  |   await expect(difference).toHaveAccessibleDescription("Confira a diferença entre o resumo e as posições antes de importar.");
  53  |   await expect(difference.locator("../..").locator(".field__error")).toBeVisible();
  54  |   await difference.check();
  55  |   await expect(difference).not.toHaveAttribute("aria-invalid", "true");
  56  |   await expect(page.getByRole("alert")).toHaveCount(0);
  57  |   await page.getByRole("button", { name: "Importar o extrato", exact: true }).click();
  58  |   await expect(page.getByRole("alert")).toHaveText("O extrato mudou. Leia o PDF de novo.");
  59  |   await expect(type).toHaveValue("reit");
  60  |   await expect(difference).toBeChecked();
  61  |   expect(pageErrors).toEqual([]);
  62  |   expect(consoleErrors).toHaveLength(1);
  63  |   expect(consoleErrors[0].text).toContain("409");
  64  |   expect(new URL(consoleErrors[0].url).pathname).toBe("/api/investments/imports/drivewealth/confirm");
  65  | });
  66  | 
  67  | test("revisão M2 abre DriveWealth pelo único botão de Investimentos", async ({ page }) => {
  68  |   await page.route("**/api/investments/overview*", route => route.fulfill({ json: portfolio() }));
  69  |   await page.route("**/api/money/accounts", route => route.fulfill({ json: [{ id: 1, name: "Inter EUA", kind: "investimento", custodian: "DriveWealth", currency: "USD", archived_at: null }] }));
  70  |   await page.goto("/dinheiro/investimentos");
  71  |   const link = page.getByRole("link", { name: "Importar extrato mensal", exact: true });
  72  |   await expect(link).toHaveCount(1);
  73  |   await expect(page.getByRole("button", { name: "Informar custo inicial", exact: true })).toBeVisible();
  74  |   await link.click();
  75  |   await expect(page).toHaveURL(/\/dinheiro\/importar\?origem=drivewealth$/);
  76  |   await expect(page.getByRole("radio", { name: /Extrato mensal da DriveWealth/ })).toBeChecked();
  77  |   await expect(page.getByLabel("Arquivo PDF")).toBeVisible();
  78  | });
  79  | 
  80  | test("revisão M3 muda a manchete na prévia, no fim e ao recomeçar", async ({ page }) => {
  81  |   await page.route("**/api/money/accounts", route => route.fulfill({ json: [{ id: 1, name: "Inter EUA", kind: "investimento", custodian: "DriveWealth", currency: "USD", archived_at: null }] }));
  82  |   await page.route("**/api/investments/imports/drivewealth/preview?*", route => route.fulfill({ json: preview }));
  83  |   await page.route("**/api/investments/imports/drivewealth/confirm?*", route => route.fulfill({ json: { positions: 1, movements: 4, prices: 1, assets_created: 1 } }));
  84  |   await page.goto("/dinheiro/importar");
  85  |   await page.getByRole("radio", { name: /Extrato mensal da DriveWealth/ }).check();
  86  |   const headline = page.getByRole("heading", { level: 1 });
  87  |   await expect(headline).toHaveText("O extrato da DriveWealth entra por aqui.");
  88  |   await expect(page.getByRole("heading", { level: 2, name: "Escolher o PDF do mês" })).toBeVisible();
  89  |   await page.getByLabel("Arquivo PDF").setInputFiles({ name: "sintetico.pdf", mimeType: "application/pdf", buffer: Buffer.from("sintetico") });
  90  |   await page.getByRole("button", { name: "Ver a prévia", exact: true }).click();
  91  |   await expect(headline).toHaveText("Confira o extrato de setembro de 2026 da DriveWealth.");
> 92  |   await expect(page.getByRole("heading", { level: 2, name: "Extrato de setembro de 2026 da DriveWealth" })).toBeFocused();
      |                                                                                                             ^ Error: expect(locator).toBeFocused() failed
  93  |   await page.getByLabel("Tipo de XRIT").selectOption("reit");
  94  |   await page.getByLabel(/Conferi a diferença/).check();
  95  |   await page.getByRole("button", { name: "Importar o extrato", exact: true }).click();
  96  |   await expect(headline).toHaveText("O extrato de setembro de 2026 da DriveWealth entrou.");
  97  |   await expect(page.getByText("1 posição e 2 dividendos de setembro de 2026 importados.", { exact: true })).toBeVisible();
  98  |   await page.getByRole("button", { name: "Importar outro extrato", exact: true }).click();
  99  |   await expect(headline).toHaveText("O extrato da DriveWealth entra por aqui.");
  100 | });
  101 | 
  102 | test("revisão M3 mostra a ação de cadastro sem repetir a manchete", async ({ page }) => {
  103 |   await page.route("**/api/money/accounts", route => route.fulfill({ json: [] }));
  104 |   await page.goto("/dinheiro/importar");
  105 |   await page.getByRole("radio", { name: /Extrato mensal da DriveWealth/ }).check();
  106 |   await expect(page.getByRole("heading", { level: 1 })).toHaveText("O extrato da DriveWealth entra por aqui.");
  107 |   await expect(page.getByRole("heading", { level: 2, name: "Cadastrar a conta do Inter em dólar" })).toBeVisible();
  108 | });
  109 | 
  110 | for (const theme of ["light", "dark"] as const) {
  111 |   test(`prévia exige REIT e confirmação da diferença no tema ${theme}`, async ({ page }, testInfo) => {
  112 |     let writes = 0;
  113 |     await page.route("**/api/settings", route => route.fulfill({ json: { ...investmentSettings, theme } }));
  114 |     await page.route("**/api/money/accounts", route => route.fulfill({ json: [{ id: 1, name: "Inter EUA", kind: "investimento", custodian: "DriveWealth", currency: "USD", archived_at: null }] }));
  115 |     await page.route("**/api/investments/imports/drivewealth/preview?*", route => route.fulfill({ json: preview }));
  116 |     await page.route("**/api/investments/imports/drivewealth/confirm?*", route => {
  117 |       const query = new URL(route.request().url()).searchParams;
  118 |       expect(JSON.parse(query.get("classifications")!)).toEqual({ XRIT: "reit" });
  119 |       expect(query.get("difference_confirmed")).toBe("true");
  120 |       writes += 1;
  121 |       return route.fulfill({ json: { positions: 1, movements: 0, prices: 1, assets_created: 1 } });
  122 |     });
  123 |     await page.goto("/dinheiro/importar");
  124 |     await page.getByRole("radio", { name: /Extrato mensal da DriveWealth/ }).check();
  125 |     await page.getByLabel("Arquivo PDF").setInputFiles({ name: "sintetico.pdf", mimeType: "application/pdf", buffer: Buffer.from("sintetico") });
  126 |     await page.getByRole("button", { name: "Ver a prévia", exact: true }).click();
  127 |     await expect(page.getByText("US$", { exact: false }).first()).toBeVisible();
  128 |     await expect(page.getByText(/8,61/)).toBeVisible();
  129 |     await page.getByText("Dividendos e imposto retido", { exact: true }).click();
  130 |     await expect(page.getByText(/Imposto retido.*−US\$\s0,90/)).toBeVisible();
  131 |     await expect(page.getByText(/Compra \(BUY\).*não.*importad/)).toBeVisible();
  132 |     await page.getByRole("button", { name: "Importar o extrato", exact: true }).click();
  133 |     expect(writes).toBe(0);
  134 |     await page.getByLabel("Tipo de XRIT").selectOption("reit");
  135 |     await page.getByRole("button", { name: "Importar o extrato", exact: true }).click();
  136 |     expect(writes).toBe(0);
  137 |     await page.getByLabel(/Conferi a diferença/).check();
  138 |     expect((await new AxeBuilder({ page }).analyze()).violations.filter(v => ["serious", "critical"].includes(v.impact ?? ""))).toEqual([]);
  139 |     expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  140 |     if (testInfo.project.name === "celular") {
  141 |       const small = await page.locator("main input, main select, main button, main a, main summary").evaluateAll(nodes => nodes.filter(node => { const box = node.getBoundingClientRect(); return box.width > 0 && box.height > 0 && (box.width < 44 || box.height < 44); }).map(node => node.tagName));
  142 |       expect(small).toEqual([]);
  143 |     }
  144 |     await page.screenshot({ path: testInfo.outputPath(`drivewealth-${theme}.png`), fullPage: true });
  145 |     await page.getByRole("button", { name: "Importar o extrato", exact: true }).click();
  146 |     await expect(page.getByText("Extrato importado.", { exact: true })).toBeVisible();
  147 |     expect(writes).toBe(1);
  148 |     expect(await page.evaluate(() => Object.keys(localStorage).filter(key => /drivewealth|reit|saldo|carteira/i.test(key)))).toEqual([]);
  149 |   });
  150 | }
  151 | 
  152 | for (const theme of ["light", "dark"] as const) {
  153 | test(`custo inicial valida, grava como estimado e devolve foco no tema ${theme}`, async ({ page }, testInfo) => {
  154 |   await page.route("**/api/settings", route => route.fulfill({ json: { ...investmentSettings, theme } }));
  155 |   await page.route("**/api/investments/overview*", route => route.fulfill({ json: portfolio() }));
  156 |   const writes: unknown[] = [];
  157 |   await page.route("**/api/investments/imports/drivewealth/initial-cost", route => {
  158 |     writes.push(route.request().postDataJSON());
  159 |     return route.fulfill({ json: {} });
  160 |   });
  161 |   await page.goto("/dinheiro/investimentos");
  162 |   const open = page.getByRole("button", { name: "Informar custo inicial", exact: true });
  163 |   await open.click();
  164 |   await page.getByLabel("Custo em dólar").fill("1.x");
  165 |   await page.getByRole("button", { name: "Salvar custo inicial", exact: true }).click();
  166 |   await expect(page.getByLabel("Custo em dólar")).toHaveAttribute("aria-invalid", "true");
  167 |   expect(writes).toEqual([]);
  168 |   await page.getByLabel("Custo em dólar").fill("1.000,01");
  169 |   await page.getByLabel("Data da migração").fill("2025-07-15");
  170 |   await page.getByLabel("PTAX de compra do relatório").fill("5,0377");
  171 |   await page.getByLabel("Data da PTAX").fill("2025-07-15");
  172 |   expect((await new AxeBuilder({ page }).analyze()).violations.filter(v => ["serious", "critical"].includes(v.impact ?? ""))).toEqual([]);
  173 |   await page.screenshot({ path: testInfo.outputPath("custo-inicial.png"), fullPage: true });
  174 |   await page.getByRole("button", { name: "Salvar custo inicial", exact: true }).click();
  175 |   await expect(page.getByRole("dialog")).not.toBeVisible();
  176 |   await expect(open).toBeFocused();
  177 |   expect(writes).toEqual([{ account_id: 2, asset_id: 7, posted_on: "2025-07-15", native_amount: "1000.01", fx_rate: "5.0377", fx_date: "2025-07-15" }]);
  178 | });
  179 | }
  180 | 
  181 | test("diferença negativa menor que um dólar preserva o sinal", async ({ page }) => {
  182 |   await page.route("**/api/money/accounts", route => route.fulfill({ json: [{ id: 1, name: "Inter EUA", kind: "investimento", custodian: "DriveWealth", currency: "USD", archived_at: null }] }));
  183 |   await page.route("**/api/investments/imports/drivewealth/preview?*", route => route.fulfill({ json: { ...preview, ending_value_cents: 240814, difference_cents: -90 } }));
  184 |   await page.goto("/dinheiro/importar");
  185 |   await page.getByRole("radio", { name: /Extrato mensal da DriveWealth/ }).check();
  186 |   await page.getByLabel("Arquivo PDF").setInputFiles({ name: "sintetico.pdf", mimeType: "application/pdf", buffer: Buffer.from("sintetico") });
  187 |   await page.getByRole("button", { name: "Ver a prévia", exact: true }).click();
  188 |   await expect(page.locator("dl div").filter({ has: page.getByText("Diferença", { exact: true }) })).toContainText("−US$\u00a00,90");
  189 | });
  190 | 
```