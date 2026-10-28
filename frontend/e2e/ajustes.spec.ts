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

test("Pulseira abre pelo sumário, guarda a pasta e mostra o arquivo que não deu para ler", async ({ page }) => {
  let band = { folder: null as string | null, device_id: null as number | null, devices_seen: [] as number[], status: "desligada", last_success_at: null as string | null, last_error_code: null as string | null, unreadable_file_date: null as string | null, last_batch: null };
  await page.route("**/api/time/band**", async route => {
    const request = route.request();
    if (request.method() === "PUT") band = { ...band, ...request.postDataJSON(), status: "atrasada" };
    if (request.url().endsWith("/read")) band = { ...band, status: "erro", last_error_code: "invalid_response", unreadable_file_date: "2026-10-25" };
    await route.fulfill({ json: band });
  });
  await page.goto("/ajustes");
  await page.getByRole("navigation", { name: "Seções de Ajustes" }).getByRole("link", { name: "Pulseira", exact: true }).click();
  await expect(page).toHaveURL(/#pulseira$/);
  await expect(page.getByRole("heading", { name: "Pulseira", level: 2 })).toBeVisible();
  await page.getByLabel("Pasta do Gadgetbridge").fill("C:/Sync/Gadgetbridge-export");
  const saved = page.waitForRequest(r => r.url().endsWith("/api/time/band") && r.method() === "PUT");
  await page.getByRole("button", { name: "Salvar pulseira" }).click();
  expect((await saved).postDataJSON()).toEqual({ folder: "C:/Sync/Gadgetbridge-export", device_id: null });
  await page.getByRole("button", { name: "Ler agora" }).click();
  await expect(page.getByText("Não consegui ler o arquivo do Gadgetbridge de 25/10. As noites continuam pelo registro manual.")).toBeVisible();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

for (const theme of ["Dia", "Noite"]) {
  test(`Ajustes tem fontes, datas, disponibilidade, axe e alvos de toque (${theme})`, async ({ page }, info) => {
    await page.goto("/ajustes");
    await page.getByRole("group", { name: "Tema", exact: true }).getByRole("button", { name: theme, exact: true }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme === "Dia" ? "light" : "dark");
    await expect(page.getByText("Posição de 23/10", { exact: true })).toBeVisible();
    await expect(page.getByText("Última leitura em 23/10 às 08:38", { exact: true })).toBeVisible();
    expect(await page.getByText("Ainda não disponível", { exact: true }).count()).toBe(3);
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

type BandMock = { folder: string | null; device_id: number | null; devices_seen: number[]; status: string; last_success_at: string | null; last_error_code: string | null; unreadable_file_date: string | null; last_night_date: string | null; last_batch: { id: number; night_count: number; created_at: string } | null };
const bandMock = (extra: Partial<BandMock> = {}): BandMock => ({
  folder: "C:/Sync/Gadgetbridge-export", device_id: null, devices_seen: [], status: "ok", last_success_at: "2026-10-26T11:00:00Z", last_error_code: null,
  unreadable_file_date: null, last_night_date: "2026-10-26", last_batch: { id: 1, night_count: 2, created_at: "2026-10-26T11:00:00Z" }, ...extra,
});
async function openPulseira(page: import("@playwright/test").Page, initial: BandMock, handle?: (method: string, url: string, body: unknown) => { status?: number; json: unknown } | undefined) {
  let band = initial;
  await page.route("**/api/time/band**", async route => {
    const request = route.request();
    const reply = handle?.(request.method(), request.url(), request.postDataJSON?.() ?? null);
    if (reply?.status && reply.status >= 400) return route.fulfill({ status: reply.status, json: reply.json });
    if (reply) band = reply.json as BandMock;
    await route.fulfill({ json: band });
  });
  await page.goto("/ajustes#pulseira");
  await expect(page.getByRole("heading", { name: "Pulseira", level: 2 })).toBeVisible();
}

test("Pulseira só pede o aparelho quando o arquivo tem mais de um, sem termo interno", async ({ page }) => {
  await openPulseira(page, bandMock({ devices_seen: [3, 7] }), (method, _url, body) => method === "PUT" ? { json: bandMock({ devices_seen: [3, 7], ...(body as object) }) } : undefined);
  await expect(page.getByText("device_id")).toHaveCount(0);
  const group = page.getByRole("group", { name: "Qual aparelho usar" });
  await expect(group).toBeVisible();
  await group.getByRole("radio", { name: "Aparelho 7" }).check();
  const saved = page.waitForRequest(r => r.url().endsWith("/api/time/band") && r.method() === "PUT");
  await page.getByRole("button", { name: "Salvar pulseira" }).click();
  expect((await saved).postDataJSON()).toEqual({ folder: "C:/Sync/Gadgetbridge-export", device_id: 7 });
});

test("Pulseira com um aparelho só não mostra a escolha e guarda o aparelho que já tinha", async ({ page }) => {
  await openPulseira(page, bandMock({ devices_seen: [3], device_id: 3 }));
  await expect(page.getByRole("group", { name: "Qual aparelho usar" })).toHaveCount(0);
  await expect(page.getByLabel(/aparelho/i)).toHaveCount(0);
  const saved = page.waitForRequest(r => r.url().endsWith("/api/time/band") && r.method() === "PUT");
  await page.getByRole("button", { name: "Salvar pulseira" }).click();
  expect((await saved).postDataJSON()).toEqual({ folder: "C:/Sync/Gadgetbridge-export", device_id: 3 });
});

test("Pulseira: no desktop, Ler agora e Desfazer têm tamanho de botão, não de barra", async ({ page }) => {
  test.skip((page.viewportSize()?.width ?? 0) < 1000, "No celular a largura cheia é a regra.");
  await openPulseira(page, bandMock());
  for (const name of [/^Ler agora$/, /^Desfazer a última leitura/]) {
    const box = await page.getByRole("button", { name }).boundingBox();
    expect(box!.width).toBeLessThan(400);
  }
});

test("Pulseira: no estado de erro o ícone fica na linha do texto", async ({ page }) => {
  await openPulseira(page, bandMock({ status: "erro", last_error_code: "invalid_response", unreadable_file_date: "2026-10-25" }));
  const state = page.locator(".ajustes__state").filter({ hasText: "Não consegui ler o arquivo do Gadgetbridge de 25/10." });
  const icon = await state.locator("svg.icon").boundingBox();
  const text = await state.locator("span").first().boundingBox();
  expect(text!.y).toBeLessThan(icon!.y + icon!.height);
  expect(text!.x).toBeGreaterThan(icon!.x);
});

test("Pulseira diz o que a leitura trouxe e avisa quando a última noite tem três dias ou mais", async ({ page }) => {
  await openPulseira(page, bandMock({ last_night_date: "2026-10-22" }), (method, url) => {
    if (method === "POST" && url.endsWith("/read")) {
      return { json: bandMock({ last_night_date: "2026-10-22", last_batch: { id: 2, night_count: 2, created_at: "2026-10-26T12:00:00Z" } }) };
    }
    return undefined;
  });
  await expect(page.getByText("Nenhuma noite nova desde 22/10.")).toBeVisible();
  await page.getByRole("button", { name: "Ler agora" }).click();
  await expect(page.getByRole("status").filter({ hasText: "2 noites novas." })).toBeVisible();
  await page.getByRole("button", { name: "Ler agora" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Nenhuma noite nova." })).toBeVisible();
});
