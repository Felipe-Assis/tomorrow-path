import AxeBuilder from "@axe-core/playwright";
import { test, expect } from "./fixtures";

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-10-26T12:00:00Z"));
  let settings = {
    reading_reader_id: 1, revision: 1, money_forecasts: [], theme: "light",
    keyboard_shortcuts: true, sidebar_state: "full", sidebar_side: "left", reserve_target_cents: null,
    integrations: [
      { name: "b3", status: "ok", last_success_at: "2026-10-23T11:38:00Z", last_error_code: null, detail: "arquivo", position_as_of: "2026-10-23" },
      ...["inter", "google", "okx", "quotes", "band", "mcp"].map(name => ({ name, status: "desligada", last_success_at: null, last_error_code: null, detail: null, position_as_of: null })),
    ],
  };
  await page.route("**/api/settings", async route => {
    if (route.request().method() === "PATCH") {
      const { expected_revision, ...changes } = route.request().postDataJSON();
      expect(expected_revision).toBe(settings.revision);
      settings = { ...settings, ...changes, revision: settings.revision + 1 };
    }
    await route.fulfill({ json: settings });
  });
});

test("preferências persistem mesmo com localStorage bloqueado", async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(window, "localStorage", { get() { throw new Error("bloqueado"); } }));
  await page.goto("/ajustes");
  const keys = page.getByRole("button", { name: "Atalho de uma tecla" });
  await keys.click();
  await expect(keys).toHaveAttribute("aria-pressed", "false");
  await page.getByRole("group", { name: "Tema", exact: true }).getByRole("button", { name: "Noite", exact: true }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.reload();
  await expect(keys).toHaveAttribute("aria-pressed", "false");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.keyboard.press("2");
  await expect(page).toHaveURL(/\/ajustes$/);
  await keys.click();
  await expect(keys).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("2");
  await expect(page).toHaveURL(/\/semana$/);
});

test("reserva usa centavos e exportação baixa o arquivo", async ({ page }) => {
  await page.goto("/ajustes");
  await page.getByLabel("Valor alvo em reais").fill("60.000,00");
  const saved = page.waitForRequest(r => r.url().endsWith("/api/settings") && r.method() === "PATCH");
  await page.getByRole("button", { name: "Salvar valor alvo" }).click();
  expect((await saved).postDataJSON().reserve_target_cents).toBe(6000000);
  await expect(page.getByRole("status").filter({ hasText: "Valor alvo salvo." })).toBeVisible();
  expect(await page.evaluate(() => Object.keys(localStorage).sort())).toEqual(["tp.keys", "tp.nav", "tp.navSide", "tp.theme"]);
  await page.reload();
  await expect(page.getByLabel("Valor alvo em reais")).toHaveValue("60.000,00");
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Exportar dados" }).click();
  expect((await download).suggestedFilename()).toBe("tomorrowpath.zip");
});

test("barra muda de lado, recolhe, oculta e recupera o foco", async ({ page }, info) => {
  test.skip(info.project.name === "celular", "Barra lateral só a partir de 720 px.");
  await page.goto("/ajustes");
  await page.getByRole("button", { name: "Direita", exact: true }).click();
  await expect(page.locator("html")).toHaveAttribute("data-nav-side", "right");
  const nav = page.getByRole("navigation", { name: "Navegação principal" });
  expect((await nav.boundingBox())!.x).toBeGreaterThan(1000);
  await page.getByRole("button", { name: "Recolher barra" }).click();
  await expect.poll(async () => (await nav.boundingBox())!.width).toBe(84);
  await page.getByRole("button", { name: "Ocultar barra" }).click();
  await expect(nav).toBeHidden();
  const menu = page.getByRole("button", { name: "Menu", exact: true });
  await expect(menu).toBeFocused();
  await menu.click();
  await expect(page.getByRole("button", { name: "Recolher barra" })).toBeFocused();
  await page.keyboard.press("[");
  await expect.poll(async () => (await nav.boundingBox())!.width).toBe(84);
});

test("trilho automático anuncia a barra recolhida em 768 px", async ({ page }, info) => {
  test.skip(info.project.name === "celular", "Trilho começa em 720 px.");
  await page.setViewportSize({ width: 768, height: 1024 });
  await page.goto("/ajustes");
  const collapse = page.getByRole("button", { name: "Ocultar barra" });
  await expect(collapse).toHaveAttribute("aria-expanded", "false");
  await collapse.click();
  await expect(page.getByRole("navigation", { name: "Navegação principal" })).toBeHidden();
  await page.getByRole("button", { name: "Menu", exact: true }).click();
  await expect(collapse).toBeFocused();
});

for (const theme of ["Dia", "Noite"]) {
  test(`Ajustes tem fontes, datas, disponibilidade, axe e alvos de toque (${theme})`, async ({ page }, info) => {
    await page.goto("/ajustes");
    await page.getByRole("group", { name: "Tema", exact: true }).getByRole("button", { name: theme, exact: true }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme === "Dia" ? "light" : "dark");
    await expect(page.getByText("Posição de 23/10", { exact: true })).toBeVisible();
    await expect(page.getByText("Última leitura em 23/10 às 08:38", { exact: true })).toBeVisible();
    expect(await page.getByText("Ainda não disponível", { exact: true }).count()).toBe(3);
    await expect(page.getByText("Atualização automática: ainda não disponível.", { exact: true })).toBeVisible();
    await expect(page.getByText("Demonstração do céu", { exact: true })).toBeVisible();
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.screenshot({ path: info.outputPath(`ajustes-${theme}.png`) });
    expect(await page.locator("main").innerText()).not.toMatch(/pede aten??o|com erro|\bfolga\b|\bmodo\b/i);
    if (info.project.name !== "celular") return;
    const small = await page.locator("main a, main button, main input, main select").evaluateAll(elements => elements.filter(el => {
      const r = el.getBoundingClientRect();
      return el.checkVisibility() && (r.width < 44 || r.height < 44);
    }).map(el => el.textContent));
    expect(small).toEqual([]);
    expect(await page.locator("main").innerText()).not.toMatch(/pede atenção|com erro|\bfolga\b|\bmodo\b/i);
  });
}

test("Cotações abre pelo sumário e salva a chave sem devolvê-la", async ({ page }, info) => {
  let quotes = { tiingo_configured: false, alpha_vantage_configured: false, fallback_enabled: false, sources: [
    { name: "tiingo", status: "atrasada", last_success_at: "2026-10-23T11:38:00Z", last_error_code: "unavailable", detail: null },
    { name: "ptax", status: "ok", last_success_at: "2026-10-23T11:38:00Z", last_error_code: null, detail: null },
    { name: "alpha_vantage", status: "desligada", last_success_at: null, last_error_code: null, detail: null },
  ] };
  await page.route("**/api/quotes", route => route.fulfill({ json: quotes }));
  await page.route("**/api/quotes/keys/tiingo", async route => {
    expect(route.request().method()).toBe("PUT");
    expect(route.request().postDataJSON()).toEqual({ key: "chave-ficticia-cotacoes" });
    quotes = { ...quotes, tiingo_configured: true };
    await route.fulfill({ json: quotes });
  });
  await page.goto("/ajustes");
  await page.getByRole("navigation", { name: "Seções de Ajustes" }).getByRole("link", { name: "Cotações", exact: true }).click();
  await expect(page).toHaveURL(/#cotacoes$/);
  const section = page.locator("#cotacoes");
  await expect(section.getByRole("heading", { name: "Cotações", exact: true })).toBeVisible();
  await expect(section.getByText("Sem atualização desde 23/10")).toBeVisible();
  await section.getByLabel("Chave do Tiingo", { exact: true }).fill("chave-ficticia-cotacoes");
  await section.getByRole("button", { name: "Salvar chave do Tiingo", exact: true }).click();
  await expect(section.getByLabel("Chave do Tiingo", { exact: true })).toHaveValue("");
  await expect(section.getByRole("button", { name: "Remover chave do Tiingo", exact: true })).toBeVisible();
  await expect(section.getByRole("button", { name: "Fonte de reserva: Alpha Vantage (desligada)", exact: true })).toHaveAttribute("aria-pressed", "false");
  await page.route("**/api/quotes/keys/alpha_vantage", route => route.fulfill({ json: null }));
  await section.getByLabel("Chave do Alpha Vantage", { exact: true }).fill("chave-ficticia-reserva");
  await section.getByRole("button", { name: "Salvar chave do Alpha Vantage", exact: true }).click();
  await expect(section.getByRole("alert")).toHaveText("Não foi possível atualizar as cotações. Tente de novo.");
  await expect(section.getByLabel("Chave do Alpha Vantage", { exact: true })).toHaveValue("chave-ficticia-reserva");
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await section.screenshot({ path: info.outputPath("cotacoes.png") });
});
