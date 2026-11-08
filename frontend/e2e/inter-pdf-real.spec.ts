// Aceite integrado: PDF inventado pelo gerador do projeto, HTTP real e SQLite descartável.
import { closeSync, openSync, readFileSync, rmSync } from "node:fs";
import { execFileSync, execSync } from "node:child_process";
import path from "node:path";
import AxeBuilder from "@axe-core/playwright";
import { test, expect, type Page, type TestInfo } from "@playwright/test";
import type { components } from "../src/api/types";

type S = components["schemas"];
type Batch = S["BatchPreview"]["batch"];
const headers = { "X-TomorrowPath": "1" };
const root = path.resolve(import.meta.dirname, "../..");
let defaultPython: string | undefined;
function runPython(args: string[]): Buffer {
  // uv pode ser um .bat no Windows. Só a resolução fixa usa shell; dados vão por argv.
  const python = process.env.TOMORROW_PATH_E2E_PYTHON ?? (defaultPython ??=
    execSync('uv run python -c "import sys; print(sys.executable)"', { cwd: root, encoding: "utf8" }).trim());
  return execFileSync(python, args, { cwd: root });
}
const dataDir = () => process.env.TOMORROW_PATH_E2E_DATA_DIR!;
const months = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

test.setTimeout(150_000);
test.use({ actionTimeout: 15_000 });

async function exclusive(body: () => Promise<void>) {
  const lock = path.join(dataDir(), "mes-e2e.lock");
  for (;;) {
    try { closeSync(openSync(lock, "wx")); break; } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
      await new Promise(resolve => setTimeout(resolve, 100));
    }
  }
  try { await body(); } finally { rmSync(lock, { force: true }); }
}

function syntheticPdf(month: string, variant = "valid") {
  const mm = Number(month.slice(5));
  const due = `01/${String(mm + 1).padStart(2, "0")}/2022`;
  const date = `04 de ${months[mm - 1]}. 2022`;
  const total = variant === "divergent" ? "102,00" : "101,00";
  const lines = [
    "Resumo da fatura", "Total da sua fatura", `R$ ${total}`, "Data de Vencimento", due,
    "Despesas da fatura", "CLIENTE EXEMPLO", `0000****0000 ${due} R$ ${total}`,
    "Virtual 0000****0000", "Data Movimentação Beneficiário Valor",
    `${date} PAGTO DEBITO AUTOMATICO - + R$ 80,00`,
    "02 de dez. 2021 LOJA PARCELADA (Parcela 03 de 12) - R$ 100,00",
    `${date} COMPRA USD SINTETICA - R$ 20,00`,
    "Valor e símbolo da moeda de origem: 10,00 USD", "Valor em dólar americano: $ 10,00",
    "Cotação do dólar americano: R$ 2,0000",
    `${date} IOF COMPRA EXTERIOR - R$ 1,00`, `${date} ESTORNO SINTETICO - + R$ 20,00`,
    `Total Virtual 0000****0000 R$ ${total}`, "Próxima fatura", "COMPRA FUTURA R$ 999,00",
  ];
  if (variant === "unknown") lines[0] = "Layout de banco desconhecido";
  const target = path.join(dataDir(), `fixture-${month}-${variant}.pdf`);
  try {
    runPython(["-c", "import json,sys; from pathlib import Path; from tests.fixtures.pdf.gerador import gerar_pdf; gerar_pdf(json.loads(sys.argv[1]), Path(sys.argv[2]))", JSON.stringify(lines), target]);
    return { name: `inter-${month}-${variant}.pdf`, mimeType: "application/pdf", buffer: readFileSync(target) };
  } finally { rmSync(target, { force: true }); }
}

async function mutate<T>(page: Page, method: "post" | "patch", url: string, data: unknown, status = 200): Promise<T> {
  const response = await page.request[method](url, { headers, data });
  expect(response.status(), `${url}: ${await response.text()}`).toBe(status);
  return response.json();
}

async function batch(page: Page, id: number): Promise<S["BatchPreview"]> {
  const response = await page.request.get(`/api/imports/${id}`);
  expect(response.ok()).toBe(true);
  return response.json();
}

function sqlite(account: number) {
  const query = `
import json, sqlite3, sys
from pathlib import Path
with sqlite3.connect(Path(sys.argv[1]).as_uri() + '?mode=ro', uri=True) as con:
    con.row_factory=sqlite3.Row
    rows=[dict(r) for r in con.execute('SELECT t.id,t.amount_cents,t.kind,t.source,t.invoice_id,t.category_id,t.category_source,t.competence_month,t.posted_on,t.original_currency,t.original_minor_units,t.exchange_rate_decimal,i.number AS installment_number,p.total_count AS installment_total FROM [transaction] t LEFT JOIN installment i ON i.id=t.installment_id LEFT JOIN installment_purchase p ON p.id=i.purchase_id WHERE t.account_id=? AND t.voided_at IS NULL ORDER BY t.id',(int(sys.argv[2]),))]
    invoices=[dict(r) for r in con.execute('SELECT * FROM invoice WHERE account_id=?',(int(sys.argv[2]),))]
    print(json.dumps(dict(rows=rows,invoices=invoices)))
`;
  return JSON.parse(runPython(["-c", query, path.join(dataDir(), "test.db"), String(account)]).toString("utf8")) as {
    rows: { id: number; amount_cents: number; kind: string; source: string; invoice_id: number | null;
      category_id: number | null; category_source: string; competence_month: string; posted_on: string;
      installment_number: number | null; installment_total: number | null; original_currency: string | null; original_minor_units: number | null; exchange_rate_decimal: string | null }[];
    invoices: { id: number; competence_month: string; informed_total_cents: number; reconciled_at: string | null }[];
  };
}

async function seed(page: Page, info: TestInfo, slot: number, manual = false) {
  const month = `2022-${String(2 + slot * 2 + (info.project.name === "celular" ? 1 : 0)).padStart(2, "0")}`;
  const tag = `${info.project.name}-${slot}-${Date.now().toString(36)}`;
  const account = await mutate<S["AccountOut"]>(page, "post", "/api/money/accounts", {
    name: `Inter sintético ${tag}`, kind: "cartao", currency: "BRL", opening_date: "2021-01-01",
  }, 201);
  const category = await mutate<S["CategoryOut"]>(page, "post", "/api/money/categories", { name: `Compras PDF ${tag}`, type: "despesa" }, 201);
  let prior: S["TransactionOut"] | null = null;
  if (manual) {
    const created = await mutate<S["TransactionCreated"]>(page, "post", "/api/money/transactions", {
      account_id: account.id, posted_on: `${month}-04`, competence_month: month,
      description: "IOF COMPRA EXTERIOR", amount_cents: -100, kind: "despesa", category_id: category.id,
    }, 201);
    prior = created.transaction;
  }
  return { month, account, category, prior, pdf: syntheticPdf(month) };
}

async function upload(page: Page, data: Awaited<ReturnType<typeof seed>>) {
  await page.goto(`/mes/${data.month}/importacao`);
  await page.getByLabel("Arquivo do banco").setInputFiles(data.pdf);
  await page.locator("#bank-account").selectOption(String(data.account.id));
  const accepted = page.waitForResponse(response => response.url().includes("/api/imports/preview?") && response.request().method() === "POST");
  await page.getByRole("button", { name: "Ver a prévia", exact: true }).click();
  const response = await accepted;
  expect(response.status()).toBe(202);
  const id = (await response.json()).batch_id as number;
  await expect(page.getByRole("heading", { name: "Fatura Inter", exact: true })).toBeVisible();
  return id;
}

async function dates(page: Page, month: string, manual: boolean) {
  await page.getByLabel("Competência", { exact: true }).fill(month);
  await page.getByLabel("Fechamento", { exact: true }).fill(`${month}-25`);
  await page.getByRole("button", { name: "Confirmar datas da fatura", exact: true }).press("Enter");
  await expect(page.getByText("Datas confirmadas.", { exact: true })).toBeVisible();
  if (manual) await page.getByRole("button", { name: "É o mesmo lançamento", exact: true }).click();
  await expect(page.getByRole("button", { name: /Importar \d+ lançamentos?$/ })).toBeEnabled();
}

async function commitUi(page: Page) {
  const committed = page.waitForResponse(response => /\/api\/imports\/\d+\/commit$/.test(response.url()));
  await page.getByRole("button", { name: /Importar \d+ lançamentos?$/ }).click();
  const response = await committed;
  expect(response.status(), await response.text()).toBe(200);
  return response.json() as Promise<Batch>;
}

async function accessible(page: Page) {
  for (const theme of ["light", "dark"]) {
    await page.evaluate(theme => { document.documentElement.dataset.theme = theme; }, theme);
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
}

test("PDF real: duplicata manual, metadados, repetição sem duplicar, revisão, conciliação e fechamento", async ({ page }, info) => {
  await exclusive(async () => {
    const data = await seed(page, info, 0, true);
    await mutate<S["RuleOut"]>(page, "post", "/api/money/category-rules", {
      account_id: data.account.id, description: "LOJA PARCELADA", match_mode: "contains", category_id: data.category.id,
    }, 201);
    const id = await upload(page, data);
    const parcelPreview = (await batch(page, id)).rows.find(row => row.description_original.includes("LOJA PARCELADA"));
    expect(parcelPreview).toMatchObject({ category_id: data.category.id, category_source: "regra" });
    await page.locator(".import-read > summary").click();
    await expect(page.locator(".import-row").filter({ hasText: "LOJA PARCELADA" }).getByText(`${data.category.name} · por regra`, { exact: true })).toBeVisible();
    await expect(page.getByLabel("Competência", { exact: true })).toHaveValue("");
    await expect(page.getByRole("button", { name: /Importar \d+ lançamentos?$/ })).toHaveCount(0);
    await dates(page, data.month, true);
    await page.reload();
    await page.locator(".import-batches li", { hasText: data.pdf.name }).getByRole("button", { name: "Continuar", exact: true }).click();
    await expect(page.getByLabel("Competência", { exact: true })).toHaveValue(`${data.month.slice(5)}/${data.month.slice(0, 4)}`);
    await accessible(page);
    const applied = await commitUi(page);
    expect(applied.id).toBe(id);
    expect([applied.created_count, applied.linked_count]).toEqual([3, 1]);
    const invoiceId = applied.card_statement!.invoice_id!;
    expect(applied.card_statement!.previous_payments).toEqual([{ posted_on: `${data.month}-04`, amount_cents: 8000 }]);
    let saved = sqlite(data.account.id);
    expect(saved.rows).toHaveLength(4);
    expect(saved.rows.reduce((sum, row) => sum + row.amount_cents, 0)).toBe(-10100);
    expect(saved.rows.every(row => row.invoice_id === invoiceId && row.competence_month === data.month)).toBe(true);
    expect(saved.rows.filter(row => row.kind === "receita" || row.kind === "transferencia")).toHaveLength(0);
    expect(saved.rows.find(row => row.id === data.prior!.id)).toMatchObject({ source: "manual", category_id: data.category.id, category_source: "manual" });
    expect(saved.rows.find(row => row.original_currency === "USD")).toMatchObject({ original_minor_units: -1000, exchange_rate_decimal: "2.0000" });
    expect(saved.rows.some(row => row.posted_on === "2021-12-02")).toBe(true);
    expect(saved.rows.find(row => row.installment_number === 3)).toMatchObject({ category_id: data.category.id, category_source: "regra" });
    await page.getByRole("link", { name: "Revisar fatura", exact: true }).first().click();
    await expect(page).toHaveURL(new RegExp(`/dinheiro/faturas/${invoiceId}$`));
    const invoice = await (await page.request.get(`/api/money/invoices/${invoiceId}`)).json() as S["InvoiceOut"];
    expect(invoice).toMatchObject({ competence_month: data.month, closes_on: `${data.month}-25`,
      informed_total_cents: 10100, items_total_cents: 10100, paid_cents: 0, payments: [] });
    expect(invoice.items).toHaveLength(4);
    expect(saved.rows.some(item => item.installment_number === 3 && item.installment_total === 12)).toBe(true);
    const month = await (await page.request.get(`/api/rituals/months/${data.month}`)).json() as S["MonthView"];
    expect(month.flow).toMatchObject({ entradas_cents: 0, saidas_cents: 0, fluxo_cents: 0,
      entradas_pendentes_cents: 0, saidas_pendentes_cents: 10100 });
    await accessible(page);
    await page.goto(`/mes/${data.month}/fechamento`);
    await page.getByRole("button", { name: "Confirmar 1 lançamento com categoria pela regra", exact: true }).click();
    await expect(page.getByRole("button", { name: "Confirmar 1 lançamento com categoria pela regra", exact: true })).toHaveCount(0);
    await page.getByRole("button", { name: "Revisar os 3 lançamentos", exact: true }).click();
    const sheet = page.getByRole("dialog", { name: "Revisar lançamentos" });
    for (let left = 3; left > 0; left--) {
      await expect(sheet.locator(".sheet__ctx")).toContainText(`${left} lançamento`);
      await sheet.getByLabel("Categoria", { exact: true }).selectOption(String(data.category.id));
      await sheet.getByRole("button", { name: "Marcar como revisado", exact: true }).click();
    }
    await expect(sheet).toBeHidden();
    const reviewed = await (await page.request.get(`/api/rituals/months/${data.month}`)).json() as S["MonthView"];
    expect(reviewed.flow).toMatchObject({ entradas_cents: 0, saidas_cents: 10100, fluxo_cents: -10100,
      entradas_pendentes_cents: 0, saidas_pendentes_cents: 0 });
    await page.goto(`/dinheiro/faturas/${invoiceId}`);
    await page.getByRole("button", { name: "Conciliar fatura", exact: true }).click();
    await expect(page.getByText("Fatura conciliada.", { exact: true })).toBeVisible();
    const beforeRepeat = sqlite(data.account.id);

    const params = new URLSearchParams({ account_id: String(data.account.id), format: "pdf", filename: data.pdf.name });
    const repeated = await page.request.post(`/api/imports/preview?${params}`, { headers, data: data.pdf.buffer });
    expect(repeated.status()).toBe(202);
    expect(await repeated.json()).toMatchObject({ batch_id: id, reused: true });
    // Mesmo conteúdo em outro arquivo precisa atravessar novamente parser, dedupe e commit.
    const regenerated = await page.request.post(`/api/imports/preview?${params}`, { headers, data: Buffer.concat([data.pdf.buffer, Buffer.from("\n% regenerated synthetic copy\n")]) });
    expect(regenerated.status()).toBe(202);
    const acceptedCopy = await regenerated.json();
    const copy = acceptedCopy.batch_id as number;
    expect(copy).not.toBe(id);
    // O lote nasce em preview antes de o parser gravar as linhas e a fatura.
    await expect.poll(async () => (await (await page.request.get(`/api/jobs/${acceptedCopy.job_id}`)).json()).status).toBe("succeeded");
    const preview = (await batch(page, copy)).batch;
    expect(preview).toMatchObject({ state: "preview", account_id: data.account.id, row_count: 4 });
    expect(preview.card_statement).not.toBeNull();
    let checked = await mutate<Batch>(page, "patch", `/api/imports/${copy}/card-statement`, { expected_revision: preview.revision, competence_month: data.month, closes_on: `${data.month}-25` });
    expect(checked.pending_count).toBe(1);
    await mutate(page, "patch", `/api/imports/${copy}/rows/3`, { expected_revision: checked.revision, decision: "duplicata", transaction_id: data.prior!.id });
    checked = (await batch(page, copy)).batch;
    const relinked = await mutate<Batch>(page, "post", `/api/imports/${copy}/commit`, { expected_revision: checked.revision });
    expect([relinked.created_count, relinked.linked_count]).toEqual([0, 4]);
    expect(sqlite(data.account.id)).toEqual(beforeRepeat);
    const beforeClose = await mutate<S["UndoPreviewOut"]>(page, "post", `/api/imports/${copy}/undo-preview`, {});
    expect(beforeClose.can_undo).toBe(true);

    await page.getByRole("link", { name: "Voltar ao fechamento", exact: true }).click();
    await page.getByRole("button", { name: /^Fechar / }).click();
    await expect(page.locator(".closing-next h2")).toContainText("está fechado");
    const undo = await mutate<S["UndoPreviewOut"]>(page, "post", `/api/imports/${copy}/undo-preview`, {});
    expect(undo.can_undo).toBe(false);
    expect(undo.closed_months).toContain(data.month);
    await mutate(page, "post", `/api/imports/${copy}/undo`, { expected_revision: relinked.revision }, 409);
    saved = sqlite(data.account.id);
    expect(saved.rows).toHaveLength(4);
    expect(saved.invoices[0].reconciled_at).toBeTruthy();
  });
});

test("PDF real: desfazer antes de fechar restaura lançamento manual e permite nova importação", async ({ page }, info) => {
  await exclusive(async () => {
    const data = await seed(page, info, 1, true);
    const before = sqlite(data.account.id);
    const id = await upload(page, data);
    await dates(page, data.month, true);
    await commitUi(page);
    await page.locator(".import-batches li", { hasText: data.pdf.name }).getByRole("button", { name: "Desfazer importação", exact: true }).click();
    const dialog = page.getByRole("dialog", { name: "Desfazer importação" });
    await dialog.getByRole("button", { name: "Desfazer importação", exact: true }).click();
    await expect(dialog).toBeHidden();
    expect((await batch(page, id)).batch.state).toBe("undone");
    expect(sqlite(data.account.id)).toEqual(before);
    const replacement = await upload(page, data);
    expect(replacement).not.toBe(id);
    await dates(page, data.month, true);
    const result = await commitUi(page);
    expect([result.created_count, result.linked_count]).toEqual([3, 1]);
  });
});

test("celular envia PDF real e outra sessão no PC retoma e confirma a mesma prévia", async ({ page, browser, baseURL }, info) => {
  await exclusive(async () => {
    const data = await seed(page, info, 2);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/m/hoje");
    await page.getByRole("button", { name: "Enviar arquivo", exact: true }).click();
    await page.getByRole("combobox", { name: "Formato", exact: true }).selectOption("pdf");
    await page.getByRole("combobox", { name: "Conta", exact: true }).selectOption(String(data.account.id));
    await page.getByLabel("Arquivo", { exact: true }).setInputFiles(data.pdf);
    const received = page.waitForResponse(response => response.url().includes("/api/imports/preview?") && response.request().method() === "POST");
    await page.getByRole("button", { name: "Ver a prévia", exact: true }).click();
    const response = await received;
    expect(response.status()).toBe(202);
    const id = (await response.json()).batch_id as number;
    await expect(page.getByText("Arquivo recebido. Confira a prévia e confirme no PC.", { exact: true })).toBeVisible();
    expect(sqlite(data.account.id).rows).toHaveLength(0);
    const desktop = await browser.newContext({ baseURL, viewport: { width: 1440, height: 900 }, serviceWorkers: "block" });
    try {
      const pc = await desktop.newPage();
      await pc.goto(`/mes/${data.month}/importacao`);
      await pc.locator(".import-batches li", { hasText: data.pdf.name }).getByRole("button", { name: "Continuar", exact: true }).click();
      await dates(pc, data.month, false);
      expect((await commitUi(pc)).id).toBe(id);
      expect(sqlite(data.account.id).rows).toHaveLength(4);
    } finally { await desktop.close(); }
  });
});

test("PDF real divergente ou desconhecido falha sem criar fatura nem lançamentos", async ({ page }, info) => {
  await exclusive(async () => {
    const data = await seed(page, info, 3);
    for (const [variant, code] of [["divergent", "total_divergente"], ["unknown", "pdf_layout_unknown"]]) {
      await page.goto(`/mes/${data.month}/importacao`);
      await page.getByLabel("Arquivo do banco").setInputFiles(syntheticPdf(data.month, variant));
      await page.locator("#bank-account").selectOption(String(data.account.id));
      const received = page.waitForResponse(response => response.url().includes("/api/imports/preview?"));
      await page.getByRole("button", { name: "Ver a prévia", exact: true }).click();
      const id = (await (await received).json()).batch_id as number;
      await expect(page.getByRole("alert")).toContainText("Nenhum lançamento foi importado");
      expect((await batch(page, id)).batch).toMatchObject({ state: "failed", error_code: code, card_statement: null });
      expect(sqlite(data.account.id)).toEqual({ rows: [], invoices: [] });
      await expect(page.getByRole("button", { name: "Confirmar datas da fatura", exact: true })).toHaveCount(0);
    }
  });
});
