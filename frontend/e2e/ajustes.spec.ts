import AxeBuilder from "@axe-core/playwright";
import { test, expect } from "./fixtures";

const mcpCommand = 'claude mcp add --transport stdio --scope user tomorrowpath -- uv --directory "C:\\Projetos\\TomorrowPath\\instalacao-sintetica-com-caminho-longo" run tomorrowpath-mcp';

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

test("Claude MCP abre pelo sumário e só liga por escolha explícita", async ({ page }, testInfo) => {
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
  await page.goto("/ajustes#mcp");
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
  await page.goto("/ajustes#mcp");
  const section = page.locator("#mcp");
  await expect(section.getByText("As respostas destas ferramentas são enviadas ao Claude quando ele as usa.", { exact: false })).toHaveCount(0);
  await expect(section).toContainText("Quando o Claude usa estas ferramentas, as respostas delas vão para a Anthropic junto com a conversa. Ligue só se quiser isso.");
  await expect(section).toContainText("Antes de ligar, confira em claude.ai que o uso das conversas para treino está desligado.");
});

test("MCP informa o alcance e nomeia a decisão de acesso", async ({ page }) => {
  await page.goto("/ajustes#mcp");
  const section = page.locator("#mcp");
  await expect(section).toContainText("Deixa o Claude ler suas fichas de semana e mês, metas e lançamentos mascarados. Nada muda seus dados. Sono, chaves e senhas ficam de fora.");
  await expect(section.getByRole("button", { name: "Deixar o Claude ler o TomorrowPath" })).toBeVisible();
  await expect(page.locator("#integration-mcp").getByRole("link", { name: "Ver o acesso do Claude" })).toHaveAttribute("href", "#mcp");
});

for (const theme of ["Dia", "Noite"]) {
  test(`MCP mostra e copia o comando inteiro (${theme})`, async ({ page }, info) => {
    await page.goto("/ajustes#mcp");
    await page.getByRole("group", { name: "Tema", exact: true }).getByRole("button", { name: theme, exact: true }).click();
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
  await page.goto("/ajustes#mcp");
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
  await page.goto("/ajustes#mcp");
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
  await page.goto("/ajustes#mcp");
  const section = page.locator("#mcp");
  const toggle = section.locator("button[aria-pressed]");
  await toggle.click();
  await expect(section.getByRole("alert")).toHaveText("Não foi possível salvar o ajuste. Tente de novo.");
  await expect(toggle).toHaveAttribute("aria-pressed", "false");
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
  await expect(section.getByRole("alert")).toHaveCount(0);
});
