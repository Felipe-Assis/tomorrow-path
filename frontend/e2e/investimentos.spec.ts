import AxeBuilder from "@axe-core/playwright";
import { test, expect } from "./fixtures";
import { portfolio, investmentSettings } from "./investimentos-data";

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-10-24T11:40:00Z"));
  await page.route("**/api/settings", route => route.fulfill({ json: investmentSettings }));
  await page.route("**/api/investments/overview*", route => route.fulfill({ json: portfolio() }));
});

test("carteira do dia, fontes, reserva e staking separados", async ({ page }) => {
  await page.goto("/dinheiro/investimentos");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("O que você guardou já rendeu R$ 10.684,72.");
  await expect(page.locator(".headline__sub")).toContainText("88.684,72");
  await expect(page.locator(".headline__sub")).toContainText("78.000,00");
  const reserve = page.getByRole("region", { name: "Reserva de emergência", exact: true });
  await expect(reserve).toContainText("60.000,00");
  await expect(reserve).toContainText("Ainda não ligado a investimentos");
  await expect(page.getByRole("region", { name: "Cripto na OKX", exact: true })).toContainText("23,80");
  await expect(page.getByRole("region", { name: "Cripto na OKX", exact: true })).toContainText("214,60");
  await expect(page.getByText(/arquivo da B3, posição de 23\/10/).first()).toBeVisible();
  await expect(page.getByText(/à mão, 09\/09/).first()).toBeVisible();
  const text = await page.locator("main").innerText();
  expect(text).not.toMatch(/\b(aporte|rentabilidade|recomendação|rebalancear|IR|DARF|ranking|CDI|inflação)\b|cotação ao vivo/i);
  await page.getByText("Ver em tabela", { exact: true }).click();
  await expect(page.getByRole("table")).toContainText("65.800,00");
  await expect(page.getByRole("table")).toContainText("88.684,72");
});

for (const theme of ["light", "dark"] as const) {
  test(`acessibilidade, alvos e foco no tema ${theme}`, async ({ page }, info) => {
    await page.route("**/api/settings", route => route.fulfill({ json: { ...investmentSettings, theme } }));
    await page.goto("/dinheiro/investimentos");
    await expect(page.getByRole("button", { name: "Informar saldo", exact: true })).toBeVisible();
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
    for (const element of info.project.name === "celular" ? await page.locator("main button:visible, main a:visible, main summary:visible").all() : []) {
      const box = await element.boundingBox();
      expect(box!.width).toBeGreaterThanOrEqual(44);
      expect(box!.height).toBeGreaterThanOrEqual(44);
    }
    await page.screenshot({ path: `../tmp/investimentos-${info.project.name}-${theme}.png`, fullPage: true });
    const open = page.getByRole("button", { name: "Informar saldo", exact: true });
    await open.click();
    await expect(page.getByRole("dialog")).toBeVisible();
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    await page.keyboard.press("Escape");
    await expect(open).toBeFocused();
    const point = page.getByRole("button", { name: /Outubro de 2026/ });
    await point.focus();
    await page.keyboard.press("ArrowLeft");
    await page.keyboard.press("Enter");
    await expect(page.getByRole("dialog")).toContainText("Setembro de 2026");
    await page.keyboard.press("Escape");
    expect(await page.evaluate(() => document.activeElement?.tagName)).toBe("BUTTON");
  });
}

test("saldo em dólar valida, salva e devolve foco", async ({ page }) => {
  const writes: { path: string; body: unknown }[] = [];
  await page.route("**/api/investments/prices", async route => { writes.push({ path: "prices", body: route.request().postDataJSON() }); await route.fulfill({ json: {} }); });
  await page.route("**/api/investments/positions/manual", async route => { writes.push({ path: "position", body: route.request().postDataJSON() }); await route.fulfill({ json: {} }); });
  await page.goto("/dinheiro/investimentos");
  const open = page.getByRole("button", { name: "Informar saldo", exact: true });
  await open.click();
  await page.getByLabel("Saldo em dólar").fill("6.x");
  await page.getByRole("button", { name: "Salvar saldo", exact: true }).click();
  await expect(page.getByLabel("Saldo em dólar")).toHaveAttribute("aria-invalid", "true");
  expect(writes).toEqual([]);
  await page.getByLabel("Saldo em dólar").fill("2.486,30");
  await page.getByLabel("Data do saldo").fill("2026-10-24");
  await page.getByLabel("PTAX de venda").fill("5,0377");
  await page.getByLabel("Data da PTAX").fill("2026-10-23");
  await page.getByRole("button", { name: "Salvar saldo", exact: true }).click();
  await expect(page.getByRole("dialog")).not.toBeVisible();
  await expect(open).toBeFocused();
  expect(writes).toEqual([
    { path: "prices", body: { asset_id: 1, date: "2026-10-23", price: "5.0377", currency: "BRL", source: "manual" } },
    { path: "position", body: { account_id: 2, asset_id: 7, as_of: "2026-10-24", value_native: "2486.30" } },
  ]);
  expect(await page.evaluate(() => Object.keys(localStorage).filter(key => /invest|saldo|carteira/i.test(key)))).toEqual([]);
});

test("vazio e valores ausentes não inventam zero", async ({ page }) => {
  const data = portfolio();
  data.positions = []; data.summary.accounts = []; data.summary.total.vale_hoje_cents = null;
  await page.route("**/api/investments/overview*", route => route.fulfill({ json: data }));
  await page.goto("/dinheiro/investimentos");
  await expect(page.getByText("Nenhum investimento informado", { exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Importar arquivo", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Informar saldo", exact: true }).click();
  await expect(page.getByRole("dialog")).toContainText("Cadastre a conta internacional do Inter");
  await page.keyboard.press("Escape");
  data.positions = portfolio().positions; data.summary.accounts = portfolio().summary.accounts;
  data.summary.total.rendeu_cents = null;
  await page.reload();
  await expect(page.locator(".headline__sub")).toContainText("sem dado");
});

test("carregamento, falha e nova tentativa mantêm foco", async ({ page }) => {
  let release!: () => void;
  const barrier = new Promise<void>(resolve => { release = resolve; });
  // Resposta inválida simula falha de leitura sem produzir erro de transporte no console do Chromium.
  await page.route("**/api/investments/overview*", async route => { await barrier; await route.fulfill({ json: null }); });
  await page.goto("/dinheiro/investimentos");
  await expect(page.getByText("Carregando investimentos…", { exact: true })).toBeVisible();
  release();
  await expect(page.getByText("Não foi possível carregar os investimentos", { exact: true })).toBeVisible();
  await page.route("**/api/investments/overview*", route => route.fulfill({ json: portfolio() }));
  await page.getByRole("button", { name: "Atualizar investimentos", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("10.684,72");
  expect(await page.evaluate(() => document.activeElement === document.body)).toBe(false);
});

test("falha ao atualizar conserva os últimos números e suas datas", async ({ page }) => {
  await page.goto("/dinheiro/investimentos");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("10.684,72");
  await page.route("**/api/investments/overview*", route => route.fulfill({ json: null }));
  const refresh = page.getByRole("button", { name: "Atualizar investimentos", exact: true });
  await refresh.click();
  await expect(page.getByText("Investimentos desatualizados", { exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("10.684,72");
  await expect(page.getByText(/à mão, 09\/09/).first()).toBeVisible();
  await expect(refresh).toBeFocused();
});

test("trocar a conta não leva o saldo anterior para outra conta", async ({ page }) => {
  const data = portfolio();
  data.summary.accounts.push({ ...data.summary.accounts[1], account_id: 20, name: "Outra conta internacional" });
  await page.route("**/api/investments/overview*", route => route.fulfill({ json: data }));
  await page.goto("/dinheiro/investimentos");
  await page.getByRole("button", { name: "Informar saldo", exact: true }).click();
  await page.getByLabel("Conta", { exact: true }).selectOption("20");
  await expect(page.getByLabel("Saldo em dólar")).toHaveValue("");
});

test("falha depois da PTAX preserva rascunho e permite repetir o saldo", async ({ page }) => {
  await page.route("**/api/investments/prices", route => route.fulfill({ json: {} }));
  await page.route("**/api/investments/positions/manual", route => route.fulfill({ json: null }));
  await page.goto("/dinheiro/investimentos");
  await page.getByRole("button", { name: "Informar saldo", exact: true }).click();
  await page.getByRole("button", { name: "Salvar saldo", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("A PTAX foi salva, mas o saldo não.");
  await expect(page.getByLabel("Saldo em dólar")).toHaveValue("2480,00");
  await page.route("**/api/investments/positions/manual", route => route.fulfill({ json: {} }));
  await page.getByRole("button", { name: "Salvar saldo", exact: true }).click();
  await expect(page.getByRole("dialog")).not.toBeVisible();
});
