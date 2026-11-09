import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { test, expect } from "./fixtures";
import { settings as initial } from "../tests/settings-data";

// O tema mora em Ajustes › Aparência. Nas outras subpáginas o teste só troca o atributo, como em google.spec.
const applyTheme = (page: Page, label: string) => page.evaluate(value => document.documentElement.setAttribute("data-theme", value), label === "Noite" ? "dark" : "light");

test("índice de Ajustes agrupa as seções, mostra o estado e abre a subpágina", async ({ page }, info) => {
  await page.goto("/ajustes");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Ajustes");
  await expect(page.getByRole("link", { name: "Ver como começar" })).toBeVisible();
  const index = page.getByRole("navigation", { name: "Seções de Ajustes" });
  for (const group of ["Fontes e importação", "Claude e IA", "Dia a dia", "Dados", "Sobre"]) {
    await expect(index.getByRole("heading", { name: group, level: 2, exact: true })).toBeVisible();
  }
  await expect(index.getByRole("link")).toHaveCount(18);
  await expect(index.getByRole("link", { name: "Integrações", exact: true })).toHaveAccessibleDescription("1 fonte em dia");
  await expect(index.getByRole("link", { name: "Horários", exact: true })).toHaveAccessibleDescription("Ainda sem janela");
  await expect(index.getByRole("link", { name: "Claude (MCP)", exact: true })).toHaveAccessibleDescription("Desligado");
  for (const theme of ["Dia", "Noite"]) {
    await applyTheme(page, theme);
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    await page.screenshot({ path: info.outputPath(`ajustes-indice-${theme}.png`), fullPage: true });
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  if (info.project.name === "celular") {
    expect(await index.getByRole("link").evaluateAll(elements => elements.filter(el => el.closest("li")!.getBoundingClientRect().height < 44).map(el => el.textContent))).toEqual([]);
  }
  await index.getByRole("link", { name: "Horários", exact: true }).click();
  await expect(page).toHaveURL(/\/ajustes\/horarios$/);
  const title = page.getByRole("heading", { level: 1 });
  await expect(title).toHaveText("Horários");
  await expect(title).toBeFocused();
  await expect(page.getByRole("region", { name: "Horários", exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Voltar para Ajustes" }).click();
  await expect(page).toHaveURL(/\/ajustes$/);
  await expect(title).toHaveText("Ajustes");
});

test("âncoras antigas de Ajustes abrem a subpágina", async ({ page }) => {
  for (const [hash, slug, title] of [
    ["#horarios", "horarios", "Horários"], ["#sobre", "sobre", "Sobre"], ["#ia", "ia", "IA (OpenAI)"],
    ["#reserva-title", "aparencia", "Aparência e reserva"], ["#integracoes", "integracoes", "Integrações"],
  ]) {
    await page.goto(`/ajustes${hash}`);
    await expect(page).toHaveURL(new RegExp(`/ajustes/${slug}$`));
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
  }
});

test("Revisão agendada abre pelo índice e começa desligada", async ({ page }, info) => {
  let data = { enabled: false, revision: 1, last_run: null, scheduler_command: "New-ScheduledTaskTrigger -Daily -At 08:00\n# IgnoreNew PT3M 15 minutos", login_command: "$env:CLAUDE_CONFIG_DIR = 'pasta-sintetica'\nclaude auth login" };
  await page.route("**/api/reviews/settings", async route => {
    if (route.request().method() === "PATCH") {
      expect(route.request().postDataJSON().expected_revision).toBe(data.revision);
      data = { ...data, enabled: route.request().postDataJSON().enabled, revision: data.revision + 1 };
    }
    await route.fulfill({ json: data });
  });
  await page.goto("/ajustes");
  await page.getByRole("navigation", { name: "Seções de Ajustes" }).getByRole("link", { name: "Revisão agendada", exact: true }).click();
  await expect(page).toHaveURL(/\/ajustes\/revisao-agendada$/);
  const section = page.locator("#revisao-agendada");
  const toggle = section.getByRole("button", { name: /Preparar as revisões/ });
  await expect(toggle).toHaveAttribute("aria-pressed", "false");
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
  await expect(section.getByLabel("Criar a tarefa no Agendador")).toHaveValue(data.scheduler_command);
  await expect(section.getByRole("button", { name: "Testar agora", exact: true })).toBeVisible();
  expect((await new AxeBuilder({ page }).include("#revisao-agendada").analyze()).violations).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await section.screenshot({ path: info.outputPath("revisao-agendada.png") });
});

test("Revisão agendada nomeia cada cópia", async ({ page }) => {
  await page.route("**/api/reviews/settings", async route => {
    const response = await route.fetch();
    await route.fulfill({ json: { ...await response.json(), enabled: true } });
  });
  await page.goto("/ajustes/revisao-agendada");
  const section = page.locator("#revisao-agendada");
  await expect(section.getByRole("button", { name: "Copiar o comando de entrar na conta do Claude", exact: true })).toBeVisible();
  await expect(section.getByRole("button", { name: "Copiar o comando que cria a tarefa no Agendador", exact: true })).toBeVisible();
});

test("Revisão agendada mostra o comando longo inteiro", async ({ page }, info) => {
  await page.route("**/api/reviews/settings", async route => {
    const response = await route.fetch();
    await route.fulfill({ json: { ...await response.json(), enabled: true } });
  });
  await page.goto("/ajustes/revisao-agendada");
  const section = page.locator("#revisao-agendada");
  const command = section.getByLabel("Criar a tarefa no Agendador", { exact: true });
  await expect(command).toHaveAttribute("readonly", "");
  expect((await command.inputValue()).length).toBeGreaterThan(800);
  expect(await command.evaluate(element => element.scrollHeight <= element.clientHeight + 2)).toBe(true);
  await applyTheme(page, "Noite");
  await section.screenshot({ path: info.outputPath("revisao-agendada-noite.png") });
});

const mcpCommand = 'claude mcp add --transport stdio --scope user tomorrowpath -- uv --directory "C:\\Projetos\\TomorrowPath\\instalacao-sintetica-com-caminho-longo" run tomorrowpath-mcp';

test("Meu Pluggy abre pelo índice e salva segredo sem guardá-lo no navegador", async ({ page }, info) => {
  let state = { enabled: false, client_id: "", revision: 1, items: [], missing: [], batch_ids: [], pending_count: 0 };
  await page.route("**/api/pluggy", route => route.fulfill({ json: state }));
  await page.route("**/api/pluggy/credentials", async route => {
    const body = route.request().postDataJSON();
    expect(body.client_secret).toBe("fake-browser-secret");
    state = { ...state, enabled: true, client_id: body.client_id, revision: state.revision + 1 };
    await route.fulfill({ json: state });
  });
  await page.goto("/ajustes");
  await page.getByRole("navigation", { name: "Seções de Ajustes" }).getByRole("link", { name: "Meu Pluggy", exact: true }).click();
  const section = page.getByRole("region", { name: "Meu Pluggy", exact: true });
  await expect(section).toBeVisible();
  await expect(section.getByText("Fonte opcional. Os arquivos continuam disponíveis.")).toBeVisible();
  await section.getByLabel("Client ID", { exact: true }).fill("fake-client");
  await section.getByLabel("Client Secret", { exact: true }).fill("fake-browser-secret");
  await section.getByRole("button", { name: "Salvar credenciais" }).click();
  await expect(section.getByLabel("Client Secret", { exact: true })).toHaveValue("");
  await expect(section.getByRole("button", { name: "Desligar Meu Pluggy" })).toBeVisible();
  expect(await page.evaluate(() => JSON.stringify(localStorage) + JSON.stringify(sessionStorage))).not.toContain("fake-browser-secret");
  expect((await new AxeBuilder({ page }).include("#pluggy").analyze()).violations).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  if (info.project.name === "celular") {
    expect(await section.locator("input, select, button, a").evaluateAll(elements => elements.filter(el => {
      const box = el.getBoundingClientRect();
      return el.checkVisibility() && (box.width < 44 || box.height < 44);
    }).map(el => el.textContent))).toEqual([]);
  }
  await page.screenshot({ path: info.outputPath("pluggy.png") });
});


test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-10-26T12:00:00Z"));
  let settings = {
    reading_reader_id: 1, revision: 1, money_forecasts: [], theme: "light", mcp_enabled: false, mcp_command: mcpCommand,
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

test("OKX abre pelo índice, guarda a chave e preserva a data sem rede", async ({ page }, info) => {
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
  await expect(page).toHaveURL(/\/ajustes\/okx$/);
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
    await applyTheme(page, theme);
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    await section.scrollIntoViewIfNeeded();
    await page.screenshot({ path: info.outputPath(`okx-${theme}.png`) });
  }
  await section.getByRole("button", { name: "Desconectar", exact: true }).click();
  await page.getByRole("dialog", { name: "Desconectar a OKX?" }).getByRole("button", { name: "Desconectar", exact: true }).click();
  await expect(section.getByLabel("Chave da API", { exact: true })).toHaveValue("");
});

test("OKX pede a conta quando há mais de uma e mostra campos acessíveis", async ({ page }, info) => {
  await page.route("**/api/okx", route => route.fulfill({ json: { enabled: false, status: "desligada", last_success_at: null, error_code: null, warnings: [] } }));
  await page.route("**/api/money/accounts", route => route.fulfill({ json: [1, 2].map(id => ({ id, name: `OKX ${id}`, kind: "investimento", custodian: "OKX", archived_at: null })) }));
  await page.goto("/ajustes/okx");
  const section = page.getByRole("region", { name: "OKX", exact: true });
  await expect(section.getByLabel("Conta da OKX")).toBeVisible();
  await section.getByLabel("Conta da OKX").selectOption("2");
  for (const theme of ["Dia", "Noite"]) {
    await applyTheme(page, theme);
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

test("OKX mantém o foco ao conectar e desconectar pelo teclado", async ({ page }) => {
  let state = { enabled: false, status: "desligada", last_success_at: null, error_code: null, warnings: [] };
  await page.route("**/api/money/accounts", route => route.fulfill({ json: [] }));
  await page.route("**/api/okx", route => route.fulfill({ json: state }));
  await page.route("**/api/okx/credentials", async route => {
    state = { ...state, enabled: route.request().method() === "PUT", status: route.request().method() === "PUT" ? "atrasada" : "desligada" };
    await route.fulfill({ json: state });
  });
  await page.goto("/ajustes/okx");
  const section = page.getByRole("region", { name: "OKX", exact: true });
  for (const label of ["Chave da API", "Segredo da API", "Passphrase"]) await section.getByLabel(label, { exact: true }).fill("fake-credential");
  await section.getByRole("button", { name: "Conectar OKX", exact: true }).focus();
  await page.keyboard.press("Enter");
  await expect(section.getByRole("button", { name: "Atualizar agora", exact: true })).toBeFocused();
  await section.getByRole("button", { name: "Desconectar", exact: true }).focus();
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog", { name: "Desconectar a OKX?" });
  await dialog.getByRole("button", { name: "Desconectar", exact: true }).focus();
  await page.keyboard.press("Enter");
  await expect(section.getByLabel("Chave da API", { exact: true })).toBeFocused();
  expect(await page.evaluate(() => document.activeElement === document.body)).toBe(false);
});

test("OKX conectada sem leitura tem confirmação neutra sem texto repetido", async ({ page }) => {
  await page.route("**/api/okx", route => route.fulfill({ json: { enabled: true, status: "atrasada", last_success_at: null, error_code: null, warnings: [] } }));
  await page.goto("/ajustes/okx");
  const section = page.getByRole("region", { name: "OKX", exact: true });
  await expect(section.getByText("Conectada, só leitura. A primeira busca sai em instantes.", { exact: true })).toBeVisible();
  await expect(section.getByText("Nenhuma leitura registrada", { exact: true })).toHaveCount(0);
  await expect(section.locator('.ajustes__state use')).toHaveAttribute("href", "#i-ajustes");
});

test("OKX confirma a remoção do cofre e cancelar ou Esc preserva a conexão", async ({ page }, info) => {
  let deletes = 0;
  let state = { enabled: true, status: "ok", last_success_at: "2026-10-26T11:38:00Z", error_code: null, warnings: [] };
  await page.route("**/api/okx", route => route.fulfill({ json: state }));
  await page.route("**/api/okx/credentials", async route => {
    deletes++;
    state = { ...state, enabled: false, status: "desligada" };
    await route.fulfill({ json: state });
  });
  await page.goto("/ajustes/okx");
  const section = page.getByRole("region", { name: "OKX", exact: true });
  const opener = section.getByRole("button", { name: "Desconectar", exact: true });
  await expect(opener).toHaveClass(/button--secondary/);
  await opener.click();
  const dialog = page.getByRole("dialog", { name: "Desconectar a OKX?" });
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText("A chave sai do cofre deste PC; o histórico continua.");
  expect(deletes).toBe(0);
  await page.keyboard.press("Escape");
  await expect(opener).toBeFocused();
  await opener.click();
  await dialog.getByRole("button", { name: "Cancelar", exact: true }).click();
  await expect(opener).toBeFocused();
  expect(deletes).toBe(0);
  await opener.click();
  for (const theme of ["Dia", "Noite"]) {
    // O tema é aplicado antes de reabrir, sem atravessar o foco modal.
    if (theme === "Noite") {
      await page.keyboard.press("Escape");
      await applyTheme(page, theme);
      await opener.click();
    }
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    await page.screenshot({ path: info.outputPath(`okx-confirmacao-${theme}.png`) });
  }
  await dialog.getByRole("button", { name: "Desconectar", exact: true }).click();
  await expect(section.getByLabel("Chave da API", { exact: true })).toBeFocused();
  expect(deletes).toBe(1);
});

test("OKX mostra desligada após 503 e permite tentar limpar o cofre depois de recarregar", async ({ page }) => {
  await page.addInitScript(() => {
    const fetch = window.fetch.bind(window);
    window.fetch = async (input, init) => {
      const response = await fetch(input, init);
      return response.headers.get("x-mock-status") === "503"
        ? new Response(await response.text(), { status: 503, headers: { "Content-Type": "application/json" } })
        : response;
    };
  });
  let state = { enabled: true, status: "ok", last_success_at: null, error_code: null as string | null, warnings: [] };
  let settingsReads = 0;
  await page.route("**/api/settings", async route => { settingsReads++; await route.fallback(); });
  await page.route("**/api/okx", route => route.fulfill({ json: state }));
  await page.route("**/api/okx/credentials", async route => {
    state = { ...state, enabled: false, status: "desligada", error_code: "okx_vault_cleanup" };
    await route.fulfill({ headers: { "x-mock-status": "503" }, json: { code: "okx_vault", message: "A OKX foi desligada, mas não foi possível remover a chave do cofre. Tente de novo." } });
  });
  await page.goto("/ajustes/okx");
  const section = page.getByRole("region", { name: "OKX", exact: true });
  await expect(section.getByRole("button", { name: "Atualizar agora", exact: true })).toBeVisible();
  const before = settingsReads;
  await section.getByRole("button", { name: "Desconectar", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Desconectar a OKX?" });
  await dialog.getByRole("button", { name: "Desconectar", exact: true }).click();
  await expect(section.getByRole("alert").filter({ hasText: "A OKX foi desligada, mas não foi possível remover a chave do cofre. Tente de novo." }).first()).toBeVisible();
  await expect(section.getByText("OKX desconectada", { exact: true })).toBeVisible();
  await expect(section.getByRole("button", { name: "Atualizar agora", exact: true })).toHaveCount(0);
  await expect.poll(() => settingsReads).toBeGreaterThan(before);
  await page.reload();
  await expect(section.getByRole("button", { name: "Tentar limpar de novo", exact: true })).toBeVisible();
  await page.route("**/api/okx/credentials", async route => {
    state = { ...state, error_code: null };
    await route.fulfill({ json: state });
  });
  await section.getByRole("button", { name: "Tentar limpar de novo", exact: true }).click();
  await expect(section.getByRole("button", { name: "Tentar limpar de novo", exact: true })).toHaveCount(0);
  await expect(section.getByLabel("Chave da API", { exact: true })).toBeFocused();
});

// O servidor do e2e é um só para todos os projetos e repetições: com o banco real, outra execução
// destes testes muda atalho e tema no meio e o PATCH recebe 409. O servidor simulado guarda o estado
// e sobrevive ao reload, como o banco.
async function mockStoredSettings(page: Page) {
  let stored = { ...initial };
  await page.route("**/api/settings", async route => {
    if (route.request().method() === "PATCH") {
      const { expected_revision, ...changes } = route.request().postDataJSON();
      expect(expected_revision).toBe(stored.revision);
      stored = { ...stored, ...changes, revision: stored.revision + 1 };
    }
    await route.fulfill({ json: stored });
  });
}

test("atalho de uma tecla vale no mesmo instante em que o botão muda", async ({ page }) => {
  await mockStoredSettings(page);
  await page.goto("/ajustes/aparencia");
  const keys = page.getByRole("button", { name: "Atalho de uma tecla" });
  await expect(keys).toHaveAttribute("aria-pressed", "true");
  // O atalho lê data-keys no document: o atributo não pode ficar atrás do estado que o botão mostra.
  await keys.evaluate(button => {
    const w = window as unknown as { gaps: string[] };
    w.gaps = [];
    new MutationObserver(() => {
      const on = button.getAttribute("aria-pressed") === "true";
      if (on !== (document.documentElement.dataset.keys !== "off")) w.gaps.push(`aria-pressed=${on} data-keys=${document.documentElement.dataset.keys}`);
    }).observe(button, { attributes: true, attributeFilter: ["aria-pressed"] });
  });
  for (const pressed of ["false", "true"]) {
    await keys.click();
    await expect(keys).toHaveAttribute("aria-pressed", pressed);
  }
  expect(await page.evaluate(() => (window as unknown as { gaps: string[] }).gaps)).toEqual([]);
});

test("preferências persistem mesmo com localStorage bloqueado (servidor simulado)", async ({ page }) => {
  await mockStoredSettings(page);
  await page.addInitScript(() => Object.defineProperty(window, "localStorage", { get() { throw new Error("bloqueado"); } }));
  await page.goto("/ajustes/aparencia");
  const keys = page.getByRole("button", { name: "Atalho de uma tecla" });
  await keys.click();
  await expect(keys).toHaveAttribute("aria-pressed", "false");
  await page.getByRole("group", { name: "Tema", exact: true }).getByRole("button", { name: "Noite", exact: true }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.reload();
  await expect(keys).toHaveAttribute("aria-pressed", "false");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.keyboard.press("2");
  await expect(page).toHaveURL(/\/ajustes\/aparencia$/);
  await keys.click();
  await expect(keys).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("2");
  await expect(page).toHaveURL(/\/semana$/);
});

// O teste acima prova o comportamento da tela com um servidor simulado. Este grava pela API e pelo
// SQLite reais e confere que a preferência volta do servidor, sem localStorage.
test("preferências gravadas no servidor voltam após recarregar com localStorage bloqueado", async ({ page }, info) => {
  // Desktop e celular gravavam a mesma preferência ao mesmo tempo no SQLite compartilhado do e2e.
  test.skip(info.project.name === "celular", "O banco do e2e é único: só um projeto grava atalho e tema.");
  await page.addInitScript(() => Object.defineProperty(window, "localStorage", { get() { throw new Error("bloqueado"); } }));
  await page.goto("/ajustes/aparencia");
  const keys = page.getByRole("button", { name: "Atalho de uma tecla" });
  const themes = page.getByRole("group", { name: "Tema", exact: true });
  const html = page.locator("html");
  const keysBefore = await keys.getAttribute("aria-pressed");
  const wasDark = await html.getAttribute("data-theme") === "dark";
  const keysAfter = keysBefore === "true" ? "false" : "true";
  const [themeAfter, themeButton] = wasDark ? ["light", "Dia"] : ["dark", "Noite"];
  const saved = () => page.waitForResponse(r => r.url().endsWith("/api/settings") && r.request().method() === "PATCH");
  try {
    let patch = saved();
    await keys.click();
    expect((await patch).status()).toBe(200);
    patch = saved();
    await themes.getByRole("button", { name: themeButton, exact: true }).click();
    expect((await patch).status()).toBe(200);
    await page.reload();
    await expect(keys).toHaveAttribute("aria-pressed", keysAfter);
    await expect(html).toHaveAttribute("data-theme", themeAfter);
  } finally {
    // O banco é compartilhado com os outros testes: devolve o valor que estava lá.
    if (await keys.getAttribute("aria-pressed") !== keysBefore) await keys.click();
    if ((await html.getAttribute("data-theme") === "dark") !== wasDark) {
      await themes.getByRole("button", { name: wasDark ? "Noite" : "Dia", exact: true }).click();
    }
    await expect(keys).toHaveAttribute("aria-pressed", keysBefore!);
    await expect(html).toHaveAttribute("data-theme", wasDark ? "dark" : "light");
  }
});

test("reserva usa centavos e exportação baixa o arquivo", async ({ page }) => {
  await page.goto("/ajustes/aparencia");
  await page.getByLabel("Valor alvo em reais").fill("60.000,00");
  const saved = page.waitForRequest(r => r.url().endsWith("/api/settings") && r.method() === "PATCH");
  await page.getByRole("button", { name: "Salvar valor alvo" }).click();
  expect((await saved).postDataJSON().reserve_target_cents).toBe(6000000);
  await expect(page.getByRole("status").filter({ hasText: "Valor alvo salvo." })).toBeVisible();
  expect(await page.evaluate(() => Object.keys(localStorage).sort())).toEqual(["tp.keys", "tp.nav", "tp.navSide", "tp.theme"]);
  await page.reload();
  await expect(page.getByLabel("Valor alvo em reais")).toHaveValue("60.000,00");
  await page.goto("/ajustes/exportar");
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Exportar dados" }).click();
  expect((await download).suggestedFilename()).toBe("tomorrowpath.zip");
});

test("barra muda de lado, recolhe, oculta e recupera o foco", async ({ page }, info) => {
  test.skip(info.project.name === "celular", "Barra lateral só a partir de 720 px.");
  await page.goto("/ajustes/aparencia");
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

test("Pulseira abre pelo índice, guarda a pasta e mostra o arquivo que não deu para ler", async ({ page }) => {
  let band = { folder: null as string | null, device_id: null as number | null, devices_seen: [] as number[], status: "desligada", last_success_at: null as string | null, last_error_code: null as string | null, unreadable_file_date: null as string | null, last_batch: null };
  await page.route("**/api/time/band**", async route => {
    const request = route.request();
    if (request.method() === "PUT") band = { ...band, ...request.postDataJSON(), status: "atrasada" };
    if (request.url().endsWith("/read")) band = { ...band, status: "erro", last_error_code: "invalid_response", unreadable_file_date: "2026-10-25" };
    await route.fulfill({ json: band });
  });
  await page.goto("/ajustes");
  await page.getByRole("navigation", { name: "Seções de Ajustes" }).getByRole("link", { name: "Pulseira", exact: true }).click();
  await expect(page).toHaveURL(/\/ajustes\/pulseira$/);
  await expect(page.getByRole("heading", { name: "Pulseira", level: 1 })).toBeVisible();
  await page.getByLabel("Pasta do Gadgetbridge").fill("C:/Sync/Gadgetbridge-export");
  const saved = page.waitForRequest(r => r.url().endsWith("/api/time/band") && r.method() === "PUT");
  await page.getByRole("button", { name: "Salvar pulseira" }).click();
  expect((await saved).postDataJSON()).toEqual({ folder: "C:/Sync/Gadgetbridge-export", device_id: null });
  await page.getByRole("button", { name: "Ler agora" }).click();
  await expect(page.getByText("Não consegui ler o arquivo do Gadgetbridge de 25/10. As noites continuam pelo registro manual.")).toBeVisible();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

for (const theme of ["Dia", "Noite"]) {
  test(`Integrações tem fontes, datas, disponibilidade, axe e alvos de toque (${theme})`, async ({ page }, info) => {
    await page.goto("/ajustes/aparencia");
    await page.getByRole("group", { name: "Tema", exact: true }).getByRole("button", { name: theme, exact: true }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme === "Dia" ? "light" : "dark");
    await page.goto("/ajustes/integracoes");
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme === "Dia" ? "light" : "dark");
    await expect(page.getByText("Posição de 23/10", { exact: true })).toBeVisible();
    await expect(page.getByText("Última leitura em 23/10 às 08:38", { exact: true })).toBeVisible();
    await expect(page.getByText("Ainda não disponível", { exact: true })).toHaveCount(0);
    await expect(page.locator("#integration-google").getByRole("link", { name: "Ver a conexão com o Google" })).toHaveAttribute("href", "/ajustes/google");
    await expect(page.locator("#integration-mcp .ajustes__state")).toHaveText("Desligado");
    await expect(page.locator("#integration-quotes .ajustes__state")).toHaveText("Desligada");
    await expect(page.locator("#integration-band .ajustes__state")).not.toHaveText("Ainda não disponível");
    await expect(page.getByText("Histórico por arquivo CSV · API só de leitura", { exact: true })).toBeVisible();
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.screenshot({ path: info.outputPath(`ajustes-integracoes-${theme}.png`) });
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

test("Cotações abre pelo índice e salva a chave sem devolvê-la", async ({ page }, info) => {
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
  await expect(page).toHaveURL(/\/ajustes\/cotacoes$/);
  const section = page.locator("#cotacoes");
  await expect(page.getByRole("heading", { name: "Cotações", level: 1, exact: true })).toBeVisible();
  await expect(section.getByText("Desligada: falta a chave do Tiingo.", { exact: true })).toBeVisible();
  await section.getByLabel("Chave do Tiingo", { exact: true }).fill("chave-ficticia-cotacoes");
  await section.getByRole("button", { name: "Salvar chave do Tiingo", exact: true }).click();
  await expect(section.getByLabel("Chave do Tiingo", { exact: true })).toHaveValue("");
  await expect(section.getByRole("button", { name: "Remover chave do Tiingo", exact: true })).toBeVisible();
  await expect(section.getByText("Sem atualização desde 23/10")).toBeVisible();
  await expect(section.getByRole("button", { name: "Usar o Alpha Vantage como reserva", exact: true })).toHaveAttribute("aria-pressed", "false");
  await page.route("**/api/quotes/keys/alpha_vantage", route => route.fulfill({ json: null }));
  await section.getByLabel("Chave do Alpha Vantage", { exact: true }).fill("chave-ficticia-reserva");
  await section.getByRole("button", { name: "Salvar chave do Alpha Vantage", exact: true }).click();
  await expect(section.getByRole("alert")).toHaveText("Não foi possível salvar a chave do Alpha Vantage. Tente de novo.");
  await expect(section.getByLabel("Chave do Alpha Vantage", { exact: true })).toHaveValue("chave-ficticia-reserva");
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await section.screenshot({ path: info.outputPath("cotacoes.png") });
});

type BandMock = { folder: string | null; device_id: number | null; devices_seen: number[]; status: string; last_success_at: string | null; last_error_code: string | null; unreadable_file_date: string | null; last_night_date: string | null; daily_metrics_enabled: boolean; last_batch: { id: number; night_count: number; created_at: string } | null };
const bandMock = (extra: Partial<BandMock> = {}): BandMock => ({
  folder: "C:/Sync/Gadgetbridge-export", device_id: null, devices_seen: [], status: "ok", last_success_at: "2026-10-26T11:00:00Z", last_error_code: null,
  unreadable_file_date: null, last_night_date: "2026-10-26", daily_metrics_enabled: false, last_batch: { id: 1, night_count: 2, created_at: "2026-10-26T11:00:00Z" }, ...extra,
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
  await page.goto("/ajustes/pulseira");
  await expect(page.getByRole("heading", { name: "Pulseira", level: 1 })).toBeVisible();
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

test("Pulseira: passos e frequência começam desligados e só ligam ao salvar", async ({ page }) => {
  await openPulseira(page, bandMock({ devices_seen: [1], device_id: 1 }), (method, _url, body) => method === "PUT" ? { json: bandMock({ devices_seen: [1], device_id: 1, ...(body as object) }) } : undefined);
  const metrics = page.getByRole("button", { name: /Passos e frequência cardíaca de repouso/ });
  await expect(metrics).toHaveAttribute("aria-pressed", "false");
  await metrics.click();
  const saved = page.waitForRequest(r => r.url().endsWith("/api/time/band") && r.method() === "PUT");
  await page.getByRole("button", { name: "Salvar pulseira" }).click();
  expect((await saved).postDataJSON()).toEqual({ folder: "C:/Sync/Gadgetbridge-export", device_id: 1, daily_metrics_enabled: true });
  await expect(metrics).toHaveAttribute("aria-pressed", "true");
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
  // As seções acima carregam em paralelo e podem deslocar a página entre duas leituras.
  const { icon, text } = await state.evaluate(element => {
    const icon = element.querySelector("svg.icon")!.getBoundingClientRect();
    const text = element.querySelector("span")!.getBoundingClientRect();
    return { icon: { x: icon.x, y: icon.y, height: icon.height }, text: { x: text.x, y: text.y } };
  });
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

test("Claude MCP abre pelo índice e só liga por escolha explícita", async ({ page }, testInfo) => {
  await page.goto("/ajustes");
  await page.getByRole("navigation", { name: "Seções de Ajustes" }).getByRole("link", { name: "Claude (MCP)" }).click();
  const section = page.getByRole("region", { name: "Claude (MCP)", exact: true });
  await expect(section).toBeVisible();
  const toggle = section.getByRole("button", { name: "Deixar o Claude ler o TomorrowPath" });
  await expect(toggle).toHaveAttribute("aria-pressed", "false");
  await expect(section.getByLabel("Configurar no Claude Code")).toHaveCount(0);
  await expect(section).toContainText("Ligue só se quiser isso.");
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
  await page.reload();
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-pressed", "false");
  await page.screenshot({ path: testInfo.outputPath("mcp.png") });
});

test("MCP usa interruptor compacto do sistema", async ({ page }) => {
  await page.goto("/ajustes/mcp");
  const section = page.locator("#mcp");
  const toggle = section.locator("button[aria-pressed]");
  await expect(toggle).toHaveClass(/\bswitch\b/);
  expect((await toggle.boundingBox())!.width).toBeLessThan((await section.boundingBox())!.width);
  await expect(toggle).toHaveAttribute("aria-pressed", "false");
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
  await expect(toggle).toContainText("Ligado");
});

test("MCP explica o envio sem repetir o aviso antigo", async ({ page }) => {
  await page.goto("/ajustes/mcp");
  const section = page.locator("#mcp");
  await expect(section.getByText("As respostas destas ferramentas são enviadas ao Claude quando ele as usa.", { exact: false })).toHaveCount(0);
  await expect(section).toContainText("Quando o Claude usa estas ferramentas, as respostas delas vão para a Anthropic junto com a conversa. Ligue só se quiser isso.");
  await expect(section).toContainText("Antes de ligar, confira em claude.ai que o uso das conversas para treino está desligado.");
});

test("MCP informa o alcance e nomeia a decisão de acesso", async ({ page }) => {
  await page.goto("/ajustes/mcp");
  const section = page.locator("#mcp");
  await expect(section).toContainText("Deixa o Claude ler suas fichas de semana e mês, metas e lançamentos mascarados. Nada muda seus dados. Sono, chaves e senhas ficam de fora.");
  await expect(section.getByRole("button", { name: "Deixar o Claude ler o TomorrowPath" })).toBeVisible();
  await page.goto("/ajustes/integracoes");
  await expect(page.locator("#integration-mcp").getByRole("link", { name: "Ver o acesso do Claude" })).toHaveAttribute("href", "/ajustes/mcp");
});

for (const theme of ["Dia", "Noite"]) {
  test(`MCP mostra e copia o comando inteiro (${theme})`, async ({ page }, info) => {
    await page.goto("/ajustes/mcp");
    await applyTheme(page, theme);
    const section = page.locator("#mcp");
    await section.locator("button[aria-pressed]").click();
    const command = section.locator("#mcp-command");
    await expect(command).toHaveValue(mcpCommand);
    expect(await command.evaluate(el => el.scrollWidth <= el.clientWidth && el.scrollHeight <= el.clientHeight)).toBe(true);
    await page.evaluate(() => Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: async (text: string) => { document.documentElement.dataset.copiedCommand = text; } } }));
    await section.getByRole("button", { name: "Copiar comando" }).click();
    await expect(section.getByRole("status")).toHaveText("Comando copiado.");
    await expect(page.locator("html")).toHaveAttribute("data-copied-command", mcpCommand);
    expect((await new AxeBuilder({ page }).include("#mcp").analyze()).violations).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    if (info.project.name === "celular") {
      const small = await section.locator("a, button, input, textarea, pre[tabindex]").evaluateAll(elements => elements.filter(el => {
        const rect = el.getBoundingClientRect();
        return el.checkVisibility() && (rect.width < 44 || rect.height < 44);
      }).map(el => el.textContent));
      expect(small).toEqual([]);
    }
    await section.screenshot({ path: info.outputPath(`mcp-${theme}.png`) });
  });
}

test("MCP mantém o comando selecionável se a cópia falhar", async ({ page }) => {
  await page.goto("/ajustes/mcp");
  const section = page.locator("#mcp");
  await section.locator("button[aria-pressed]").click();
  await page.evaluate(() => Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: async () => { throw new DOMException("bloqueado", "NotAllowedError"); } } }));
  await section.getByRole("button", { name: "Copiar comando" }).click();
  await expect(section.getByRole("alert")).toHaveText("Não foi possível copiar o comando. Selecione o texto e copie.");
  await expect(section.locator("#mcp-command")).toHaveValue(mcpCommand);
  await expect(section.getByRole("status")).toBeEmpty();
  const command = section.getByLabel("Configurar no Claude Code");
  await command.focus();
  expect(await command.evaluate((el: HTMLTextAreaElement) => el.value.slice(el.selectionStart, el.selectionEnd))).toBe(mcpCommand);
  await page.evaluate(() => Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: async () => {} } }));
  await section.getByRole("button", { name: "Copiar comando" }).click();
  await expect(section.getByRole("status")).toHaveText("Comando copiado.");
  await expect(section.getByRole("alert")).toHaveCount(0);
});

test("MCP mantém o foco e bloqueia pedidos duplicados enquanto salva", async ({ page }) => {
  let finish = () => {};
  const saving = new Promise<void>(resolve => { finish = resolve; });
  let patches = 0;
  await page.route("**/api/settings", async route => {
    if (route.request().method() === "PATCH") {
      patches++;
      await saving;
    }
    await route.fallback();
  });
  await page.goto("/ajustes/mcp");
  const toggle = page.locator("#mcp button[aria-pressed]");
  try {
    await toggle.focus();
    await toggle.press("Space");
    await expect(toggle).toHaveAttribute("aria-disabled", "true");
    await expect(toggle).toBeFocused();
    await toggle.press("Space");
    expect(patches).toBe(1);
  } finally {
    finish();
  }
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
  await expect(toggle).toHaveAttribute("aria-disabled", "false");
  await expect(toggle).toBeFocused();
});

test("MCP permite tentar de novo quando não consegue salvar", async ({ page }) => {
  await page.addInitScript(() => {
    const fetch = window.fetch.bind(window);
    let first = true;
    window.fetch = async (input, init) => {
      if (first && input === "/api/settings" && init?.method === "PATCH") {
        first = false;
        return new Response(JSON.stringify({ code: "unavailable", message: "Tente de novo." }), { status: 503 });
      }
      return fetch(input, init);
    };
  });
  await page.goto("/ajustes/mcp");
  const section = page.locator("#mcp");
  const toggle = section.locator("button[aria-pressed]");
  await toggle.click();
  await expect(section.getByRole("alert")).toHaveText("Não foi possível salvar o ajuste. Tente de novo.");
  await expect(toggle).toHaveAttribute("aria-pressed", "false");
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
  await expect(section.getByRole("alert")).toHaveCount(0);
});

test("sugestão de categoria pelo modelo local aparece desligada por padrão", async ({ page }) => {
  await page.goto("/ajustes");
  await page.getByRole("navigation", { name: "Seções de Ajustes" }).getByRole("link", { name: "Sugestão de categoria" }).click();
  const section = page.getByRole("region", { name: "Sugestão de categoria" });
  await expect(section.getByText("Desligada")).toBeVisible();
  await expect(section).toContainText("TOMORROW_PATH_LOCAL_LLM_URL");
  await expect(section).toContainText("TOMORROW_PATH_LOCAL_LLM_MODEL");
});

test("sugestão de categoria ligada mostra endereço, modelo e que nada sai do PC", async ({ page }) => {
  await page.route("**/api/money/category-suggestions/status", route => route.fulfill({ json: { enabled: true, url: "http://127.0.0.1:11434", model: "modelo-sintetico" } }));
  await page.goto("/ajustes/sugestao-categoria");
  const section = page.getByRole("region", { name: "Sugestão de categoria" });
  await expect(section.getByText("Ligada")).toBeVisible();
  await expect(section).toContainText("http://127.0.0.1:11434");
  await expect(section).toContainText("modelo-sintetico");
  await expect(section).toContainText("Nada sai deste PC");
});

test("Cotações mostra a leitura atrasada no cartão de Integrações", async ({ page }) => {
  await page.route("**/api/settings", async route => {
    const response = await route.fetch();
    const data = await response.json();
    data.integrations = data.integrations.filter((source: { name: string }) => source.name !== "quotes");
    data.integrations.push({ name: "quotes", status: "atrasada", last_success_at: "2026-10-23T11:38:00Z", last_error_code: "unavailable", detail: null });
    await route.fulfill({ json: data });
  });
  await page.goto("/ajustes/integracoes");
  const card = page.locator("#integration-quotes");
  await expect(card.locator(".ajustes__state")).toHaveText("Leitura atrasada");
  await expect(card.locator(".ajustes__state use")).toHaveAttribute("href", "#i-erro");
  await expect(card.getByText("Última leitura em 23/10 às 08:38")).toBeVisible();
});

const reviewQuotes = { tiingo_configured: true, alpha_vantage_configured: true, fallback_enabled: true, sources: [
  { name: "tiingo", status: "atrasada", last_success_at: "2026-10-23T11:38:00Z", last_error_code: "unavailable", detail: null, position_as_of: "2026-10-23" },
  { name: "ptax", status: "ok", last_success_at: "2026-10-23T11:38:00Z", last_error_code: null, detail: null, position_as_of: "2026-10-23" },
  { name: "alpha_vantage", status: "erro", last_success_at: null, last_error_code: "unavailable", detail: null, position_as_of: null },
] };

for (const theme of ["Dia", "Noite"]) {
  test(`Cotações distingue falha inicial com ícone e texto (${theme})`, async ({ page }, info) => {
    await page.route("**/api/quotes", route => route.fulfill({ json: reviewQuotes }));
    await page.goto("/ajustes/cotacoes");
    await applyTheme(page, theme);
    const section = page.locator("#cotacoes");
    const tiingo = section.getByRole("article").filter({ has: page.getByRole("heading", { name: "Tiingo", exact: true }) });
    const alpha = section.getByRole("article").filter({ has: page.getByRole("heading", { name: "Alpha Vantage", exact: true }) });
    await expect(tiingo.locator(".ajustes__state")).toHaveText("Sem atualização desde 23/10");
    await expect(tiingo.locator(".ajustes__state use")).toHaveAttribute("href", "#i-erro");
    await expect(alpha.locator(".ajustes__state")).toHaveText("Não foi possível atualizar");
    await expect(alpha.locator(".ajustes__state use")).toHaveAttribute("href", "#i-erro");
    await expect(alpha.getByText("Nenhuma leitura registrada", { exact: true })).toHaveCount(1);
    const ptax = section.getByRole("article").filter({ has: page.getByRole("heading", { name: "Banco Central · PTAX de venda", exact: true }) });
    await expect(ptax.locator(".ajustes__state use")).toHaveAttribute("href", "#i-ajustes");
    expect((await new AxeBuilder({ page }).include("#cotacoes").analyze()).violations).toEqual([]);
    await section.screenshot({ path: info.outputPath(`cotacoes-estados-${theme}.png`) });
  });
}

for (const [provider, label] of [["tiingo", "Tiingo"], ["alpha_vantage", "Alpha Vantage"]]) {
  test(`Cotações identifica erro ao salvar e remover a chave do ${label}`, async ({ page }) => {
    await page.route("**/api/quotes", route => route.fulfill({ json: reviewQuotes }));
    await page.route(`**/api/quotes/keys/${provider}`, route => route.fulfill({ json: null }));
    await page.goto("/ajustes/cotacoes");
    const input = page.getByLabel(`Chave do ${label}`, { exact: true });
    const form = page.locator("form").filter({ has: input });
    await input.fill("chave-sintetica-revisao");
    await form.getByRole("button", { name: `Salvar chave do ${label}`, exact: true }).click();
    await expect(form.getByRole("alert")).toHaveText(`Não foi possível salvar a chave do ${label}. Tente de novo.`);
    await expect(input).toHaveAttribute("aria-describedby", `key-error-${provider}`);
    await expect(input).toHaveAttribute("aria-invalid", "true");
    await expect(input).toHaveValue("chave-sintetica-revisao");
    await form.getByRole("button", { name: `Remover chave do ${label}`, exact: true }).click();
    await expect(form.getByRole("alert")).toHaveText(`Não foi possível remover a chave do ${label}. Tente de novo.`);
  });
}

test("Cotações identifica erro ao mudar a reserva e atualizar", async ({ page }) => {
  await page.route("**/api/quotes", route => route.fulfill({ json: { ...reviewQuotes, fallback_enabled: false } }));
  await page.route("**/api/quotes/fallback", route => route.fulfill({ json: null }));
  await page.route("**/api/quotes/refresh", route => route.fulfill({ json: null }));
  await page.goto("/ajustes/cotacoes");
  const section = page.locator("#cotacoes");
  await section.getByRole("button", { name: /reserva/i }).click();
  await expect(section.getByRole("alert")).toHaveText("Não foi possível ligar a fonte de reserva. Tente de novo.");
  await section.getByRole("button", { name: "Atualizar cotações", exact: true }).click();
  await expect(section.getByRole("alert")).toHaveText("Não foi possível atualizar as cotações. Tente de novo.");
});

test("Cotações deixa a chave e a reserva junto da fonte e explica a falta da chave", async ({ page }) => {
  await page.route("**/api/quotes", route => route.fulfill({ json: { ...reviewQuotes, tiingo_configured: false, alpha_vantage_configured: false, fallback_enabled: false } }));
  await page.goto("/ajustes/cotacoes");
  const section = page.locator("#cotacoes");
  const tiingo = section.getByRole("article").filter({ has: page.getByRole("heading", { name: "Tiingo", exact: true }) });
  await expect(tiingo.getByText("Desligada: falta a chave do Tiingo.", { exact: true })).toBeVisible();
  await expect(tiingo.getByLabel("Chave do Tiingo", { exact: true })).toBeVisible();
  const alpha = section.getByRole("article").filter({ has: page.getByRole("heading", { name: "Alpha Vantage", exact: true }) });
  await expect(alpha.getByLabel("Chave do Alpha Vantage", { exact: true })).toBeVisible();
  await expect(alpha.getByRole("button", { name: /reserva/i })).toHaveAttribute("aria-pressed", "false");
  const ptax = section.getByRole("article").filter({ has: page.getByRole("heading", { name: "Banco Central · PTAX de venda", exact: true }) });
  await expect(ptax.getByText("Sem chave.", { exact: true })).toBeVisible();
  await expect(ptax.locator("form")).toHaveCount(0);
});

test("Cotações avisa quando a CoinGecko não escolhe entre moedas com o mesmo símbolo", async ({ page }) => {
  const coingecko = { name: "coingecko", status: "atrasada", last_success_at: null, last_error_code: "invalid_response", detail: null, position_as_of: null };
  await page.route("**/api/quotes", route => route.fulfill({ json: { ...reviewQuotes, sources: [...reviewQuotes.sources, coingecko] } }));
  await page.goto("/ajustes/cotacoes");
  const card = page.locator("#cotacoes").getByRole("article").filter({ has: page.getByRole("heading", { name: "CoinGecko", exact: true }) });
  await expect(card.getByText("mais de uma moeda com esse símbolo", { exact: false })).toBeVisible();
});
