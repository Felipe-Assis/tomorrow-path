// UI com contrato sintético: não lê PDF real nem altera banco. O fluxo integrado do leitor fica em P4.
import { expect, test, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { categories } from "./dinheiro-data";

const accounts = [
  { id: 1, name: "Conta corrente", kind: "corrente", currency: "BRL", archived_at: null },
  { id: 2, name: "Cartão sintético", kind: "cartao", currency: "BRL", archived_at: null },
  { id: 3, name: "Cartão USD", kind: "cartao", currency: "USD", archived_at: null },
  { id: 4, name: "Cartão arquivado", kind: "cartao", currency: "BRL", archived_at: "2026-01-01" },
];
const pdf = { name: "fatura.PDF", mimeType: "application/pdf", buffer: Buffer.from("PDF sintético para mock HTTP") };

async function setup(page: Page, failure: string | null = null) {
  const calls: { method: string; path: string; body: unknown }[] = [];
  let uploaded = false;
  let reading = false;
  let conflict = false;
  let commitConflict = false;
  let commitWait: Promise<void> | null = null;
  let releaseCommit = () => {};
  let batch = {
    id: 88, account_id: 2, format: "pdf", display_name: "fatura.PDF", state: "preview", revision: 1,
    row_count: 1, pending_count: 0, sum_cents: -12500, created_count: 0, linked_count: 0,
    historical: false, cutoff_on: null, uncategorized_count: 1, before_opening_count: 1, first_row_on: "2024-02-05",
    card_statement: {
      bank: "inter", competence_month: null as string | null, closes_on: null as string | null, due_on: "2026-11-10",
      informed_total_cents: 12500, parsed_total_cents: 12500, difference_cents: 0,
      previous_payments: [{ posted_on: "2026-10-10", amount_cents: 8300 }],
      invoice_id: null as number | null, confirmed: false, invoice_revision: null as number | null,
    },
    error_code: failure,
  };
  const rows = [{ row_number: 1, posted_on: "2024-02-05", description_original: "Compra parcelada sintética", amount_cents: -12500, kind: "despesa", decision: "nova", category_id: null as number | null, category_source: null as "regra" | null, candidates: [] as { transaction_id: number; posted_on: string; description_original: string; amount_cents: number; kind: string }[] }];
  await page.route("**/api/**", async route => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname;
    if (!path.startsWith("/api/")) return route.continue();
    const method = request.method();
    calls.push({ method, path: `${path}${url.search}`, body: method === "PATCH" || path.endsWith("/commit") ? request.postDataJSON() : null });
    if (path === "/api/money/categories") return route.fulfill({ json: categories });
    if (path === "/api/money/transfer-groups" || path === "/api/money/invoice-payments") return route.fulfill({ json: [] });
    if (path === "/api/money/category-rules") return route.fulfill({ json: [] });
    if (path === "/api/money/accounts") return route.fulfill({ json: accounts });
    if (path === "/api/rituals/today") return route.fulfill({ json: { date: "2026-11-03", read_at: "2026-11-03T12:00:00Z", events: [], tasks: [], habits: [], upload_destinations: accounts.filter(account => !account.archived_at) } });
    if (path === "/api/imports/preview") {
      uploaded = true;
      return route.fulfill({ json: { batch_id: 88, job_id: 5 } });
    }
    if (path === "/api/jobs/5") return route.fulfill({ json: { id: 5, status: reading ? "running" : "succeeded" } });
    if (path === "/api/imports") return route.fulfill({ json: uploaded ? [batch] : [] });
    if (path === "/api/imports/88/card-statement") {
      if (conflict) return route.fulfill({ status: 409, json: { code: "invoice_changed", message: "A fatura foi alterada. Atualize a prévia e confirme as datas de novo." } });
      batch = { ...batch, revision: batch.revision + 1, card_statement: { ...batch.card_statement, ...request.postDataJSON(), confirmed: true } };
      return route.fulfill({ json: batch });
    }
    if (path === "/api/imports/88/rows/1") {
      rows[0].decision = request.postDataJSON().decision;
      batch = { ...batch, revision: batch.revision + 1, pending_count: 0 };
      return route.fulfill({ json: rows[0] });
    }
    if (path === "/api/imports/88/commit") {
      if (commitWait) await commitWait;
      if (commitConflict) return route.fulfill({ status: 409, json: { code: "invoice_changed", message: "A fatura foi alterada. Confirme as datas novamente." } });
      batch = { ...batch, state: "committed", created_count: 1, revision: batch.revision + 1, card_statement: { ...batch.card_statement, invoice_id: 42, invoice_revision: 1 } };
      return route.fulfill({ json: batch });
    }
    if (path === "/api/imports/88/preview" && method === "DELETE") { uploaded = false; return route.fulfill({ status: 204 }); }
    if (path === "/api/imports/88") return route.fulfill({ json: { batch: failure ? { ...batch, state: "failed", card_statement: null } : batch, rows, total: 1 } });
    if (path === "/api/settings") return route.fulfill({ json: { theme: "light", sidebar_state: "full", sidebar_side: "left", keyboard_shortcuts: true } });
    return route.fulfill({ json: {} });
  });
  return { calls, setReading: (value: boolean) => { reading = value; }, setConflict: (value: boolean) => { conflict = value; },
    categorize: () => { rows[0].category_id = 3; rows[0].category_source = "regra"; batch.uncategorized_count = 0; },
    holdCommit: () => { commitWait = new Promise<void>(resolve => { releaseCommit = resolve; }); },
    releaseCommit: () => releaseCommit(),
    setCommitConflict: (value: boolean) => { commitConflict = value; },
    duplicate: () => {
      batch.pending_count = 1; rows[0].decision = "revisar";
      rows[0].candidates = [{ transaction_id: 7, posted_on: "2024-02-05", description_original: "Compra parcelada sintética", amount_cents: -12500, kind: "despesa" }];
    },
  };
}

async function upload(page: Page) {
  await page.goto("/mes/2026-11/importacao");
  await page.getByLabel("Arquivo do banco").setInputFiles(pdf);
  await expect(page.locator("#bank-account option")).toHaveText(["Cartão sintético"]);
  await page.getByRole("button", { name: "Ver a prévia", exact: true }).click();
}

test("prévia mostra categoria, origem e contagem sem categoria sem revisar os itens", async ({ page }) => {
  const mock = await setup(page);
  mock.categorize();
  await upload(page);
  await expect(page.locator(".import-row").getByText("Mercado · por regra", { exact: true })).toBeVisible();
  await expect(page.getByText("0 lançamentos ficam sem categoria por enquanto.", { exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Dinheiro › Regras", exact: true })).toBeVisible();
  expect(mock.calls.some(call => call.path.endsWith("/commit") || call.path.endsWith("/resolve-quick"))).toBe(false);
});

test("PDF vai direto, exige datas, retoma e abre fatura da competência confirmada", async ({ page }, info) => {
  const mock = await setup(page);
  await upload(page);
  await expect(page.getByRole("heading", { name: "Fatura Inter", exact: true })).toBeVisible();
  expect(mock.calls.some(call => call.path.includes("/inspect"))).toBe(false);
  expect(mock.calls.some(call => call.path.includes("format=pdf") && call.path.includes("account_id=2"))).toBe(true);
  await expect(page.getByLabel("Competência", { exact: true })).toHaveValue("");
  await expect(page.locator("#import-next")).toHaveText("Falta confirmar as datas da fatura.");
  await expect(page.locator(".import-row__date")).toHaveText("05/02/2024");
  await expect(page.getByRole("button", { name: "Importar 1 lançamento", exact: true })).toBeDisabled();
  await page.getByLabel("Competência", { exact: true }).fill("2026-10");
  await page.getByLabel("Fechamento", { exact: true }).fill("2026-10-31");
  await expect(page.getByRole("button", { name: "Importar 1 lançamento", exact: true })).toBeDisabled();
  await page.getByRole("button", { name: "Confirmar datas da fatura", exact: true }).click();
  await expect(page.getByRole("button", { name: "Importar 1 lançamento", exact: true })).toBeEnabled();
  expect(mock.calls.find(call => call.method === "PATCH")?.body).toEqual({ expected_revision: 1, competence_month: "2026-10", closes_on: "2026-10-31" });
  await expect(page.locator("#statement-title")).toBeFocused();
  await expect(page.locator("#import-next")).toHaveText("1 lançamento pronto para importar.");
  await expect(page.getByText("As compras entram em outubro de 2026, em Cartão sintético.", { exact: true })).toBeVisible();
  await page.getByLabel("Fechamento", { exact: true }).fill("2026-10-30");
  await expect(page.getByText("Datas alteradas. Confirme de novo para importar.", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Importar 1 lançamento", exact: true })).toBeDisabled();
  await page.reload();
  await page.getByRole("button", { name: "Continuar", exact: true }).click();
  await expect(page.getByLabel("Fechamento", { exact: true })).toHaveValue("31/10/2026");
  await expect(page.getByLabel("Competência", { exact: true })).toHaveValue("10/2026");
  for (const theme of ["light", "dark"]) {
    await page.evaluate(theme => { document.documentElement.dataset.theme = theme; }, theme);
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
    await page.screenshot({ path: info.outputPath(`fatura-${theme}.png`), fullPage: true });
  }
  mock.holdCommit();
  const importButton = page.getByRole("button", { name: "Importar 1 lançamento", exact: true });
  await importButton.focus();
  await importButton.press("Enter");
  const importing = page.getByRole("button", { name: "Importando…", exact: true });
  await expect(importing).toBeFocused();
  await expect(importing).toHaveAttribute("aria-disabled", "true");
  await importing.press("Enter");
  expect(mock.calls.filter(call => call.path.endsWith("/commit"))).toHaveLength(1);
  mock.releaseCommit();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("1 lançamento importado em outubro.");
  await expect(page.getByRole("link", { name: "Revisar fatura", exact: true }).first()).toHaveAttribute("href", "/dinheiro/faturas/42");
  expect(mock.calls.find(call => call.path.endsWith("/commit"))?.body).toEqual({ expected_revision: 2 });
  await expect(page.getByText(/O saldo de abertura já/)).toHaveCount(0);
  await expect(page.getByRole("button", { name: /Mover a abertura/ })).toHaveCount(0);
});

test("leitura em curso e descarte não liberam commit", async ({ page }) => {
  const mock = await setup(page);
  mock.setReading(true);
  await upload(page);
  await expect(page.getByRole("button", { name: "Lendo o arquivo…", exact: true })).toHaveAttribute("aria-disabled", "true");
  await expect(page.getByRole("button", { name: "Importar 1 lançamento", exact: true })).toHaveCount(0);
  mock.setReading(false);
  await page.getByRole("button", { name: "Descartar prévia", exact: true }).click();
  await expect(page.getByRole("status").filter({ hasText: "Prévia descartada." })).toBeVisible();
  expect(mock.calls.some(call => call.path.endsWith("/commit"))).toBe(false);
});

test("histórico aponta datas pendentes e confirmação valida os campos pelo teclado", async ({ page }) => {
  const mock = await setup(page);
  await upload(page);
  await page.reload();
  await expect(page.locator(".import-batches")).toContainText("Falta confirmar as datas da fatura.");
  await page.getByRole("button", { name: "Continuar", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
  await page.getByLabel("Fechamento", { exact: true }).focus();
  const confirm = page.getByRole("button", { name: "Confirmar datas da fatura", exact: true });
  for (let tab = 0; tab < 5 && !await confirm.evaluate(element => element === document.activeElement); tab++) await page.keyboard.press("Tab");
  await expect(confirm).toBeFocused();
  await confirm.press("Enter");
  await expect(page.getByLabel("Competência", { exact: true })).toBeFocused();
  await expect(page.getByLabel("Competência", { exact: true })).toHaveAttribute("aria-invalid", "true");
  expect(mock.calls.some(call => call.method === "PATCH")).toBe(false);
  await page.getByRole("button", { name: "Importar 1 lançamento", exact: true }).press("Enter");
  expect(mock.calls.some(call => call.path.endsWith("/commit"))).toBe(false);
});

test("erro de validação de datas fica no resumo e recebe foco", async ({ page }) => {
  await setup(page);
  await upload(page);
  await page.route("**/api/imports/88/card-statement", route => route.fulfill({ status: 422, json: { code: "invoice_dates", message: "Confira a competência e o fechamento da fatura." } }));
  await page.getByLabel("Competência", { exact: true }).fill("2026-10");
  await page.getByLabel("Fechamento", { exact: true }).fill("2026-10-31");
  await page.getByRole("button", { name: "Confirmar datas da fatura", exact: true }).click();
  await expect(page.locator(".statement-summary #statement-error")).toBeFocused();
  await expect(page.locator("#statement-error")).toContainText("Confira a competência e o fechamento da fatura.");
  await expect(page.getByRole("button", { name: "Importar 1 lançamento", exact: true })).toBeDisabled();
});

test("conflito na confirmação mantém dados e oferece atualizar a prévia", async ({ page }) => {
  const mock = await setup(page);
  await upload(page);
  await page.getByLabel("Competência", { exact: true }).fill("2026-10");
  await page.getByLabel("Fechamento", { exact: true }).fill("2026-10-31");
  mock.setConflict(true);
  await page.getByRole("button", { name: "Confirmar datas da fatura", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("A fatura foi alterada");
  await expect(page.locator("#statement-error")).toBeFocused();
  await expect(page.locator(".statement-summary #statement-error")).toBeVisible();
  const alertBox = await page.locator("#statement-error").boundingBox();
  expect(alertBox && alertBox.y >= 0 && alertBox.y < page.viewportSize()!.height).toBeTruthy();
  await expect(page.getByRole("button", { name: "Importar 1 lançamento", exact: true })).toBeDisabled();
  await expect(page.getByLabel("Competência", { exact: true })).toHaveValue("10/2026");
  mock.setConflict(false);
  await page.getByRole("button", { name: "Atualizar prévia", exact: true }).click();
  await expect(page.getByLabel("Competência", { exact: true })).toHaveValue("10/2026");
  await expect(page.getByLabel("Fechamento", { exact: true })).toHaveValue("31/10/2026");
  await page.getByRole("button", { name: "Confirmar datas da fatura", exact: true }).click();
  await expect(page.getByRole("button", { name: "Importar 1 lançamento", exact: true })).toBeEnabled();
});

test("campos brasileiros validam antes de enviar, formatam ao sair e preservam edição parcial", async ({ page }) => {
  const mock = await setup(page);
  await upload(page);
  const month = page.getByLabel("Competência", { exact: true });
  const closes = page.getByLabel("Fechamento", { exact: true });
  const confirm = page.getByRole("button", { name: "Confirmar datas da fatura", exact: true });
  await month.fill("24/10/2026");
  await closes.fill("31/02/2026");
  await confirm.click();
  await expect(month).toBeFocused();
  await expect(month).toHaveAttribute("aria-invalid", "true");
  await expect(page.getByText("Informe só mês e ano", { exact: false })).toBeVisible();
  expect(mock.calls.filter(call => call.method === "PATCH")).toHaveLength(0);
  await month.fill("10/");
  await expect(month).toHaveValue("10/");
  await month.fill("102026");
  await closes.focus();
  await expect(month).toHaveValue("10/2026");
  await expect(month).not.toHaveAttribute("aria-invalid", "true");
  await confirm.click();
  await expect(closes).toBeFocused();
  expect(mock.calls.filter(call => call.method === "PATCH")).toHaveLength(0);
  await closes.fill("12/11/2026");
  await confirm.click();
  await expect(page.getByText("O fechamento deve ser até o vencimento da fatura.")).toBeVisible();
  await closes.fill("31102026");
  await confirm.click();
  await expect(page.getByText("Datas confirmadas.", { exact: true })).toBeVisible();
  expect(mock.calls.find(call => call.method === "PATCH")?.body).toEqual({ expected_revision: 1, competence_month: "2026-10", closes_on: "2026-10-31" });
  await expect(closes).toHaveValue("31/10/2026");
});

test("confirmação relê duplicatas e só decisão explícita libera o commit", async ({ page }) => {
  const mock = await setup(page);
  await upload(page);
  await page.getByLabel("Competência", { exact: true }).fill("2026-10");
  await page.getByLabel("Fechamento", { exact: true }).fill("2026-10-31");
  mock.duplicate();
  await page.getByRole("button", { name: "Confirmar datas da fatura", exact: true }).click();
  await expect(page.getByRole("button", { name: /Importar \d+ lançamento/ })).toHaveCount(0);
  await expect(page.getByText("Já existe: 05/02/2024", { exact: false })).toBeVisible();
  await page.getByRole("button", { name: "É o mesmo lançamento", exact: true }).click();
  await page.getByRole("button", { name: "Importar 0 lançamentos", exact: true }).click();
  expect(mock.calls.find(call => call.path.endsWith("/rows/1"))?.body).toEqual({ expected_revision: 2, decision: "duplicata", transaction_id: 7 });
  expect(mock.calls.find(call => call.path.endsWith("/commit"))?.body).toEqual({ expected_revision: 3 });
});

test("conflito no commit exige nova confirmação das datas", async ({ page }) => {
  const mock = await setup(page);
  await upload(page);
  await page.getByLabel("Competência", { exact: true }).fill("2026-10");
  await page.getByLabel("Fechamento", { exact: true }).fill("2026-10-31");
  await page.getByRole("button", { name: "Confirmar datas da fatura", exact: true }).click();
  mock.setCommitConflict(true);
  await page.getByRole("button", { name: "Importar 1 lançamento", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("A fatura foi alterada");
  await expect(page.getByRole("button", { name: "Importar 1 lançamento", exact: true })).toBeDisabled();
  mock.setCommitConflict(false);
  await page.getByRole("button", { name: "Confirmar datas da fatura", exact: true }).click();
  await expect(page.getByRole("button", { name: "Importar 1 lançamento", exact: true })).toBeEnabled();
});

for (const code of ["pdf_invalid", "pdf_password_required", "nao_suportado", "pdf_layout_unknown", "total_divergente"]) {
  test(`falha ${code} não oferece confirmar nem importar`, async ({ page }) => {
    const mock = await setup(page, code);
    await upload(page);
    await expect(page.getByRole("alert")).toContainText("Nenhum lançamento foi importado");
    await expect(page.getByRole("button", { name: "Confirmar datas da fatura", exact: true })).toHaveCount(0);
    expect(mock.calls.some(call => call.path.endsWith("/commit"))).toBe(false);
  });
}

test("celular envia PDF bancário, filtra cartão e aguarda leitura no PC", async ({ page }) => {
  const mock = await setup(page);
  mock.setReading(true);
  await page.goto("/m/hoje");
  await page.getByRole("button", { name: "Enviar arquivo", exact: true }).click();
  await page.getByRole("combobox", { name: "Conta", exact: true }).selectOption("2");
  await page.getByRole("combobox", { name: "Formato", exact: true }).selectOption("pdf");
  await expect(page.getByRole("combobox", { name: "Conta", exact: true })).toHaveValue("2");
  await expect(page.getByText("Planilhas e CSV: mapeie no PC, em Mês › Importação.", { exact: true })).toHaveCount(0);
  await expect(page.getByRole("combobox", { name: "Conta", exact: true }).locator("option")).toHaveText(["Escolha a conta", "Cartão sintético · BRL"]);
  await page.getByRole("combobox", { name: "Conta", exact: true }).selectOption("2");
  await page.getByLabel("Arquivo", { exact: true }).setInputFiles(pdf);
  await page.getByRole("button", { name: "Ver a prévia", exact: true }).click();
  await expect(page.getByText("Lendo o estado da prévia…", { exact: true })).toBeVisible();
  mock.setReading(false);
  await expect(page.getByText("Arquivo recebido. Confira a prévia e confirme no PC.", { exact: true })).toBeVisible();
  expect(mock.calls.some(call => call.path.includes("format=pdf"))).toBe(true);
  expect(mock.calls.some(call => call.path.includes("investments/imports"))).toBe(false);
  await expect(page.getByRole("button", { name: "Importar 1 lançamento", exact: true })).toHaveCount(0);
  await page.context().setOffline(true);
  await expect(page.getByText("Sem conexão com o PC.", { exact: true }).last()).toBeVisible();
  await page.context().setOffline(false);
});
