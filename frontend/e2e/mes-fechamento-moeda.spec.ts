import { test as plain, type Page } from "@playwright/test";
import type { components } from "../src/api/types";
import { accounts, categories, transactions, type Transaction } from "./dinheiro-data";
import { expect, test } from "./fixtures";

type S = components["schemas"];
const month = "2026-10";
const monthApi = `**/api/rituals/months/${month}`;
const movementsApi = "**/api/money/transactions?*";
const usdAccount = { ...accounts[0], id: 81, name: "Cartão em dólares", institution: "Banco de teste", currency: "USD" } as const;
const usd = {
  ...transactions()[0], account_id: usdAccount.id, description_original: "Compra em dólar", amount_cents: -2000,
  original_currency: "EUR", original_minor_units: 999, original_scale: 2,
};
const zero = { entradas_cents: 0, saidas_cents: 0, fluxo_cents: 0, entradas_pendentes_cents: 0, saidas_pendentes_cents: 0 };
const view = (extra: Partial<S["MonthView"]> = {}): S["MonthView"] => ({
  formula_version: "month-v1", month, as_of: "2026-10-26", state: "importado", revision: 0, closed_at: null,
  flow: zero, categories: [], limits: [], installments: [], invoices: [], account_ids: [1, 2, 81], invoice_ids: [],
  investments: {
    as_of: "2026-10-26", accounts: [], kinds: [],
    total: { guardado_cents: null, guardado_reason: null, guardado_unknown_count: 0, vale_hoje_cents: null, vale_hoje_reason: null, rendeu_cents: null },
  },
  investment_positions: [], alerts: [], biggest_purchases: [], pending: [], ...extra,
});
const movementPage = (items: Transaction[]): S["TransactionPage"] => ({
  items, total: items.length, limit: 500, offset: 0, oldest_competence_month: items.length ? month : null,
});
const emptyHeading = (page: Page) => page.getByRole("heading", { name: "Nenhum lançamento em outubro" });
const sheet = (page: Page) => page.getByRole("region", { name: "Folha de outubro" });
const close = (page: Page) => page.getByRole("button", { name: "Fechar outubro" });
const nb = (text: string) => text.replaceAll(/(R\$|US\$) /g, "$1\u00a0");

async function setup(page: Page) {
  await page.route("**/api/money/accounts", (route) => route.fulfill({ json: [...accounts, usdAccount] }));
  await page.route("**/api/money/categories", (route) => route.fulfill({ json: categories }));
}

test("o último lançamento em USD continua permitindo fechar depois de revisado", async ({ page }, info) => {
  await setup(page);
  let item: Transaction = usd;
  let current = view({ pending: [{ kind: "sem_categoria", transaction_id: item.id, invoice_id: null, batch_id: null }] });
  await page.route(monthApi, (route) => route.fulfill({ json: current }));
  await page.route(movementsApi, (route) => route.fulfill({ json: movementPage([item]) }));
  await page.route(`**/api/money/transactions/${item.id}`, async (route) => {
    expect(route.request().postDataJSON()).toEqual({ expected_revision: 1, review_state: "revisado", category_id: 9 });
    item = { ...item, review_state: "revisado", revision: 2, category_id: 9 };
    current = view();
    await route.fulfill({ json: item });
  });
  await page.route(`${monthApi}/review`, async (route) => {
    expect(route.request().postDataJSON()).toEqual({ expected_revision: 0, account_ids: [1, 2, 81], invoice_ids: [] });
    current = view({ state: "revisado", revision: 1 });
    await route.fulfill({ json: current });
  });
  await page.route(`${monthApi}/close`, async (route) => {
    expect(route.request().postDataJSON()).toEqual({ expected_revision: 1 });
    current = view({ state: "fechado", revision: 2, closed_at: "2026-10-26T15:00:00Z" });
    await route.fulfill({ json: current });
  });
  await page.goto(`/mes/${month}/fechamento`);
  await page.getByRole("button", { name: "Revisar o último lançamento" }).click();
  const dialog = page.getByRole("dialog", { name: "Revisar lançamentos" });
  await expect(dialog.getByText(nb("−US$ 20,00"), { exact: true })).toBeVisible();
  await expect(dialog.getByText("Valor original €\u00a09,99", { exact: true })).toBeVisible();
  await dialog.getByLabel("Categoria").selectOption("9");
  await dialog.getByRole("button", { name: "Marcar como revisado" }).click();
  await expect(dialog).toBeHidden();
  await expect(close(page)).toBeVisible();
  await expect(emptyHeading(page)).toHaveCount(0);
  const steps = page.getByRole("list", { name: "Etapas" }).getByRole("listitem");
  await expect(steps.last()).toHaveText("A fechar, passo atual");
  const scope = page.locator(".headline").getByText("O resumo soma só lançamentos de contas em reais. Contas em dólar também entram na revisão.");
  await expect(scope).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(nb("Sobram R$ 0,00 em outubro."));
  await expect(sheet(page)).toContainText(nb("R$ 0,00"));
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width);
  await page.screenshot({ path: info.outputPath("fechamento-so-usd.png"), fullPage: true });
  await close(page).click();
  await expect(page.getByRole("heading", { name: "Outubro está fechado" })).toBeVisible();
  await expect(steps.last()).toHaveText("Fechado, concluído");
  await expect(scope).toHaveCount(0);
});

test("a transferência revisada mantém o mês aberto para fechamento", async ({ page }) => {
  await setup(page);
  await page.route(monthApi, (route) => route.fulfill({ json: view() }));
  await page.route(movementsApi, async (route) => {
    expect(new URL(route.request().url()).searchParams.get("month")).toBe(month);
    await route.fulfill({ json: movementPage([transactions()[6]]) });
  });
  await page.goto(`/mes/${month}/fechamento`);
  await expect(close(page)).toBeVisible();
  await expect(emptyHeading(page)).toHaveCount(0);
  await expect(sheet(page)).toContainText(nb("R$ 0,00"));
});

test("receita isolada e compra documental em BRL mantêm os valores em reais", async ({ page }) => {
  await setup(page);
  const salary = transactions()[5];
  const receipt = { ...zero, entradas_cents: salary.amount_cents, fluxo_cents: salary.amount_cents };
  const purchase = transactions()[4];
  const expense = { ...zero, saidas_cents: -purchase.amount_cents, fluxo_cents: purchase.amount_cents };
  let withPurchase = false;
  await page.route(monthApi, (route) => route.fulfill({ json: withPurchase
    ? view({
      flow: { ...receipt, saidas_cents: expense.saidas_cents, fluxo_cents: receipt.fluxo_cents + expense.fluxo_cents },
      categories: [{ category_id: salary.category_id, flow: receipt }, { category_id: purchase.category_id, flow: expense }],
      biggest_purchases: [{
        id: purchase.id, posted_on: purchase.posted_on, description_original: purchase.description_original,
        category_id: purchase.category_id, net_cents: expense.saidas_cents, installment_count: null,
      }],
    })
    : view({ flow: receipt, categories: [{ category_id: salary.category_id, flow: receipt }] }),
  }));
  const reviewedUsd: Transaction = { ...usd, review_state: "revisado", category_id: 9 };
  await page.route(movementsApi, (route) => route.fulfill({ json: movementPage(withPurchase ? [salary, purchase, reviewedUsd] : [salary]) }));
  await page.goto(`/mes/${month}/fechamento`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(nb("Sobram R$ 10.400,00 em outubro."));
  await expect(close(page)).toBeVisible();
  withPurchase = true;
  await page.getByRole("button", { name: "Atualizar o fechamento" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(nb("Sobram R$ 10.290,85 em outubro."));
  await expect(sheet(page).getByText(nb("R$ 109,15"), { exact: true }).first()).toBeVisible();
});

test("a fatura em USD conserva a moeda junto aos valores gravados do mês", async ({ page }) => {
  await setup(page);
  const invoice: S["InvoiceOut"] = {
    id: 81, account_id: usdAccount.id, currency: "USD", competence_month: month, closes_on: "2026-10-24", due_on: "2026-11-01",
    informed_total_cents: 2000, previous_balance_cents: null, informed_adjustments_cents: null, statement_status: "fechada",
    reconciled_at: "2026-10-25T15:00:00Z", revision: 1, paid_cents: 0, remaining_cents: 2000, payment_status: "em_aberto",
    items_total_cents: 2000, old_installments_cents: 0, new_purchases_cents: 2000, other_items_cents: 0, items: [], payments: [],
  };
  const savedFlow = { ...zero, saidas_cents: 6000, fluxo_cents: -6000 };
  await page.route(monthApi, (route) => route.fulfill({ json: view({
    state: "fechado", closed_at: "2026-10-26T15:00:00Z", revision: 2, flow: savedFlow, invoices: [invoice], invoice_ids: [invoice.id],
  }) }));
  await page.route(movementsApi, (route) => route.fulfill({ json: movementPage([]) }));
  await page.route("**/api/reviews/fatura/81", (route) => route.fulfill({
    json: { draft: { status: "ausente", frases: [], sugestoes: [], gerado_em: null, message: null }, enabled: true, digest: null, pending: true, busy: false },
  }));
  await page.goto(`/mes/${month}/fechamento`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(nb("Faltam R$ 60,00 em outubro."));
  await expect(page.getByText(nb("US$ 20,00"), { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Reabrir outubro" })).toBeVisible();
});

plain("uma nova consulta com falha preserva a tela e pede confirmação antes de fechar", async ({ page }, info) => {
  await setup(page);
  await page.route(monthApi, (route) => route.fulfill({ json: view() }));
  const reviewed: Transaction = { ...usd, review_state: "revisado", category_id: 9 };
  let fail = false;
  await page.route(movementsApi, (route) => fail
    ? route.fulfill({ status: 500, json: { code: "internal", message: "Erro de consulta." } })
    : route.fulfill({ json: movementPage([reviewed]) }));
  await page.goto(`/mes/${month}/fechamento`);
  await expect(close(page)).toBeEnabled();

  fail = true;
  await page.getByRole("button", { name: "Atualizar o fechamento" }).click();
  await expect(page.getByRole("alert")).toBeVisible();
  await expect(sheet(page)).toBeVisible();
  const warning = page.getByRole("alert").filter({ hasText: "Lançamentos desatualizados" });
  await expect(warning).toBeVisible();
  await expect(close(page)).toBeVisible();
  await expect(close(page)).toBeDisabled();
  await expect(emptyHeading(page)).toHaveCount(0);
  await page.screenshot({ path: info.outputPath("fechamento-consulta-desatualizada.png"), fullPage: true });

  fail = false;
  await warning.getByRole("button", { name: "Tentar de novo" }).click();
  await expect(warning).toHaveCount(0);
  await expect(close(page)).toBeEnabled();
});

plain("o mês só mostra importação depois de confirmar que a competência está vazia", async ({ page }) => {
  await setup(page);
  await page.route(monthApi, (route) => route.fulfill({ json: view() }));
  let release!: () => void;
  const held = new Promise<void>((resolve) => { release = resolve; });
  let fail = true;
  await page.route(movementsApi, async (route) => {
    await held;
    if (fail) await route.fulfill({ status: 500, json: { code: "internal", message: "Erro de consulta." } });
    else await route.fulfill({ json: movementPage([]) });
  });
  try {
    const request = page.waitForRequest((item) => item.url().includes("/api/money/transactions?"));
    await page.goto(`/mes/${month}/fechamento`);
    await request;
    await expect(page.getByText("Carregando o fechamento…", { exact: true })).toBeVisible();
    await expect(sheet(page)).toHaveCount(0);
    await expect(emptyHeading(page)).toHaveCount(0);
    release();
    await expect(page.getByRole("heading", { name: "Não foi possível conferir os lançamentos" })).toBeVisible();
    await expect(sheet(page)).toHaveCount(0);
    await expect(emptyHeading(page)).toHaveCount(0);
    fail = false;
    await page.getByRole("button", { name: "Tentar de novo" }).click();
    await expect(emptyHeading(page)).toBeVisible();
    await expect(page.getByRole("link", { name: "Importar extrato ou fatura" })).toHaveAttribute("href", `/mes/${month}/importacao`);
  } finally {
    release();
  }
});
