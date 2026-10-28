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

test("OKX abre pelo sumário, guarda a chave e preserva a data sem rede", async ({ page }, info) => {
  let state = { enabled: false, status: "desligada", last_success_at: null as string | null, error_code: null as string | null, warnings: [] };
  await page.route("**/api/okx", route => route.fulfill({ json: state }));
  await page.route("**/api/okx/credentials", async route => {
    if (route.request().method() === "PUT") {
      expect(route.request().postDataJSON()).toEqual({ api_key: "fake-key", secret_key: "fake-secret", passphrase: "fake-phrase" });
      state = { ...state, enabled: true, status: "atrasada" };
    } else state = { ...state, enabled: false, status: "desligada" };
    await route.fulfill({ json: state });
  });
  await page.route("**/api/okx/sync", async route => {
    state = { ...state, status: "atrasada", last_success_at: "2026-10-25T11:38:00Z", error_code: "okx_unavailable" };
    await route.fulfill({ status: 202, json: { job_id: 765 } });
  });
  await page.route("**/api/jobs/765", route => route.fulfill({ json: { id: 765, kind: "okx_sync", status: "succeeded" } }));
  await page.goto("/ajustes");
  await page.getByRole("navigation", { name: "Seções de Ajustes" }).getByRole("link", { name: "OKX", exact: true }).click();
  await expect(page).toHaveURL(/#okx$/);
  const section = page.getByRole("region", { name: "OKX", exact: true });
  for (const label of ["Chave da API", "Segredo da API", "Passphrase"]) await expect(section.getByLabel(label, { exact: true })).toHaveAttribute("type", "password");
  await section.getByLabel("Chave da API", { exact: true }).fill("fake-key");
  await section.getByLabel("Segredo da API", { exact: true }).fill("fake-secret");
  await section.getByLabel("Passphrase", { exact: true }).fill("fake-phrase");
  await section.getByRole("button", { name: "Conectar OKX", exact: true }).click();
  await expect(section.getByRole("button", { name: "Atualizar agora", exact: true })).toBeVisible();
  await section.getByRole("button", { name: "Atualizar agora", exact: true }).click();
  await expect(section.getByText("Sem atualização desde 25/10 às 08:38.", { exact: true })).toBeVisible();
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain("fake-");
  await expect(section.locator('input[type="password"]')).toHaveCount(0);
  for (const theme of ["Dia", "Noite"]) {
    await page.getByRole("group", { name: "Tema", exact: true }).getByRole("button", { name: theme, exact: true }).click();
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    await section.scrollIntoViewIfNeeded();
    await page.screenshot({ path: info.outputPath(`okx-${theme}.png`) });
  }
  await section.getByRole("button", { name: "Desconectar", exact: true }).click();
  await expect(section.getByLabel("Chave da API", { exact: true })).toHaveValue("");
});

test("OKX pede a conta quando há mais de uma e mostra campos acessíveis", async ({ page }, info) => {
  await page.route("**/api/okx", route => route.fulfill({ json: { enabled: false, status: "desligada", last_success_at: null, error_code: null, warnings: [] } }));
  await page.route("**/api/money/accounts", route => route.fulfill({ json: [1, 2].map(id => ({ id, name: `OKX ${id}`, kind: "investimento", custodian: "OKX", archived_at: null })) }));
  await page.goto("/ajustes#okx");
  const section = page.getByRole("region", { name: "OKX", exact: true });
  await expect(section.getByLabel("Conta da OKX")).toBeVisible();
  await section.getByLabel("Conta da OKX").selectOption("2");
  for (const theme of ["Dia", "Noite"]) {
    await page.getByRole("group", { name: "Tema", exact: true }).getByRole("button", { name: theme, exact: true }).click();
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    await section.scrollIntoViewIfNeeded();
    await page.screenshot({ path: info.outputPath(`okx-campos-${theme}.png`) });
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  if (info.project.name !== "celular") return;
  const small = await section.locator("button,input,select").evaluateAll(elements => elements.filter(el => {
    const box = el.getBoundingClientRect();
    return el.checkVisibility() && (box.width < 44 || box.height < 44);
  }).map(el => el.tagName));
  expect(small).toEqual([]);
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
    expect(await page.getByText("Ainda não disponível", { exact: true }).count()).toBe(4);
    await expect(page.getByText("Histórico por arquivo CSV · API só de leitura", { exact: true })).toBeVisible();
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
