import type { Page, TestInfo } from "@playwright/test";
import type { components } from "../src/api/types";
import { expect, test } from "./fixtures";

type S = components["schemas"];
const headers = { "X-TomorrowPath": "1" };
const month = "2026-10";

async function post<T>(page: Page, path: string, data: unknown): Promise<T> {
  const response = await page.request.post(`/api/money/${path}`, { headers, data });
  expect(response.status(), await response.text()).toBe(201);
  return response.json();
}

async function reviewedItem(page: Page, data: Record<string, unknown>) {
  const { transaction } = await post<S["TransactionCreated"]>(page, "transactions", data);
  const response = await page.request.patch(`/api/money/transactions/${transaction.id}`, {
    headers, data: { expected_revision: transaction.revision, review_state: "revisado" },
  });
  expect(response.status(), await response.text()).toBe(200);
  return transaction;
}

async function capture(page: Page, info: TestInfo, filename: string) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(info.project.use.viewport!.width);
  await page.screenshot({ path: info.outputPath(filename), fullPage: true });
}

test("Hoje e a ficha distinguem fatura em dólares de compra internacional lançada em reais", async ({ page }, info) => {
  const names = { USD: `Cartão em dólares (${info.project.name})`, BRL: `Cartão em reais (${info.project.name})` };
  const category = await post<S["CategoryOut"]>(page, "categories", { name: `Compras ${info.project.name}`, type: "despesa" });
  async function seed(currency: S["Currency"], total: number, document: Partial<S["InvoiceIn"]> = {}) {
    const card = await post<S["AccountOut"]>(page, "accounts", {
      name: names[currency], kind: "cartao", currency, opening_date: "2026-01-01",
    });
    const invoice = await post<S["InvoiceOut"]>(page, "invoices", {
      account_id: card.id, competence_month: month, closes_on: `${month}-24`, due_on: "2026-11-01",
      informed_total_cents: total, ...document,
    });
    return { invoice, item: { account_id: card.id, invoice_id: invoice.id, posted_on: `${month}-20`, category_id: category.id } };
  }

  const usd = await seed("USD", 2351, { previous_balance_cents: 300, informed_adjustments_cents: -149 });
  const purchaseItem = await reviewedItem(page, {
    ...usd.item, kind: "despesa", amount_cents: -2500, description: "Curso parcelado",
    original_currency: "EUR", original_minor_units: 1800, original_scale: 2,
  });
  await reviewedItem(page, { ...usd.item, kind: "estorno", amount_cents: 500, description: "Estorno parcial" });
  const brl = await seed("BRL", 10915);
  await reviewedItem(page, {
    ...brl.item, kind: "despesa", amount_cents: -10915, description: "Compra internacional",
    original_currency: "USD", original_minor_units: 1999, original_scale: 2,
  });

  await page.goto("/hoje");
  const today = page.getByRole("region", { name: "Dinheiro" });
  await expect(today.locator(".hoje-row").filter({ hasText: names.USD }).locator(".hoje-row__value")).toHaveText("US$ 20,00");
  await expect(today.locator(".hoje-row").filter({ hasText: names.BRL }).locator(".hoje-row__value")).toHaveText("R$ 109,15");
  await capture(page, info, "hoje-moedas.png");

  // O app cria compras parceladas na importação. Simula apenas as duas leituras dessa seção.
  const purchase: S["PurchaseOut"] = {
    id: 901, account_id: usd.invoice.account_id, description: "Curso parcelado", purchased_on: null,
    total_count: 3, total_cents: 7500, quality: "informado", first_month: month, cancelled_at: null, revision: 1,
  };
  const parcel: S["InstallmentOut"] = {
    id: 903, purchase_id: purchase.id, number: 1, expected_month: month, expected_amount_cents: 2500,
    quality: "informado", state: "lancada", transaction_id: purchaseItem.id, obligation_cents: 2500,
    committed_cents: 0, source: "realizado",
  };
  await page.route(`**/api/money/installment-purchases?account_id=${usd.invoice.account_id}`, (route) => route.fulfill({ json: [purchase] }));
  await page.route(`**/api/money/installments?from=${month}&to=${month}`, (route) => route.fulfill({ json: [parcel] }));

  await page.goto(`/dinheiro/faturas/${usd.invoice.id}`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("A fatura de outubro tem diferença de US$ 2,00.");
  await expect(page.getByText(`Dinheiro · Fatura do ${names.USD} de outubro`, { exact: true })).toBeVisible();
  const totals = page.getByRole("region", { name: "Totais" });
  await expect(totals.locator("dd")).toHaveText([
    "US$ 23,51", "US$ 20,00", "US$ 3,00", "−US$ 1,49", "US$ 2,00 a mais no total impresso", "US$ 0,00", "US$ 23,51",
  ]);
  const table = page.getByRole("table", { name: "2 lançamentos na fatura de outubro" });
  const purchaseRow = table.getByRole("row").filter({ hasText: "Curso parcelado" });
  await expect(purchaseRow).toContainText("Valor original € 18,00");
  await expect(purchaseRow).toContainText("Saída de US$ 25,00");
  await expect(purchaseRow).toContainText("−US$ 25,00");
  await expect(table.getByRole("row").filter({ hasText: "Estorno parcial" })).toContainText("+US$ 5,00");
  const parcels = page.getByRole("region", { name: "Compras parceladas" });
  await expect(parcels).toContainText("total US$ 75,00");
  await expect(parcels).toContainText("US$ 25,00");
  await capture(page, info, "fatura-usd.png");
  await page.getByRole("button", { name: "Editar compra Curso parcelado" }).click();
  await expect(page.getByLabel("Valor total em dólares")).toHaveValue("75,00");
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Editar fatura" }).click();
  await expect(page.getByLabel("Total impresso em dólares")).toHaveValue("23,51");

  await page.goto(`/dinheiro/faturas/${brl.invoice.id}`);
  await expect(totals.locator("dd").first()).toHaveText("R$ 109,15");
  const brlRow = page.getByRole("row").filter({ hasText: "Compra internacional" });
  await expect(brlRow).toContainText("US$ 19,99 → R$ 109,15");
  await expect(brlRow).toContainText("−R$ 109,15");
  await capture(page, info, "fatura-brl.png");
});

test("a revisão aberta pela fatura conserva a moeda da conta e o valor original", async ({ page }, info) => {
  const year = info.project.name === "celular" ? 2014 : 2013;
  const competence = `${year}-09`;
  const openingDate = `${year}-01-01`;
  const purchase = "Compra do curso";
  const category = await post<S["CategoryOut"]>(page, "categories", { name: `Cursos para revisão (${info.project.name})`, type: "despesa" });
  const card = await post<S["AccountOut"]>(page, "accounts", {
    name: `Cartão USD para revisão (${info.project.name})`, kind: "cartao", currency: "USD", opening_date: openingDate,
  });
  const invoice = await post<S["InvoiceOut"]>(page, "invoices", {
    account_id: card.id, competence_month: competence, closes_on: `${competence}-24`, due_on: `${year}-10-01`, informed_total_cents: 2600,
  });
  const expense = { account_id: card.id, invoice_id: invoice.id, category_id: category.id, kind: "despesa" };
  await post(page, "transactions", {
    ...expense, posted_on: `${competence}-20`, amount_cents: -2500, description: purchase,
    original_currency: "EUR", original_minor_units: 1800, original_scale: 2,
  });
  await reviewedItem(page, { ...expense, posted_on: `${competence}-21`, amount_cents: -100, description: "IOF do curso" });
  const brl = await post<S["AccountOut"]>(page, "accounts", {
    name: `Cartão BRL para revisão (${info.project.name})`, kind: "cartao", opening_date: openingDate,
  });
  const brlDescription = `Compra em reais (${info.project.name})`;
  await reviewedItem(page, {
    account_id: brl.id, category_id: category.id, kind: "despesa", posted_on: `${competence}-22`, amount_cents: -10915,
    description: brlDescription, original_currency: "USD", original_minor_units: 1999, original_scale: 2,
  });

  await page.goto(`/dinheiro/faturas/${invoice.id}`);
  const openReview = page.getByRole("link", { name: "Revisar o lançamento" });
  await expect(openReview).toBeVisible();
  await capture(page, info, "percurso-fatura.png");
  await openReview.click();

  const queue = page.getByRole("region", { name: "Para revisar" });
  const table = page.getByRole("table", { name: "Lançamentos de setembro" });
  const row = table.getByRole("row").filter({ hasText: purchase });
  for (const area of [queue, row]) {
    await expect(area).toContainText("Saída de US$ 25,00");
    await expect(area).toContainText("−US$ 25,00");
    await expect(area).toContainText("Valor original € 18,00");
  }
  await queue.screenshot({ path: info.outputPath("percurso-fila.png") });
  await table.screenshot({ path: info.outputPath("percurso-tabela.png") });

  await page.getByText("Resolver rápido", { exact: true }).click();
  const group = page.getByRole("group", { name: /^Compra do curso$/i });
  await expect(group.locator("p").first()).toContainText("−US$ 25,00");
  await group.getByText("Ver 1 itens e escolher separadamente").click();
  await expect(group.getByRole("checkbox", { name: /Compra do curso/ })).toHaveAccessibleName(/−US\$.*25,00/);

  await row.getByRole("button", { name: `Revisar ${purchase}` }).click();
  const sheet = page.getByRole("dialog", { name: purchase });
  await expect(sheet).toContainText("Saída de US$ 25,00");
  await expect(sheet).toContainText("−US$ 25,00");
  await expect(sheet).toContainText("Valor original € 18,00");
  await sheet.screenshot({ path: info.outputPath("percurso-folha.png") });
  await page.keyboard.press("Escape");

  await page.getByLabel("Situação").selectOption("todos");
  const iof = table.getByRole("row").filter({ hasText: "IOF do curso" });
  await iof.getByRole("button", { name: "Editar IOF do curso" }).click();
  const iofSheet = page.getByRole("dialog", { name: "IOF do curso" });
  await iofSheet.getByRole("button", { name: "Ligar à compra" }).click();
  const candidate = iofSheet.getByRole("radio", { name: /Compra do curso.*US\$.*25,00/ });
  await candidate.check();
  await expect(iofSheet.getByRole("status")).toHaveText("A compra passa a mostrar o IOF de US$ 1,00 à parte.");
  await page.keyboard.press("Escape");

  await page.getByLabel("Conta", { exact: true }).selectOption("");
  const brlRow = table.getByRole("row").filter({ hasText: brlDescription });
  await expect(brlRow).toContainText("−R$ 109,15");
  await expect(brlRow).toContainText("US$ 19,99 → R$ 109,15");
});
