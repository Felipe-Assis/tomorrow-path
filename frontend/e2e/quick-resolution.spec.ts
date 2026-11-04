import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { accounts, categories, limits, transactions, type Transaction } from "./dinheiro-data";

async function setup(page: Page, stale = false, total = 3) {
  const base = transactions()[0];
  let rows: Transaction[] = [
    { ...base, id: 101, description_original: "LOJA 24 PARC 01/03", description_normalized: "LOJA 24 PARC 01/03", category_id: 3, category_source: "regra" },
    { ...base, id: 102, description_original: "LOJA 24 PARC 02/03", description_normalized: "LOJA 24 PARC 02/03", posted_on: "2026-10-22" },
    { ...base, id: 103, account_id: 2, description_original: "OUTRA LOJA", description_normalized: "OUTRA LOJA", category_id: 3 },
    { ...base, id: 104, review_state: "revisado", category_id: 9 },
  ];
  const writes: { items: { transaction_id: number; expected_revision: number; category_id: number }[]; rules: unknown[] }[] = [];
  const reads: URL[] = [];
  let fail = stale;
  await page.route("**/api/**", async route => {
    const url = new URL(route.request().url());
    const path = url.pathname;
    if (!path.startsWith("/api/")) return route.continue();
    if (path === "/api/money/accounts") return route.fulfill({ json: accounts });
    if (path === "/api/money/categories") return route.fulfill({ json: categories });
    if (path === "/api/money/category-rules") return route.fulfill({ json: [] });
    if (path === "/api/money/limits") return route.fulfill({ json: limits });
    if (path === "/api/money/transfer-suggestions" || path.includes("transfer")) return route.fulfill({ json: [] });
    if (path === "/api/money/category-suggestions/status") return route.fulfill({ json: { enabled: false } });
    if (path === "/api/money/transactions/resolve-quick") {
      const body = route.request().postDataJSON(); writes.push(body);
      if (fail) {
        fail = false; rows[0].revision = 2;
        return route.fulfill({ status: 409, json: { code: "revision_conflict", message: "Um lançamento mudou." } });
      }
      rows = rows.map(row => body.items.some((item: { transaction_id: number }) => item.transaction_id === row.id) ? { ...row, review_state: "revisado" } : row);
      return route.fulfill({ json: { resolved_count: body.items.length, saved_rule_count: body.rules.length } });
    }
    if (path === "/api/money/transactions") {
      reads.push(url);
      const q = url.searchParams;
      const filtered = rows.filter(row => (!q.get("review_state") || row.review_state === q.get("review_state"))
        && (!q.get("account_id") || row.account_id === Number(q.get("account_id")))
        && (!q.get("category_id") || row.category_id === Number(q.get("category_id"))));
      const limit = Number(q.get("limit") ?? 500);
      return route.fulfill({ json: { items: filtered.slice(0, limit), total: total > 500 ? total : filtered.length, limit, offset: 0 } });
    }
    if (path === "/api/settings") return route.fulfill({ json: { theme: "light", sidebar_state: "full", keyboard_shortcuts: true } });
    return route.continue();
  });
  await page.goto("/dinheiro/lancamentos?mes=2026-10&resolver=rapido");
  await expect(page.getByText("0 regras ativas", { exact: false })).toBeVisible();
  return { writes, reads };
}

test("seleção explícita, categoria por grupo e regra futura sem tocar revisados", async ({ page }, info) => {
  const mock = await setup(page);
  const resolver = page.locator(".quick-resolver");
  await expect(resolver.getByRole("button", { name: "Categorizar e revisar 0", exact: true })).toBeDisabled();
  await resolver.getByRole("button", { name: "Selecionar os que já têm categoria" }).click();
  await expect(resolver.getByRole("button", { name: "Categorizar e revisar 2", exact: true })).toBeEnabled();
  await resolver.getByRole("button", { name: "Limpar seleção" }).click();
  const group = resolver.getByRole("group", { name: "LOJA 24", exact: true });
  await group.getByRole("checkbox", { name: "Selecionar grupo" }).check();
  await expect(resolver.getByRole("button", { name: "Categorizar e revisar 2", exact: true })).toBeDisabled();
  await group.getByLabel("Categoria de LOJA 24").selectOption("3");
  await group.getByRole("checkbox", { name: "Salvar regra para próximas importações" }).check();
  await group.locator("summary").click();
  await expect(group.getByText("LOJA 24 PARC 01/03", { exact: false })).toBeVisible();
  await expect(group.getByText("22/10/2026", { exact: false })).toBeVisible();
  await expect(page.getByText("Só nas próximas importações.", { exact: false })).toBeVisible();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  await page.screenshot({ path: info.outputPath("resolver.png"), fullPage: true });
  await resolver.getByRole("button", { name: "Categorizar e revisar 2", exact: true }).click();
  await expect(resolver.getByRole("status")).toContainText("2 lançamentos categorizados e revisados. 1 regras salvas");
  await expect(resolver.getByRole("status")).toBeFocused();
  expect(mock.writes).toEqual([{ items: [
    { transaction_id: 101, expected_revision: 1, category_id: 3 }, { transaction_id: 102, expected_revision: 1, category_id: 3 },
  ], rules: [{ account_id: 1, description: "LOJA 24", category_id: 3, priority: 100, active: true, match_mode: "contains", origin: "manual" }] }]);
});

test("conflito preserva escolhas e exige novo clique após atualizar", async ({ page }) => {
  const mock = await setup(page, true);
  const group = page.getByRole("group", { name: "LOJA 24", exact: true });
  await group.getByRole("checkbox", { name: "Selecionar grupo" }).check();
  await group.getByLabel("Categoria de LOJA 24").selectOption("5");
  await group.getByRole("checkbox", { name: "Salvar regra" }).check();
  await page.getByRole("button", { name: "Categorizar e revisar 2", exact: true }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Suas escolhas foram mantidas" })).toBeVisible();
  await expect(group.getByLabel("Categoria de LOJA 24")).toHaveValue("5");
  await expect(group.getByRole("checkbox", { name: "Selecionar grupo" })).toBeChecked();
  expect(mock.writes).toHaveLength(1);
  await page.getByRole("button", { name: "Tentar de novo: categorizar e revisar 2" }).click();
  await expect(page.locator(".quick-resolver").getByRole("status")).toContainText("2 lançamentos categorizados");
  expect(mock.writes[1].items[0].expected_revision).toBe(2);
});

test("categoria em lote alcança só os itens selecionados em vários grupos", async ({ page }) => {
  const mock = await setup(page);
  const resolver = page.locator(".quick-resolver");
  const group = resolver.getByRole("group", { name: "LOJA 24", exact: true });
  await group.locator("summary").click();
  await group.getByRole("checkbox", { name: "LOJA 24 PARC 02/03" }).check();
  await resolver.getByRole("group", { name: "OUTRA LOJA", exact: true }).getByRole("checkbox", { name: "Selecionar grupo" }).check();
  await resolver.getByLabel("Categoria para os selecionados").selectOption("5");
  await resolver.getByRole("button", { name: "Aplicar categoria aos 2 selecionados" }).click();
  await expect(group.getByText("1 selecionados · Restaurantes", { exact: true })).toBeVisible();
  await expect(resolver.getByRole("group", { name: "OUTRA LOJA", exact: true }).getByText("1 selecionados · Restaurantes", { exact: true })).toBeVisible();
  await expect(group.getByText("Mercado · por regra", { exact: false })).toBeVisible();
  await resolver.getByRole("button", { name: "Categorizar e revisar 2", exact: true }).click();
  await expect(resolver.getByRole("status")).toContainText("2 lançamentos categorizados");
  expect(mock.writes[0].items).toEqual([
    { transaction_id: 102, expected_revision: 1, category_id: 5 }, { transaction_id: 103, expected_revision: 1, category_id: 5 },
  ]);
});

test("fila e lote respeitam conta/categoria e avisam sobre limite carregado", async ({ page }) => {
  const mock = await setup(page, false, 501);
  await expect(page.getByText("Há mais lançamentos neste filtro.", { exact: false })).toBeVisible();
  await page.getByLabel("Conta", { exact: true }).selectOption("1");
  await page.getByLabel("Categoria", { exact: true }).last().selectOption("3");
  await expect.poll(() => mock.reads.some(url => url.searchParams.get("review_state") === "pendente" && url.searchParams.get("account_id") === "1" && url.searchParams.get("category_id") === "3")).toBe(true);
  await expect(page.locator(".quick-resolver").getByRole("button", { name: "Categorizar e revisar 0", exact: true })).toBeDisabled();
});
