import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import type { components } from "../src/api/types";
import { test, expect } from "./fixtures";

type State = components["schemas"]["PluggyOut"];

async function richState(page: Page, count = 2, pending = 0) {
  let state: State = {
    enabled: true, client_id: "fake-client", revision: 1, batch_ids: pending ? [7] : [], pending_count: pending,
    items: Array.from({ length: count }, (_, index) => ({
      item_id: `fake-${index}`, label: index === 0 ? "Banco do Brasil" : index === 1 ? "Nubank" : `Banco ${index}`,
      status: index === 0 ? "precisa_entrar" : "ok", last_success_at: "2026-10-28T12:00:00Z",
      bank_updated_at: index === 0 ? "2026-10-20T12:00:00Z" : "2026-10-28T12:00:00Z",
      consent_expires_at: null, error_code: null,
      accounts: [{ external_id: `fake-account-${index}`, name: "Conta corrente", type: "BANK", account_id: 1 }],
    })),
    missing: [1, 2].map(id => ({ transaction_id: id, revision: 1, posted_on: "2026-10-20", description: `Compra sintética ${id}`, amount_cents: -100 })),
  };
  const disconnected: string[] = [];
  await page.clock.setFixedTime(new Date("2026-10-28T12:00:00Z"));
  await page.route("**/api/pluggy", route => route.fulfill({ json: state }));
  await page.route("**/api/money/accounts", route => route.fulfill({ json: [{ id: 1, name: "BB corrente", kind: "corrente", currency: "BRL", archived_at: null }] }));
  await page.route("**/api/pluggy/items/*", async route => {
    state = { ...state, items: state.items.filter(item => !route.request().url().endsWith(item.item_id)) };
    await route.fulfill({ json: state });
  });
  await page.route("**/api/pluggy/missing/*", async route => {
    state = { ...state, missing: state.missing.filter(item => !route.request().url().endsWith(`/${item.transaction_id}`)) };
    await route.fulfill({ json: state });
  });
  await page.route("**/api/pluggy/disconnect", async route => {
    disconnected.push("disconnect"); state = { ...state, enabled: false };
    await route.fulfill({ json: state });
  });
  await page.goto("/ajustes");
  await page.getByRole("navigation", { name: "Seções de Ajustes" }).getByRole("link", { name: "Meu Pluggy", exact: true }).click();
  const section = page.getByRole("region", { name: "Meu Pluggy", exact: true });
  await expect(section.getByRole("heading", { name: "Banco do Brasil", exact: true })).toBeVisible();
  return { section, disconnected };
}

test("Revisar leva à importação do mês atual", async ({ page }) => {
  const { section } = await richState(page, 2, 3);
  await expect(section.getByRole("link", { name: "Revisar", exact: true })).toHaveAttribute("href", "/mes/2026-10/importacao");
});

test("M1 confirmações devolvem o foco e remoções seguem para o próximo item", async ({ page }, info) => {
  const { section } = await richState(page);
  if (info.project.name === "celular") expect(await section.locator('[tabindex="-1"]').evaluateAll(elements => elements.map(el => el.getBoundingClientRect().height).filter(height => height < 44))).toEqual([]);
  const bank = section.getByRole("article", { name: "Banco do Brasil", exact: true });
  const remove = bank.getByRole("button", { name: "Remover conexão", exact: true }).first();
  await remove.focus(); await page.keyboard.press("Enter");
  const cancel = bank.getByRole("button", { name: "Manter", exact: true });
  await cancel.focus(); await page.keyboard.press("Enter");
  await expect(remove).toBeFocused();
  await page.keyboard.press("Enter");
  const confirm = bank.locator(".button--danger");
  await confirm.focus(); await page.keyboard.press("Enter");
  await expect(section.getByRole("article", { name: "Nubank", exact: true }).getByRole("button", { name: "Remover conexão", exact: true })).toBeFocused();
  const missing = section.getByRole("article").filter({ hasText: "Compra sintética 1" });
  const erase = missing.getByRole("button", { name: "Apagar", exact: true });
  await erase.focus(); await page.keyboard.press("Enter");
  await missing.getByRole("button", { name: "Manter lançamento", exact: true }).focus(); await page.keyboard.press("Enter");
  await expect(erase).toBeFocused();
  await page.keyboard.press("Enter");
  await missing.getByRole("button", { name: "Apagar lançamento", exact: true }).focus(); await page.keyboard.press("Enter");
  const remaining = section.getByRole("article").filter({ hasText: "Compra sintética 2" });
  await expect(remaining.getByRole("heading")).toBeFocused();
  await remaining.getByRole("button", { name: "Manter", exact: true }).focus(); await page.keyboard.press("Enter");
  await expect(section.getByRole("heading", { name: "Meu Pluggy", exact: true })).toBeFocused();
  const last = section.getByRole("article", { name: "Nubank", exact: true });
  await last.getByRole("button", { name: "Remover conexão", exact: true }).click();
  await last.locator(".button--danger").click();
  await expect(section.getByRole("heading", { name: "Meu Pluggy", exact: true })).toBeFocused();
});

test("M2 erros e sucesso ficam junto do formulário e dos campos", async ({ page }) => {
  const { section } = await richState(page);
  const secret = section.getByLabel("Client Secret", { exact: true });
  const credentials = section.locator("form").filter({ has: page.getByLabel("Client Secret", { exact: true }) });
  await credentials.getByRole("button", { name: "Salvar credenciais" }).click();
  await expect(secret).toHaveAttribute("aria-invalid", "true");
  const errorId = await secret.getAttribute("aria-describedby");
  expect(errorId).toBeTruthy();
  await expect(credentials.locator(`[id="${errorId}"]`)).toHaveAttribute("role", "alert");
  await expect(secret).toBeFocused();
  await page.route("**/api/pluggy/credentials", route => route.fulfill({ json: { enabled: true, client_id: "fake-client", revision: 2, batch_ids: [], pending_count: 0, items: [], missing: [] } }));
  await secret.fill("fake-secret");
  await credentials.getByRole("button", { name: "Salvar credenciais" }).click();
  await expect(credentials.getByRole("status")).toHaveText("Credenciais salvas.");
  const bankName = section.getByLabel("Banco", { exact: true });
  await section.getByRole("button", { name: "Adicionar banco" }).click();
  await expect(bankName).toHaveAttribute("aria-invalid", "true");
  const bankForm = section.locator("form").filter({ has: page.getByLabel("Banco", { exact: true }) });
  await expect(bankForm.getByRole("alert")).toBeVisible();
  await bankName.fill("Banco sintético");
  await section.getByLabel("Código da conexão (Item ID)").fill("fake-item");
  await page.evaluate(() => {
    const original = window.fetch.bind(window);
    window.fetch = async (input, init) => input === "/api/pluggy/items" && init?.method === "POST"
      ? new Response(JSON.stringify({ code: "pluggy_item_exists", message: "Esse banco já está ligado ao TomorrowPath." }), { status: 409 })
      : original(input, init);
  });
  await bankForm.getByRole("button", { name: "Adicionar banco" }).click();
  await expect(bankForm.getByRole("alert")).toHaveText("Esse banco já está ligado ao TomorrowPath.");
});

test("M3 desligar exige confirmação e cancelar preserva o segredo", async ({ page }) => {
  const { section, disconnected } = await richState(page);
  const off = section.getByRole("button", { name: "Desligar Meu Pluggy", exact: true });
  await off.click();
  await expect(section.getByText("Desligar o Meu Pluggy? O segredo sai do cofre deste PC; os lançamentos continuam.", { exact: true })).toBeVisible();
  expect(disconnected).toEqual([]);
  await section.getByRole("button", { name: "Manter ligado", exact: true }).click();
  await expect(off).toBeFocused();
  expect(disconnected).toEqual([]);
  await off.click(); await section.getByRole("button", { name: "Sim, desligar", exact: true }).click();
  await expect(section.getByText("Meu Pluggy desligado", { exact: true })).toBeVisible();
  expect(disconnected).toEqual(["disconnect"]);
});

test("M4 banco parado tem aviso, ícone e cor nos dois temas", async ({ page }, info) => {
  const { section } = await richState(page);
  const bank = section.getByRole("article", { name: "Banco do Brasil", exact: true });
  const notice = bank.locator(".notice--attention");
  await expect(notice).toHaveText("O Banco do Brasil parou de atualizar em 20/10. Abra o Meu Pluggy e entre de novo no banco. Os lançamentos até 20/10 continuam aqui.");
  await expect(bank.locator("use[href='#i-atencao']").first()).toBeAttached();
  const healthy = section.getByRole("article", { name: "Nubank", exact: true });
  await expect(healthy.locator("use[href='#i-concluido']")).toBeAttached();
  for (const theme of ["light", "dark"]) {
    await page.evaluate(theme => { document.documentElement.dataset.theme = theme; }, theme);
    const attention = await bank.locator(".pluggy__state .icon").evaluate(el => getComputedStyle(el).color);
    const done = await healthy.locator(".pluggy__state .icon").evaluate(el => getComputedStyle(el).color);
    expect(attention).not.toBe(done);
    expect((await new AxeBuilder({ page }).include("#pluggy").analyze()).violations).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.screenshot({ path: info.outputPath(`pluggy-${theme}.png`), fullPage: true });
  }
});

test("M5 mapa e cartão mostram Meu Pluggy com estado e título acessível", async ({ page }) => {
  await richState(page);
  await page.goto("/ajustes/integracoes");
  const map = page.getByRole("region", { name: "Na internet", exact: true });
  await expect(map.getByRole("link", { name: "Meu Pluggy", exact: true })).toBeVisible();
  const card = page.getByRole("article", { name: "Meu Pluggy", exact: true });
  await expect(card).toHaveAttribute("aria-labelledby", "title-pluggy");
  await expect(card.getByText("Banco do Brasil sem atualizar desde 20/10", { exact: true })).toBeVisible();
});

test("M6 cofre e limite ficam explícitos depois de salvar", async ({ page }) => {
  const { section } = await richState(page, 5);
  await expect(section.getByText("Guardado no cofre do Windows", { exact: true })).toBeVisible();
  await expect(section.getByText("5 de 5 bancos", { exact: true })).toBeVisible();
  await expect(section.getByText("Para trocar o Client ID, cole o Client Secret de novo.", { exact: true })).toBeVisible();
  const add = section.getByRole("button", { name: "Adicionar banco" });
  await expect(add).toBeDisabled();
  const form = section.locator("form").filter({ has: page.getByRole("button", { name: "Adicionar banco" }) });
  await expect(form.getByText("O limite de 5 bancos foi atingido. Remova uma conexão para adicionar outro.", { exact: true })).toBeVisible();
});
