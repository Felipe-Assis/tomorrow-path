import path from "node:path";
import AxeBuilder from "@axe-core/playwright";
import { test as httpFailureTest, type Page, type TestInfo } from "@playwright/test";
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

const LOST_TEXT = "Não foi possível confirmar a importação de sintetico.pdf na conta Inter EUA (setembro de 2026), enviada em 24/10/2026 às 14:32. Ela pode já ter entrado. A prévia listou 1 posição e 2 dividendos. Antes de repetir, confira a data e o valor das posições em Investimentos.";
const EFFECT = "Só retira este aviso, sem mudar a carteira.";

const ACCOUNT = { id: 1, name: "Inter EUA", kind: "investimento", custodian: "DriveWealth", currency: "USD", archived_at: null };

/** Abre a prévia e perde a primeira confirmação, depois de `beforeLoss`. O corpo `null` é ilegível para o app e não gera console.error. */
async function openExtract(page: Page, beforeLoss = async () => {}) {
  const sent: URLSearchParams[] = [];
  await page.clock.setFixedTime(new Date("2026-10-24T17:32:00Z"));
  await page.route("**/api/investments/overview*", route => route.fulfill({ json: portfolio() }));
  await page.route("**/api/money/accounts", route => route.fulfill({ json: [{ id: 1, name: "Inter EUA", kind: "investimento", custodian: "DriveWealth", currency: "USD", archived_at: null }] }));
  await page.route("**/api/investments/imports/drivewealth/preview?*", route => route.fulfill({ json: preview }));
  await page.route("**/api/investments/imports/drivewealth/confirm?*", async route => {
    sent.push(new URL(route.request().url()).searchParams);
    if (sent.length === 1) await beforeLoss();
    return route.fulfill({ json: sent.length === 1 ? null : { positions: 1, movements: 4, prices: 1, assets_created: 1 } });
  });
  await page.goto("/dinheiro/importar?origem=drivewealth");
  await page.getByLabel("Arquivo PDF").setInputFiles({ name: "sintetico.pdf", mimeType: "application/pdf", buffer: Buffer.from("sintetico") });
  await page.getByRole("button", { name: "Ver a prévia", exact: true }).click();
  await expect(page.getByLabel("Tipo de XRIT")).toBeVisible();
  return sent;
}
async function loseConfirm(page: Page, beforeLoss?: () => Promise<void>) {
  const sent = await openExtract(page, beforeLoss);
  await page.getByLabel("Tipo de XRIT").selectOption("reit");
  await page.getByLabel(/Conferi a diferença/).check();
  await page.getByRole("button", { name: "Importar o extrato", exact: true }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Não foi possível confirmar" })).toHaveText(LOST_TEXT);
  return sent;
}
/** Capturas para revisão, só com TOMORROW_PATH_E2E_SHOTS. */
async function shot(page: Page, info: TestInfo, name: string) {
  const folder = process.env.TOMORROW_PATH_E2E_SHOTS;
  if (folder) await page.screenshot({ path: path.join(folder, `${name}-${info.project.name}.png`), fullPage: true });
}

test("envio da DriveWealth sem resposta sai da prévia, guarda a escolha e só repete com nova conferência", async ({ page }, info) => {
  const sent = await loseConfirm(page);
  await expect(page.getByRole("heading", { level: 2, name: "Escolher o PDF do mês" })).toBeFocused();
  await expect(page.getByRole("button", { name: "Importar o extrato", exact: true })).toHaveCount(0);
  await expect(page.getByLabel("Arquivo PDF")).toHaveAccessibleDescription("Arquivo escolhido: sintetico.pdf");
  await expect(page.getByRole("button", { name: "Já conferi este envio" })).toHaveAccessibleDescription(`${LOST_TEXT} ${EFFECT}`);
  await expect(page.getByRole("radio", { name: /Extrato mensal da DriveWealth/ })).toHaveAccessibleName(/· 1 envio sem confirmação$/);
  if (info.project.name === "celular") await page.setViewportSize({ width: 320, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  expect((await new AxeBuilder({ page }).analyze()).violations.filter(v => ["serious", "critical"].includes(v.impact ?? ""))).toEqual([]);
  await shot(page, info, "drivewealth-sem-confirmacao");
  expect(sent).toHaveLength(1);
  await page.getByRole("button", { name: "Ver a prévia", exact: true }).click();
  // O tipo informado continua; a diferença precisa ser conferida de novo.
  await expect(page.getByLabel("Tipo de XRIT")).toHaveValue("reit");
  await expect(page.getByLabel(/Conferi a diferença/)).not.toBeChecked();
  await page.getByRole("button", { name: "Importar o extrato", exact: true }).click();
  expect(sent).toHaveLength(1);
  await page.getByLabel(/Conferi a diferença/).check();
  await page.getByRole("button", { name: "Importar o extrato", exact: true }).click();
  await expect(page.getByRole("heading", { level: 2, name: "Extrato importado." })).toBeFocused();
  await expect(page.getByRole("alert")).toHaveCount(0);
  expect(sent).toHaveLength(2);
});

test("aviso da DriveWealth continua ao voltar de Investimentos e só sai com a conferência", async ({ page }) => {
  const sent = await loseConfirm(page);
  await page.getByRole("link", { name: "Ver investimentos", exact: true }).click();
  await expect(page.locator(".headline__sub")).toContainText("88.684,72");
  await page.goBack();
  await expect(page.getByRole("alert")).toHaveText(LOST_TEXT);
  await expect(page.getByText(/^Arquivo escolhido:/)).toHaveCount(0);
  expect(await page.evaluate(() => JSON.stringify([{ ...localStorage }, { ...sessionStorage }]))).not.toMatch(/sintetico|Inter EUA/);
  await page.getByRole("button", { name: "Já conferi este envio" }).click();
  await expect(page.getByRole("alert")).toHaveCount(0);
  await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
  await expect(page.getByRole("link", { name: "Ver investimentos", exact: true })).toHaveCount(0);
  expect(sent).toHaveLength(1);
});

const gone = (others: boolean) => `A conta Inter EUA não está mais disponível para importar.${others ? " Escolha outra conta e confira uma nova prévia." : ""}`;

/** Arquiva a conta do extrato em outra aba. Voltar a esta faz o React Query ler as contas de novo. */
async function archiveElsewhere(page: Page, others: boolean) {
  await page.route("**/api/money/accounts", route => route.fulfill({ json: [{ ...ACCOUNT, archived_at: "2026-10-24T17:31:00Z" }, ...(others ? [{ ...ACCOUNT, id: 2, name: "Inter EUA 2" }] : [])] }));
  const reread = page.waitForResponse("**/api/money/accounts");
  await page.evaluate(() => window.dispatchEvent(new Event("visibilitychange")));
  await (await reread).finished();
}

for (const others of [true, false]) {
  const left = others ? "resta outra conta" : "não resta conta";
  test(`conta da DriveWealth arquivada com a prévia aberta descarta a prévia quando ${left}`, async ({ page }, info) => {
    const sent = await openExtract(page);
    await page.getByLabel("Tipo de XRIT").selectOption("reit");
    await archiveElsewhere(page, others);
    await expect(page.getByRole("alert")).toHaveText(gone(others));
    await expect(page.getByRole("button", { name: "Importar o extrato", exact: true })).toHaveCount(0);
    await expect(page.getByRole("heading", { level: 2, name: others ? "Escolher o PDF do mês" : "Cadastrar a conta do Inter em dólar" })).toBeFocused();
    if (info.project.name === "celular") await page.setViewportSize({ width: 320, height: 844 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
    await shot(page, info, `drivewealth-conta-arquivada-${others ? "outra" : "nenhuma"}`);
    if (others) {
      // Mesmo com uma só conta na lista, ela precisa ser escolhida.
      const account = page.getByLabel("Conta", { exact: true });
      await expect(account).toHaveValue("");
      await expect(page.getByText("Arquivo escolhido: sintetico.pdf", { exact: true })).toBeVisible();
      await page.getByRole("button", { name: "Ver a prévia", exact: true }).click();
      await expect(account).toBeFocused();
      await expect(account).toHaveAccessibleDescription("Escolha a conta.");
      // Outro PDF escolhido antes da conta: o campo é recriado, e o nome em uso continua à vista.
      await page.getByLabel("Arquivo PDF").setInputFiles({ name: "outro.pdf", mimeType: "application/pdf", buffer: Buffer.from("outro sintetico") });
      await account.selectOption({ label: "Inter EUA 2" });
      await expect(page.getByText(/^Arquivo escolhido:/)).toHaveText("Arquivo escolhido: outro.pdf");
      await expect(page.getByRole("alert")).toHaveCount(0);
      const read = page.waitForRequest("**/api/investments/imports/drivewealth/preview?*");
      await page.getByRole("button", { name: "Ver a prévia", exact: true }).click();
      expect(new URL((await read).url()).searchParams.get("account_id")).toBe("2");
      await expect(page.getByRole("button", { name: "Importar o extrato", exact: true })).toBeVisible();
      // O tipo informado era do PDF anterior.
      await expect(page.getByLabel("Tipo de XRIT")).toHaveValue("");
    } else await expect(page.getByRole("link", { name: "Ver contas", exact: true })).toBeVisible();
    expect(sent).toHaveLength(0);
  });

  test(`resposta perdida com a conta da DriveWealth arquivada durante o envio mantém o aviso quando ${left}`, async ({ page }) => {
    // O loseConfirm confere o nome da conta no aviso.
    const sent = await loseConfirm(page, async () => {
      await archiveElsewhere(page, others);
      // Sem a resposta, a prévia enviada continua na tela.
      await expect(page.getByRole("button", { name: "Importando…", exact: true })).toBeVisible();
    });
    await expect(page.getByRole("alert")).toHaveText([gone(others), LOST_TEXT]);
    await page.getByRole("button", { name: "Já conferi este envio" }).click();
    await expect(page.getByRole("alert")).toHaveText([gone(others)]);
    expect(sent.map(query => query.get("account_id"))).toEqual(["1"]);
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
