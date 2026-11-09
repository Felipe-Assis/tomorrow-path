import AxeBuilder from "@axe-core/playwright";
import { test, expect } from "./fixtures";
import { portfolio, investmentSettings } from "./investimentos-data";

const linked = {
  goal_id: 1, revision: 2, title: "Reserva de emergência", target_cents: 6000000,
  contribution_cents: 140000, guardado_cents: 3840000, vale_hoje_cents: 3918000,
  month_saved_cents: 140000, month_status: "no_ritmo", observed_at: "2026-10-23T12:00:00Z",
  quality: "measured", stale: false, has_crypto: false,
  pairs: [{ account_id: 1, asset_id: 3 }],
  options: [
    { account_id: 1, asset_id: 3, account_name: "B3", asset_name: "Tesouro Selic", primary_goal_id: 1 },
    { account_id: 1, asset_id: 6, account_name: "B3", asset_name: "CDB Inter", primary_goal_id: null },
    { account_id: 3, asset_id: 8, account_name: "OKX", asset_name: "Bitcoin", primary_goal_id: 9 },
  ],
};

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-10-24T11:40:00Z"));
  await page.route("**/api/settings", route => route.fulfill({ json: { ...investmentSettings, reserve_goal_id: 1 } }));
  await page.route("**/api/investments/overview*", route => route.fulfill({ json: portfolio() }));
  await page.route("**/api/goals/1/portfolio*", route => route.fulfill({ json: linked }));
});

for (const theme of ["light", "dark"]) {
  test(`reserva ligada mostra guardado e permite escolher pares (${theme})`, async ({ page }, info) => {
    await page.route("**/api/settings", route => route.fulfill({ json: { ...investmentSettings, reserve_goal_id: 1, theme } }));
    await page.goto("/dinheiro/investimentos");
    const region = page.getByRole("region", { name: "Reserva de emergência", exact: true });
    await expect(region).toContainText("38.400,00");
    await expect(region).toContainText("39.180,00");
    await expect(region.getByRole("link", { name: "Ver a meta" })).toHaveAttribute("href", "/metas/1");
    await region.getByRole("button", { name: "Escolher os investimentos da reserva" }).click();
    const cdb = region.getByRole("checkbox", { name: "B3 · CDB Inter", exact: true });
    await cdb.check();
    await expect(region.getByRole("checkbox", { name: /Bitcoin/ })).toBeDisabled();
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    if (info.project.name === "celular") {
      for (const control of await region.locator("input,button,a").all()) {
        const box = await control.boundingBox();
        if (box) { expect(box.width).toBeGreaterThanOrEqual(44); expect(box.height).toBeGreaterThanOrEqual(44); }
      }
    }
    let saved = false;
    await page.route("**/api/goals/1/portfolio*", async route => {
      if (route.request().method() === "PUT") {
        expect(route.request().postDataJSON()).toEqual({ expected_revision: 2, pairs: [{ account_id: 1, asset_id: 3 }, { account_id: 1, asset_id: 6 }] });
        saved = true;
      }
      await route.fulfill({ json: { ...linked, revision: 3 } });
    });
    await region.getByRole("button", { name: "Salvar investimentos da reserva" }).click();
    await expect(region.getByRole("status").filter({ hasText: "Investimentos da reserva salvos." })).toBeVisible();
    expect(saved).toBe(true);
    await page.screenshot({ path: info.outputPath(`goal-portfolio-${theme}.png`), fullPage: true });
  });
}

test("sem atualização preserva a data e cripto explica uma vez", async ({ page }) => {
  await page.route("**/api/goals/1/portfolio*", route => route.fulfill({ json: { ...linked, stale: true, has_crypto: true, vale_hoje_cents: null } }));
  await page.goto("/dinheiro/investimentos");
  const region = page.getByRole("region", { name: "Reserva de emergência", exact: true });
  await expect(region).toContainText("23/10");
  await expect(region).toContainText("38.400,00");
  await expect(region.getByText(/vale mais ou menos conforme o preço/)).toHaveCount(1);
  await expect(region).toContainText("sem dado");
});

test("Ajustes aponta para a meta e retira o formulário do alvo", async ({ page }) => {
  await page.goto("/ajustes/aparencia");
  await expect(page.getByRole("link", { name: "Ver a meta" })).toHaveAttribute("href", "/metas/1");
  await expect(page.getByLabel("Valor alvo em reais")).toHaveCount(0);
});

test("conflito mantém a seleção e não anuncia salvamento", async ({ page }) => {
  // Mesmo padrão da edição de saldo: 409 no fetch, sem erro de recurso do Chromium.
  await page.addInitScript(() => {
    const fetch = window.fetch.bind(window);
    window.fetch = async (input, init) => input === "/api/goals/1/portfolio" && init?.method === "PUT"
      ? new Response(JSON.stringify({ code: "revision_conflict", message: "A meta mudou." }), { status: 409 })
      : fetch(input, init);
  });
  await page.goto("/dinheiro/investimentos");
  const region = page.getByRole("region", { name: "Reserva de emergência", exact: true });
  await region.getByRole("button", { name: "Escolher os investimentos da reserva" }).click();
  await region.getByRole("checkbox", { name: "B3 · CDB Inter", exact: true }).check();
  await region.getByRole("button", { name: "Salvar investimentos da reserva" }).click();
  await expect(region.getByRole("alert")).toContainText("A meta ou os investimentos mudaram");
  await expect(region.getByRole("checkbox", { name: "B3 · CDB Inter", exact: true })).toBeChecked();
  await expect(region).not.toContainText("Investimentos da reserva salvos.");
  await region.getByRole("button", { name: "Fechar seleção" }).click();
  await expect(region.getByRole("button", { name: "Escolher os investimentos da reserva" })).toBeFocused();
});

for (const theme of ["light", "dark"]) {
  test(`divide um par entre metas e valida a soma (${theme})`, async ({ page }, info) => {
    await page.route("**/api/settings", route => route.fulfill({ json: { ...investmentSettings, reserve_goal_id: 1, theme } }));
    await page.route("**/api/goals", route => route.fulfill({ json: [
      { id: 1, title: "Reserva de emergência", unit: "BRL", state: "ativa", revision: 2 },
      { id: 2, title: "Curso", unit: "BRL", state: "ativa", revision: 1 },
    ] }));
    await page.route("**/api/goals/1/portfolio*", route => route.fulfill({ json: {
      ...linked,
      options: [{ ...linked.options[0], allocations: [{ goal_id: 1, expected_revision: 2, fraction: "1" }] }],
    } }));
    await page.goto("/dinheiro/investimentos");
    const region = page.getByRole("region", { name: "Reserva de emergência", exact: true });
    await region.getByRole("button", { name: "Escolher os investimentos da reserva" }).click();
    await region.getByRole("button", { name: /Dividir entre metas/ }).click();
    await region.getByRole("checkbox", { name: "Curso", exact: true }).check();
    const reservePercent = region.getByLabel("Parte desta meta (%) · Reserva de emergência", { exact: true });
    const coursePercent = region.getByLabel("Parte desta meta (%) · Curso", { exact: true });
    await reservePercent.fill("60");
    await coursePercent.fill("30");
    await expect(region.getByText("Soma: 90% de 100%", { exact: true })).toBeVisible();
    await region.getByRole("button", { name: "Salvar a divisão", exact: true }).click();
    await expect(region.getByRole("alert")).toHaveText("A soma precisa dar 100%.");
    await expect(reservePercent).toBeFocused();
    await coursePercent.fill("40");
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    if (info.project.name === "celular") {
      for (const control of await region.locator("input,button,a").all()) {
        const box = await control.boundingBox();
        if (box) { expect(box.width).toBeGreaterThanOrEqual(44); expect(box.height).toBeGreaterThanOrEqual(44); }
      }
    }
    let saved = false;
    await page.route("**/api/goals/portfolio/allocation", async route => {
      expect(route.request().postDataJSON()).toEqual({
        account_id: 1, asset_id: 3,
        allocations: [
          { goal_id: 1, expected_revision: 2, fraction: "0.600000" },
          { goal_id: 2, expected_revision: 1, fraction: "0.400000" },
        ], removed: [],
      });
      saved = true;
      await route.fulfill({ json: [] });
    });
    await page.screenshot({ path: info.outputPath(`goal-allocation-editor-${theme}.png`), fullPage: true });
    await region.getByRole("button", { name: "Salvar a divisão", exact: true }).click();
    await expect(region.getByRole("status").filter({ hasText: "Divisão salva." })).toBeVisible();
    expect(saved).toBe(true);
    await page.screenshot({ path: info.outputPath(`goal-allocation-${theme}.png`), fullPage: true });
  });
}

test("conflito no rateio preserva percentuais e exige atualizar", async ({ page }) => {
  await page.route("**/api/goals", route => route.fulfill({ json: [{ id: 1, title: "Reserva de emergência", unit: "BRL", state: "ativa", revision: 2 }] }));
  await page.route("**/api/goals/1/portfolio*", route => route.fulfill({ json: {
    ...linked, options: [{ ...linked.options[0], allocations: [{ goal_id: 1, expected_revision: 2, fraction: "1" }] }],
  } }));
  await page.addInitScript(() => {
    const fetch = window.fetch.bind(window);
    window.fetch = async (input, init) => input === "/api/goals/portfolio/allocation" && init?.method === "PUT"
      ? new Response(JSON.stringify({ code: "revision_conflict", message: "A meta mudou." }), { status: 409 })
      : fetch(input, init);
  });
  await page.goto("/dinheiro/investimentos");
  const region = page.getByRole("region", { name: "Reserva de emergência", exact: true });
  await region.getByRole("button", { name: "Escolher os investimentos da reserva" }).click();
  await region.getByRole("button", { name: /Dividir entre metas/ }).click();
  await region.getByRole("button", { name: "Salvar a divisão", exact: true }).click();
  await expect(region.getByRole("alert")).toContainText("A meta ou os investimentos mudaram");
  await expect(region.getByLabel("Parte desta meta (%) · Reserva de emergência", { exact: true })).toHaveValue("100");
  await expect(region.getByRole("button", { name: "Salvar a divisão", exact: true })).toBeDisabled();
});

test("percentuais decimais existentes continuam editáveis", async ({ page }) => {
  await page.route("**/api/goals", route => route.fulfill({ json: [
    { id: 1, title: "Reserva de emergência", unit: "BRL", state: "ativa", revision: 2 },
    { id: 2, title: "Curso", unit: "BRL", state: "ativa", revision: 1 },
  ] }));
  await page.route("**/api/goals/1/portfolio*", route => route.fulfill({ json: {
    ...linked, options: [{ ...linked.options[0], allocations: [
      { goal_id: 1, expected_revision: 2, fraction: "0.07" },
      { goal_id: 2, expected_revision: 1, fraction: "0.93" },
    ] }],
  } }));
  await page.goto("/dinheiro/investimentos");
  const region = page.getByRole("region", { name: "Reserva de emergência", exact: true });
  await region.getByRole("button", { name: "Escolher os investimentos da reserva" }).click();
  await region.getByRole("button", { name: /Dividir entre metas/ }).click();
  await expect(region.locator("legend")).toBeFocused();
  await expect(region.getByLabel("Parte desta meta (%) · Reserva de emergência", { exact: true })).toHaveValue("7");
  await expect(region.getByLabel("Parte desta meta (%) · Curso", { exact: true })).toHaveValue("93");
});

test("seleção na tela grava o progresso no banco descartável", async ({ page }, info) => {
  // O banco do e2e é compartilhado entre projetos e repetições: nomes únicos evitam itens duplicados.
  const tag = `${info.project.name}-${Date.now()}`;
  await page.unroute("**/api/settings");
  await page.unroute("**/api/investments/overview*");
  await page.unroute("**/api/goals/1/portfolio*");
  const headers = { "X-TomorrowPath": "1" };
  const settings = await (await page.request.get("/api/settings")).json();
  const updated = await page.request.patch("/api/settings", { headers, data: { expected_revision: settings.revision, reserve_target_cents: 6000000 } });
  expect(updated.ok()).toBe(true);
  const goalId = (await updated.json()).reserve_goal_id;
  const account = await page.request.post("/api/money/accounts", { headers, data: { name: `B3 sintética ${tag}`, kind: "investimento", custodian: "B3", opening_date: "2026-01-01" } });
  expect(account.ok()).toBe(true);
  const accountId = (await account.json()).id;
  const asset = await page.request.post("/api/investments/assets", { headers, data: { name: `Tesouro sintético ${tag}`, kind: "tesouro", market: "b3", quote_currency: "BRL", price_source: "nenhuma" } });
  expect(asset.ok()).toBe(true);
  const assetId = (await asset.json()).id;
  const position = await page.request.put("/api/investments/positions/manual", { headers, data: { account_id: accountId, asset_id: assetId, as_of: "2026-10-23", applied_cents: 3840000, value_cents: 3918000 } });
  expect(position.ok()).toBe(true);
  await page.goto("/dinheiro/investimentos");
  const region = page.getByRole("region", { name: "Reserva de emergência", exact: true });
  await region.getByRole("button", { name: "Escolher os investimentos da reserva" }).click();
  await region.getByRole("checkbox", { name: `B3 sintética ${tag} · Tesouro sintético ${tag}`, exact: true }).check();
  await region.getByRole("button", { name: "Salvar investimentos da reserva" }).click();
  await expect(region).toContainText("38.400,00");
  await expect(region).toContainText("39.180,00");
  const goal = await (await page.request.get(`/api/goals/${goalId}`)).json();
  expect(goal.current_progress.source).toBe("carteira");
  expect(goal.current_progress.value).toBe("3840000");

  const other = await page.request.post("/api/goals", { headers, data: {
    area_id: goal.area_id, title: `Curso ${tag}`, unit: "BRL", target: 1000000,
    start_date: "2026-01-01", remaining_minutes: 0,
  } });
  expect(other.ok()).toBe(true);
  const otherId = (await other.json()).id;
  await region.getByRole("button", { name: "Escolher os investimentos da reserva" }).click();
  await region.getByRole("button", { name: `Dividir entre metas · B3 sintética ${tag} · Tesouro sintético ${tag}`, exact: true }).click();
  await region.getByRole("checkbox", { name: `Curso ${tag}`, exact: true }).check();
  await region.getByLabel("Parte desta meta (%) · Reserva de emergência", { exact: true }).fill("60");
  await region.getByLabel(`Parte desta meta (%) · Curso ${tag}`, { exact: true }).fill("40");
  await region.getByRole("button", { name: "Salvar a divisão", exact: true }).click();
  await expect(region.getByRole("status").filter({ hasText: "Divisão salva." })).toBeVisible();
  await expect(region).toContainText("23.040,00");
  const firstAfter = await (await page.request.get(`/api/goals/${goalId}`)).json();
  const secondAfter = await (await page.request.get(`/api/goals/${otherId}`)).json();
  expect(firstAfter.current_progress.value).toBe("2304000");
  expect(secondAfter.current_progress.value).toBe("1536000");
  await page.goto(`/metas/${otherId}`);
  await expect(page.getByRole("heading", { name: "De onde vem", exact: true })).toBeVisible();
  await expect(page.getByText(`Tesouro sintético ${tag} · B3 sintética ${tag} · 40%`, { exact: true })).toBeVisible();
  await page.getByRole("button", { name: `Mudar a divisão · B3 sintética ${tag} · Tesouro sintético ${tag}`, exact: true }).click();
  await expect(page.getByLabel(`Parte desta meta (%) · Curso ${tag}`, { exact: true })).toHaveValue("40");
  await page.getByRole("button", { name: "Fechar seleção", exact: true }).click();
  await expect(page.getByRole("button", { name: `Mudar a divisão · B3 sintética ${tag} · Tesouro sintético ${tag}`, exact: true })).toBeFocused();
});

test("salvar divisão preserva marcações pendentes da reserva e usa a revisão nova", async ({ page }) => {
  let current = { ...linked, pairs: [{ account_id: 1, asset_id: 3, fraction: "1" }], options: [
    { ...linked.options[0], allocations: [{ goal_id: 1, expected_revision: 2, fraction: "1" }] },
    { ...linked.options[1], allocations: [] },
  ] };
  await page.route("**/api/goals", route => route.fulfill({ json: [
    { id: 1, title: "Reserva de emergência", unit: "BRL", state: "ativa", revision: 2 },
    { id: 2, title: "Curso", unit: "BRL", state: "ativa", revision: 1 },
  ] }));
  let savedSelection = false;
  await page.route("**/api/goals/1/portfolio*", async route => {
    if (route.request().method() === "PUT") {
      expect(route.request().postDataJSON()).toEqual({ expected_revision: 3, pairs: [
        { account_id: 1, asset_id: 3, fraction: "0.6" }, { account_id: 1, asset_id: 6 },
      ] });
      savedSelection = true;
    }
    await route.fulfill({ json: current });
  });
  await page.route("**/api/goals/portfolio/allocation", async route => {
    current = { ...current, revision: 3, pairs: [{ account_id: 1, asset_id: 3, fraction: "0.6" }], options: [
      { ...current.options[0], allocations: [
        { goal_id: 1, expected_revision: 3, fraction: "0.6" }, { goal_id: 2, expected_revision: 2, fraction: "0.4" },
      ] }, current.options[1],
    ] };
    await route.fulfill({ json: [current] });
  });
  await page.goto("/dinheiro/investimentos");
  const region = page.getByRole("region", { name: "Reserva de emergência", exact: true });
  await region.getByRole("button", { name: "Escolher os investimentos da reserva" }).click();
  await region.getByRole("checkbox", { name: "B3 · CDB Inter", exact: true }).check();
  await region.getByRole("button", { name: /Dividir entre metas.*Tesouro/ }).click();
  await region.getByRole("checkbox", { name: "Curso", exact: true }).check();
  await region.getByRole("textbox").nth(0).fill("60");
  await region.getByRole("textbox").nth(1).fill("40");
  await region.getByRole("button", { name: /^Salvar(?: a divisão)?$/ }).click();
  await expect(region.getByRole("status").filter({ hasText: "Divisão salva." })).toBeVisible();
  await expect(region.getByRole("checkbox", { name: "B3 · CDB Inter", exact: true })).toBeChecked();
  const shared = region.getByRole("checkbox", { name: /Tesouro Selic.*dividido entre 2 metas/ });
  await expect(shared).toBeChecked();
  await expect(shared).toBeDisabled();
  await expect(region).toContainText("Parte desta meta (%): 60%");
  await expect(region.locator(".investments__source").first()).toContainText("Tesouro Selic · B3 · 60%");
  await expect(region).not.toContainText("Investimentos da reserva salvos.");
  await region.getByRole("button", { name: "Salvar investimentos da reserva" }).click();
  await expect(region.getByRole("status").filter({ hasText: "Investimentos da reserva salvos." })).toBeVisible();
  expect(savedSelection).toBe(true);
});
