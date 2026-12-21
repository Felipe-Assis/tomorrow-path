// Mês › Fechamento e Importação (1.9b; 05 linha 1.9 e Task 15). O caso principal roda no banco
// descartável do e2e: importa o OFX sintético da 1.3 e o relatório B3 sintético, lança um manual,
// revisa só o que as regras não resolveram, fecha e reabre com motivo. Lote revisado não se desfaz
// (a revisão conta como edição, 03 §4.1); o lote desfeito é um segundo OFX importado depois de reabrir.
// Desktop e celular dividem o mesmo banco e rodam juntos, então cada projeto usa um mês e contas próprias.
import { closeSync, openSync, readFileSync, rmSync } from "node:fs";
import path from "node:path";
import AxeBuilder from "@axe-core/playwright";
// Falha HTTP vira console.error no navegador; os casos de 409 e 500 ficam fora do guard.
import { test as plain, type Locator, type Page, type TestInfo } from "@playwright/test";
import type { components } from "../src/api/types";
import { accounts, categories, transactions } from "./dinheiro-data";
import { expect, test } from "./fixtures";

type MonthView = components["schemas"]["MonthView"];
type BatchOut = components["schemas"]["BatchPreview"]["batch"];
type RowOut = components["schemas"]["RowOut"];
type Candidate = RowOut["candidates"][number];
const headers = { "X-TomorrowPath": "1" };
const root = path.resolve(import.meta.dirname, "../..");
const NAMES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro"];
/** Mês próprio por projeto (desktop setembro, celular agosto) e por repetição, sem fevereiro. */
function projectMonth(info: TestInfo): { month: string; name: string } {
  const number = (info.project.name === "celular" ? 8 : 9) - 2 * (info.repeatEachIndex % 3);
  return { month: `2026-${String(number).padStart(2, "0")}`, name: NAMES[number - 1] };
}
// O money() da tela põe espaço sem quebra depois de R$ (voz §4).
const nb = (text: string) => text.replaceAll("R$ ", "R$ ");

/** OFX da 1.3 (setembro de 2026) com as datas e os FITIDs trocados para o mês do projeto, só em memória. */
function ofxFor(month: string, file = "conta-sgml-1252.ofx"): Buffer {
  const text = readFileSync(path.join(root, "tests/fixtures/ofx", file)).toString("latin1");
  return Buffer.from(text.replaceAll("202609", month.replace("-", "")), "latin1");
}

async function created(page: Page, url: string, data: unknown): Promise<{ id: number }> {
  const response = await page.request.post(url, { headers, data });
  expect(response.status()).toBe(201);
  return response.json();
}

/** Prévia ainda em leitura conta como pendência de qualquer mês (1.9a), então o fluxo com o banco
 *  real roda um projeto de cada vez; a trava fica na pasta descartável do e2e. */
async function exclusive(body: () => Promise<void>) {
  const lock = path.join(process.env.TOMORROW_PATH_E2E_DATA_DIR!, "mes-e2e.lock");
  for (;;) {
    try { closeSync(openSync(lock, "wx")); break; } catch { await new Promise((resolve) => setTimeout(resolve, 250)); }
  }
  try { await body(); } finally { rmSync(lock, { force: true }); }
}

const press = (info: TestInfo, target: Locator) => (info.project.name === "celular" ? target.tap() : target.click());

async function noHorizontalScroll(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
}

test("importa OFX e B3, lança um manual, revisa, fecha, reabre e desfaz o lote", async ({ page }, info) => {
  test.setTimeout(180_000);
  await exclusive(() => closingFlow(page, info));
});

test("maiores compras depois da primeira página descontam os estornos do mês seguinte", async ({ page }, info) => {
  test.setTimeout(120_000);
  await exclusive(async () => {
    const month = `${2030 + info.repeatEachIndex}-${info.project.name === "desktop" ? "04" : "06"}`;
    const account = await created(page, "/api/money/accounts", { name: `Conta das compras ${month}`, kind: "corrente", opening_date: `${month}-01` });
    const day = `${month.replace("-", "")}01`;
    const rows = Array.from({ length: 500 }, (_, i) =>
      `<STMTTRN><TRNTYPE>DEBIT</TRNTYPE><DTPOSTED>${day}</DTPOSTED><TRNAMT>-1.00</TRNAMT><FITID>${i}</FITID><MEMO>Compra pequena ${i}</MEMO></STMTTRN>`).join("");
    const file = ofxFor(month, "conta-xml-utf8.ofx").toString("utf8").replace(/<STMTTRN>[\s\S]*<\/STMTTRN>/, rows);
    const preview = await page.request.post(`/api/imports/preview?format=ofx&account_id=${account.id}&filename=compras.ofx`, {
      headers: { ...headers, "Content-Type": "application/octet-stream" }, data: Buffer.from(file),
    });
    expect(preview.status()).toBe(202);
    const { job_id, batch_id } = await preview.json();
    await expect.poll(async () => (await (await page.request.get(`/api/jobs/${job_id}`)).json()).status).toBe("succeeded");
    const { batch } = await (await page.request.get(`/api/imports/${batch_id}?limit=1`)).json();
    const imported = await page.request.post(`/api/imports/${batch_id}/commit`, { headers, data: { expected_revision: batch.revision } });
    expect((await imported.json()).created_count).toBe(500);

    const url = "/api/money/transactions";
    for (const [name, credit] of [["Cadeira", 3291], ["Mesa", 20000]] as const) {
      const buy = await page.request.post(url, { headers, data: {
        account_id: account.id, posted_on: `${month}-20`, kind: "despesa", amount_cents: -20000, description: name,
      } });
      const refund = await page.request.post(url, { headers, data: {
        account_id: account.id, posted_on: `${month.slice(0, 4)}-${info.project.name === "desktop" ? "05" : "07"}-01`,
        kind: "estorno", amount_cents: credit, description: `Estorno ${name}`,
      } });
      const { transaction } = await refund.json();
      const linked = await page.request.patch(`${url}/${transaction.id}`, { headers, data: {
        expected_revision: transaction.revision, reversal_of_id: (await buy.json()).transaction.id,
      } });
      expect(linked.status()).toBe(200);
    }
    await page.goto(`/mes/${month}/fechamento`);
    const list = page.getByRole("region", { name: "As maiores compras do mês" });
    await expect(list.getByRole("listitem")).toHaveCount(5);
    await expect(list.getByRole("listitem").first()).toContainText("Cadeira");
    await expect(list.getByRole("listitem").first()).toContainText(nb("R$ 167,09"));
    await expect(list.getByText("Mesa", { exact: true })).toHaveCount(0);
  });
});

async function closingFlow(page: Page, info: TestInfo) {
  const { month, name } = projectMonth(info);
  const Name = name[0].toUpperCase() + name.slice(1);
  const tag = `${info.project.name}-${Date.now().toString(36)}`;
  const h1 = page.locator("h1");
  const account = await created(page, "/api/money/accounts", { name: `Conta sintética ${tag}`, kind: "corrente", opening_date: "2026-01-01" });
  await created(page, "/api/money/accounts", { name: `B3 sintética ${tag}`, kind: "investimento", custodian: "B3", opening_date: "2026-01-01" });
  const spend = await created(page, "/api/money/categories", { name: `Mercado ${tag}`, type: "despesa" });
  await created(page, "/api/money/categories", { name: `Salário ${tag}`, type: "receita" });
  await created(page, "/api/money/category-rules", { description: "TARIFA", account_id: account.id, category_id: spend.id });

  // OFX pela Importação do Mês.
  await page.goto(`/mes/${month}/importacao`);
  await expect(h1).toHaveText(`Extratos e faturas de ${name} entram por aqui.`);
  await expect(page.getByRole("navigation", { name: "Visões do mês" }).getByRole("link", { name: "Importação" })).toHaveAttribute("aria-current", "page");
  const form = page.locator("form.bank-import");
  await form.getByLabel("Conta").selectOption({ label: `Conta sintética ${tag}` });
  await form.getByLabel("Arquivo do banco").setInputFiles({ name: `extrato-${tag}.ofx`, mimeType: "application/x-ofx", buffer: ofxFor(month) });
  await press(info, form.getByRole("button", { name: "Ver a prévia" }));
  await expect(h1).toHaveText("6 lançamentos lidos.");
  await expect(page.locator(".headline__sub")).toHaveText(nb(`Conta sintética ${tag} · extrato-${tag}.ofx · total lido R$ 3.814,06`));
  await expect(page.getByRole("heading", { name: "6 lançamentos conferidos." })).toBeVisible();
  await noHorizontalScroll(page);
  await page.screenshot({ path: info.outputPath("importacao-previa.png"), fullPage: true });
  await press(info, page.getByRole("button", { name: "Importar 6 lançamentos" }));
  await expect(h1).toHaveText(`6 lançamentos importados em ${name}.`);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);

  // Um lançamento à mão, na mesma tela.
  const manual = page.locator("details.manual-entry");
  await press(info, manual.locator("summary"));
  await manual.getByLabel("Conta").selectOption({ label: `Conta sintética ${tag}` });
  await manual.getByLabel("Data").fill(`15/${month.slice(5)}/${month.slice(0, 4)}`);
  await manual.getByLabel("Descrição").fill(`FEIRA ${tag}`);
  await manual.getByLabel("Valor em reais").fill("0,00");
  await press(info, manual.getByRole("button", { name: "Lançar" }));
  await expect(manual.getByLabel("Valor em reais")).toBeFocused();
  await expect(manual.getByText("Informe um valor maior que zero.")).toBeVisible();
  await manual.getByLabel("Valor em reais").fill("32,50");
  await press(info, manual.getByRole("button", { name: "Lançar" }));
  await expect(manual.getByRole("status")).toHaveText("Lançamento criado. Ele aparece para revisar no Fechamento.");

  // B3 pela tela de Dinheiro, que a Importação do Mês indica para investimentos.
  await press(info, page.getByRole("link", { name: "Importar investimentos" }));
  await expect(page).toHaveURL(/\/dinheiro\/importar$/);
  await expect(page.locator("#import-file")).toBeVisible();
  const b3Account = page.locator("#import-account");
  if (await b3Account.count()) await b3Account.selectOption({ label: `B3 sintética ${tag}` });
  await page.locator("#import-month").fill(`${month.slice(5)}/${month.slice(0, 4)}`);
  await page.locator("#import-file").setInputFiles(path.join(root, "tests/fixtures/investimentos/b3/consolidado-mensal/b3-relatorio-consolidado-mensal.sintetico.xlsx"));
  await press(info, page.getByRole("button", { name: "Ver a prévia" }));
  await page.getByLabel(`O relatório é de ${name} de 2026`).check();
  await press(info, page.getByRole("button", { name: `Importar o relatório de ${name}` }));
  await expect(h1).toHaveText(`Relatório de ${name} importado.`);

  // Fechamento: só os lançamentos sem regra passam pela fila.
  await page.goto(`/mes/${month}/fechamento`);
  await expect(h1).toHaveText(nb(`Sobram R$ 3.781,56 em ${name}.`));
  await expect(page.locator(".headline__sub > span")).toHaveText(nb("Entradas R$ 5.150,00 · Saídas R$ 1.368,44 · Importado, 7 para revisar"));
  const next = page.locator(".closing-next");
  await expect(next.getByRole("heading", { level: 2 })).toHaveText(`Faltam 7 lançamentos para revisar, depois fechar ${name}`);
  const steps = next.getByRole("list", { name: "Etapas" });
  await expect(steps.getByRole("listitem")).toHaveText(["Importado, concluído", "Revisado: faltam 7 para revisar, passo atual", "A fechar, próximo passo"]);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await press(info, next.getByRole("button", { name: "Confirmar 1 lançamento com categoria pela regra" }));
  await expect(next.getByRole("status")).toHaveText("1 lançamento confirmado.");
  await expect(next.getByRole("heading", { level: 2 })).toHaveText(`Faltam 6 lançamentos para revisar, depois fechar ${name}`);
  await press(info, next.getByRole("button", { name: "Revisar os 6 lançamentos" }));
  const sheet = page.getByRole("dialog", { name: "Revisar lançamentos" });
  for (let left = 6; left > 0; left--) {
    await expect(sheet.locator(".sheet__ctx")).toHaveText(left === 1 ? "1 lançamento para revisar." : `${left} lançamentos para revisar.`);
    const select = sheet.getByLabel("Categoria");
    const options = await select.locator("option").allTextContents();
    await select.selectOption({ label: options.find((option) => option.endsWith(tag))! });
    await press(info, sheet.getByRole("button", { name: "Marcar como revisado" }));
  }
  await expect(sheet).toBeHidden();
  await expect(next.getByRole("heading", { level: 2 })).toHaveText(`Tudo revisado, falta fechar ${name}`);
  await expect(steps.getByRole("listitem")).toHaveText(["Importado, concluído", "Revisado: nada para revisar, concluído", "A fechar, passo atual"]);
  await expect(next.getByText(/^Cobre \d+ contas?: /)).toContainText(`Conta sintética ${tag}`);
  await press(info, next.getByRole("button", { name: `Fechar ${name}` }));
  await expect(next.getByRole("status")).toHaveText(`${Name} fechado.`);
  await expect(next.getByRole("heading", { level: 2 })).toHaveText(`${Name} está fechado`);
  await expect(page.locator(".headline__sub")).toHaveText(nb("Entradas R$ 5.150,00 · Saídas R$ 1.368,44 · Fechado"));
  await expect(steps.getByRole("listitem")).toHaveText(["Importado, concluído", "Revisado: nada para revisar, concluído", "Fechado, concluído"]);
  await noHorizontalScroll(page);
  await page.screenshot({ path: info.outputPath("fechamento-fechado.png"), fullPage: true });

  // Reabrir pede motivo.
  await press(info, next.getByRole("button", { name: `Reabrir ${name}` }));
  const reopen = page.getByRole("dialog", { name: `Reabrir ${name}` });
  await press(info, reopen.getByRole("button", { name: `Reabrir ${name}` }));
  await expect(reopen.getByText("Escreva o motivo da reabertura.")).toBeVisible();
  await reopen.getByLabel("Motivo").fill("Faltou conferir um lançamento.");
  await press(info, reopen.getByRole("button", { name: `Reabrir ${name}` }));
  await expect(reopen).toBeHidden();
  await expect(next.getByRole("status")).toHaveText(`${Name} reaberto.`);
  await expect(next.getByRole("heading", { level: 2 })).toHaveText(`Tudo revisado, falta fechar ${name}`);

  // Um segundo extrato depois de reabrir; o primeiro lote, já revisado, não pode ser desfeito.
  await press(info, page.getByRole("navigation", { name: "Visões do mês" }).getByRole("link", { name: "Importação" }));
  await form.getByLabel("Conta").selectOption({ label: `Conta sintética ${tag}` });
  await form.getByLabel("Arquivo do banco").setInputFiles({ name: `extrato2-${tag}.ofx`, mimeType: "application/x-ofx", buffer: ofxFor(month, "conta-xml-utf8.ofx") });
  await press(info, form.getByRole("button", { name: "Ver a prévia" }));
  await expect(h1).toHaveText("3 lançamentos lidos.");
  await press(info, page.getByRole("button", { name: "Importar 3 lançamentos" }));
  await expect(h1).toHaveText(`3 lançamentos importados em ${name}.`);
  const undo = page.getByRole("dialog", { name: "Desfazer importação" });
  const reviewed = page.locator(".import-batches li", { hasText: `extrato-${tag}.ofx` });
  await press(info, reviewed.getByRole("button", { name: "Desfazer importação" }));
  await expect(undo.getByText(/^Esta importação não pode ser desfeita: 6 lançamentos foram revisados ou editados depois da importação\./)).toBeVisible();
  await expect(undo.getByRole("button", { name: "Desfazer importação" })).toHaveCount(0);
  await press(info, undo.getByRole("button", { name: "Manter importação" }));
  await expect(undo).toBeHidden();
  const batch = page.locator(".import-batches li", { hasText: `extrato2-${tag}.ofx` });
  await press(info, batch.getByRole("button", { name: "Desfazer importação" }));
  await expect(undo.getByText("3 lançamentos saem do TomorrowPath.")).toBeVisible();
  await press(info, undo.getByRole("button", { name: "Desfazer importação" }));
  await expect(page.locator(".import-batches").getByRole("status")).toHaveText("Importação desfeita.");
  await expect(batch).toContainText("Desfeita");
  await noHorizontalScroll(page);
  await page.screenshot({ path: info.outputPath("importacao-desfeita.png"), fullPage: true });

  await press(info, page.getByRole("navigation", { name: "Visões do mês" }).getByRole("link", { name: "Fechamento" }));
  await expect(h1).toHaveText(nb(`Sobram R$ 3.781,56 em ${name}.`));
  await expect(page.locator(".headline__sub > span")).toHaveText(nb("Entradas R$ 5.150,00 · Saídas R$ 1.368,44 · Importado, nada para revisar"));
}

// Outubro do apêndice para os estados da tela, com a API simulada.
function octoberView(extra: Partial<MonthView> = {}): MonthView {
  const flow = (saidas: number, pendentes = 0) => ({ entradas_cents: 0, saidas_cents: saidas, fluxo_cents: -saidas, entradas_pendentes_cents: 0, saidas_pendentes_cents: pendentes });
  return {
    formula_version: "month-v1", month: "2026-10", as_of: "2026-10-24",
    flow: { entradas_cents: 1240000, saidas_cents: 982598, fluxo_cents: 257402, entradas_pendentes_cents: 0, saidas_pendentes_cents: 4437 },
    categories: [
      { category_id: 1, flow: flow(320000) }, { category_id: 3, flow: flow(148022) }, { category_id: 6, flow: flow(112313) },
      { category_id: 5, flow: flow(77440, 3800) }, { category_id: 9, flow: flow(10915, 437) }, { category_id: null, flow: flow(313908) },
    ],
    limits: [
      { month: "2026-10", category_id: 5, limit_cents: 60000, revision: 1, spent_cents: 81240, pending_cents: 0, remaining_cents: -21240, exceeded_cents: 21240 },
      { month: "2026-10", category_id: 3, limit_cents: 160000, revision: 1, spent_cents: 148022, pending_cents: 0, remaining_cents: 11978, exceeded_cents: 0 },
    ],
    installments: [], invoices: [], account_ids: [1, 2, 3, 4], invoice_ids: [],
    investments: { as_of: "2026-10-24", total: {}, accounts: [], kinds: [] }, investment_positions: [],
    state: "importado", revision: 3, closed_at: null,
    pending: [11, 13, 14, 12].map((id) => ({ kind: "sem_categoria" as const, transaction_id: id, invoice_id: null, batch_id: null })),
    alerts: [], ...extra,
  } as unknown as MonthView;
}

async function mockMoney(page: Page) {
  await page.route("**/api/money/accounts", (route) => route.fulfill({ json: accounts }));
  await page.route("**/api/money/categories", (route) => route.fulfill({ json: categories }));
  await page.route("**/api/money/transactions?*", (route) => route.fulfill({ json: { items: [], total: 0, limit: 500, offset: 0 } }));
}

test("manchete e subtítulo do fechamento iguais à tabela 6.4", async ({ page }) => {
  await mockMoney(page);
  await page.route("**/api/rituals/months/2026-10", (route) => route.fulfill({ json: octoberView() }));
  await page.goto("/mes/2026-10/fechamento");
  await expect(page.locator("h1")).toHaveText(nb("Sobram R$ 2.529,65 em outubro. Restaurantes passou do limite."));
  await expect(page.locator(".headline__sub > span")).toHaveText(nb("Entradas R$ 12.400,00 · Saídas R$ 9.870,35 · Importado, 4 para revisar"));
  await expect(page.locator(".closing-next h2")).toHaveText("Faltam 4 lançamentos para revisar, depois fechar outubro");
  await expect(page.getByText(nb("Passou R$ 212,40 do limite."))).toBeVisible();
  await expect(page.getByRole("list", { name: "Alertas do mês" })).toHaveCount(0);
  await noHorizontalScroll(page);
});

// Mês + 2 faturas (crítica de tela X-5, A1/A2/M2/M3): cartões de verdade, nomes únicos nas regiões,
// um só "Preparar agora", rascunho de fatura junto da linha da fatura e axe na página inteira.
const cards = [...accounts, { ...accounts[0], id: 8, name: "Cartão Inter", institution: "Inter", due_day: 5 }];
const nubank = { id: 77, account_id: 1, closes_on: "2026-10-24", due_on: "2026-11-01", informed_total_cents: 123450, items_total_cents: 123450 };
const inter = { id: 78, account_id: 8, closes_on: "2026-10-28", due_on: "2026-11-05", informed_total_cents: 45600, items_total_cents: 45600 };
const readyDraft = (frases: string[], digest: string) => ({
  draft: { status: "pronto", frases, sugestoes: [], gerado_em: "2026-11-02T08:04:00-03:00", message: null }, enabled: true, digest, pending: false, busy: false,
});
const waiting = { draft: { status: "ausente", frases: [], sugestoes: [], gerado_em: null, message: null }, enabled: true, digest: null, pending: true, busy: false };
const gone = { draft: { status: "descartado", frases: [], sugestoes: [], gerado_em: null, message: null }, enabled: true, digest: null, pending: false, busy: false };

async function invoiceMonth(page: Page, theme: string, reviews: Record<string, unknown>) {
  await mockMoney(page);
  await page.route("**/api/money/accounts", (route) => route.fulfill({ json: cards }));
  await page.route("**/api/settings", async (route) => route.fulfill({ json: { ...await (await route.fetch()).json(), theme } }));
  await page.route("**/api/rituals/months/2026-10", (route) => route.fulfill({ json: octoberView({ invoices: [nubank, inter], invoice_ids: [77, 78] } as Partial<MonthView>) }));
  for (const [api, body] of Object.entries(reviews)) {
    await page.route(`**/api/reviews/${api}`, (route) => route.fulfill({ json: typeof body === "function" ? body() : body }));
  }
}

for (const theme of ["light", "dark"]) {
  test(`rascunhos do mês e das faturas juntos, com nomes únicos e um só preparo (${theme})`, async ({ page }, info) => {
    await invoiceMonth(page, theme, {
      "mes/2026-10": readyDraft(["Outubro fechou com sobra."], "a".repeat(64)),
      "fatura/77": readyDraft(["A fatura chegou com 4 lançamentos."], "b".repeat(64)),
      "fatura/78": waiting,
    });
    await page.goto("/mes/2026-10/fechamento");
    const month = page.getByRole("region", { name: "Rascunho do Claude: outubro", exact: true });
    const first = page.getByRole("region", { name: "Rascunho do Claude: fatura do Nubank", exact: true });
    const second = page.getByRole("region", { name: "Rascunho do Claude: fatura do Inter", exact: true });
    await expect(month).toContainText("Outubro fechou com sobra.");
    await expect(first).toContainText("A fatura chegou com 4 lançamentos.");
    await expect(first.getByRole("button", { name: "Usar como ponto de partida" })).toHaveCount(0);
    await expect(second).toContainText("Fatura do Inter que vence 05/11");
    await expect(second).toContainText("A revisão desta fatura ainda não foi preparada.");
    // O preparo é um só para tudo: o botão fica no rascunho do mês e diz que falta a fatura.
    await expect(page.getByRole("button", { name: "Preparar agora" })).toHaveCount(1);
    await expect(month.getByRole("button", { name: "Preparar agora" })).toBeVisible();
    await expect(month).toContainText("A revisão da fatura do Inter ainda não foi preparada.");
    // As faturas vêm abaixo do rascunho do mês, cada rascunho junto da linha da sua fatura.
    const items = page.locator(".month-invoice");
    await expect(items).toHaveCount(2);
    await expect(items.nth(0)).toContainText(nb("Fatura do Nubank R$ 1.234,50"));
    await expect(items.nth(0).getByRole("region")).toHaveAccessibleName("Rascunho do Claude: fatura do Nubank");
    await expect(items.nth(1).getByRole("region")).toHaveAccessibleName("Rascunho do Claude: fatura do Inter");
    expect(await page.evaluate(() => {
      const draft = document.querySelector(".rascunho")!;
      return Boolean(draft.compareDocumentPosition(document.querySelector(".month-invoice")!) & Node.DOCUMENT_POSITION_FOLLOWING);
    })).toBe(true);
    await expect(page.locator(".month-support")).not.toContainText("Fatura");
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    await noHorizontalScroll(page);
    await page.screenshot({ path: info.outputPath(`fechamento-faturas-${theme}.png`), fullPage: true });
  });
}

test("fatura descartada continua dizendo qual é, e preparar é uma ação só", async ({ page }, info) => {
  let discarded = 0;
  let prepared = 0;
  await invoiceMonth(page, "light", {
    "mes/2026-10": waiting,
    "fatura/77": () => (discarded ? gone : readyDraft(["A fatura chegou com 4 lançamentos."], "b".repeat(64))),
    "fatura/78": waiting,
  });
  await page.route("**/api/reviews/fatura/77/discard", (route) => {
    discarded++;
    expect(route.request().postDataJSON()).toEqual({ digest: "b".repeat(64) });
    return route.fulfill({ json: gone });
  });
  await page.route("**/api/reviews/prepare", (route) => { prepared++; return route.fulfill({ status: 202, json: { status: "iniciado" } }); });
  await page.goto("/mes/2026-10/fechamento");
  const month = page.getByRole("region", { name: "Rascunho do Claude: outubro", exact: true });
  await expect(month).toContainText("As revisões do mês e de 1 fatura ainda não foram preparadas.");
  const first = page.getByRole("region", { name: "Rascunho do Claude: fatura do Nubank", exact: true });
  await first.getByRole("button", { name: "Descartar", exact: true }).click();
  await expect.poll(() => discarded).toBe(1);
  await expect(first).toContainText("Fatura do Nubank que vence 01/11");
  await expect(first.getByText("Rascunho descartado.", { exact: true })).toBeFocused();
  await expect(page.getByRole("button", { name: "Preparar agora" })).toHaveCount(1);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await page.screenshot({ path: info.outputPath("fechamento-fatura-descartada.png"), fullPage: true });
  await month.getByRole("button", { name: "Preparar agora" }).click();
  await expect.poll(() => prepared).toBe(1);
});

// Dois cartões do mesmo banco (revisão da correção, achado alto): o nome da conta, que guarda os
// últimos dígitos, separa as faturas; quando o nome também se repete, entra o vencimento.
test("dois cartões do mesmo banco têm faturas com nomes únicos", async ({ page }) => {
  const twins = [
    { ...accounts[0], name: "Nubank final 1234" }, { ...accounts[0], id: 9, name: "Nubank final 5678" },
    { ...accounts[0], id: 10, name: "Cartão Inter", institution: "Inter" }, { ...accounts[0], id: 11, name: "Cartão Inter", institution: "Inter" },
  ];
  const list = [nubank, { ...nubank, id: 79, account_id: 9 }, { ...inter, account_id: 10 }, { ...inter, id: 80, account_id: 11, due_on: "2026-11-10" }];
  await invoiceMonth(page, "light", {
    "mes/2026-10": readyDraft(["Outubro fechou com sobra."], "a".repeat(64)),
    "fatura/77": readyDraft(["Fatura do final 1234."], "b".repeat(64)),
    "fatura/79": waiting, "fatura/78": readyDraft(["Inter de 05/11."], "c".repeat(64)), "fatura/80": waiting,
  });
  await page.route("**/api/money/accounts", (route) => route.fulfill({ json: twins }));
  await page.route("**/api/rituals/months/2026-10", (route) => route.fulfill({ json: octoberView({ invoices: list, invoice_ids: [77, 79, 78, 80] } as Partial<MonthView>) }));
  await page.goto("/mes/2026-10/fechamento");
  const names = ["Rascunho do Claude: fatura do Nubank final 1234", "Rascunho do Claude: fatura do Nubank final 5678",
    "Rascunho do Claude: fatura do Cartão Inter que vence 05/11", "Rascunho do Claude: fatura do Cartão Inter que vence 10/11"];
  const items = page.locator(".month-invoice");
  await expect(items).toHaveCount(4);
  for (const [index, name] of names.entries()) await expect(items.nth(index).getByRole("region")).toHaveAccessibleName(name);
  await expect(items.nth(1)).toContainText("Fatura do Nubank final 5678 que vence 01/11");
  await expect(page.getByRole("region", { name: names[0], exact: true })).toContainText("Fatura do final 1234.");
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

// Mês pronto e só a fatura a preparar (revisão da correção, achado médio): o preparo termina sem que
// nenhuma consulta veja busy, e a tela acompanha pelo estado das revisões, sem esperar o tempo limite.
test("preparar só a fatura termina quando ela fica pronta, mesmo sem ver busy", async ({ page }) => {
  let preparedAt = 0;
  const done = () => preparedAt > 0 && Date.now() - preparedAt > 1500;
  await invoiceMonth(page, "light", {
    "mes/2026-10": readyDraft(["Outubro fechou com sobra."], "a".repeat(64)),
    "fatura/77": readyDraft(["A fatura chegou com 4 lançamentos."], "b".repeat(64)),
    "fatura/78": () => (done() ? readyDraft(["A fatura do Inter ficou pronta."], "d".repeat(64)) : waiting),
  });
  await page.route("**/api/reviews/prepare", (route) => { preparedAt = Date.now(); return route.fulfill({ status: 202, json: { status: "iniciado" } }); });
  await page.goto("/mes/2026-10/fechamento");
  const month = page.getByRole("region", { name: "Rascunho do Claude: outubro", exact: true });
  await month.getByRole("button", { name: "Preparar agora" }).click();
  await expect(month).toContainText("Preparando a revisão…");
  const second = page.getByRole("region", { name: "Rascunho do Claude: fatura do Inter", exact: true });
  await expect(second).toContainText("A fatura do Inter ficou pronta.", { timeout: 10_000 });
  await expect(month).not.toContainText("Preparando a revisão…");
  await expect(page.getByRole("button", { name: "Preparar agora" })).toHaveCount(0);
  await expect(page.getByRole("alert")).toHaveCount(0);
});

test("alertas do fechamento: uma linha cada", async ({ page }) => {
  await mockMoney(page);
  const alerts = [{ kind: "assinatura_subiu", message: "A Netflix subiu de R$ 39,90 para R$ 44,90." }, { kind: "cobranca_duplicada", message: "A academia cobrou duas vezes em 05/10." }];
  await page.route("**/api/rituals/months/2026-10", (route) => route.fulfill({ json: octoberView({ alerts }) }));
  await page.goto("/mes/2026-10/fechamento");
  await expect(page.getByRole("list", { name: "Alertas do mês" }).getByRole("listitem")).toHaveText(alerts.map((item) => item.message));
});

plain("fechar com pendência nova é recusado e a tela mostra o que falta", async ({ page }) => {
  await mockMoney(page);
  let view = octoberView({ pending: [], state: "importado" });
  await page.route("**/api/rituals/months/2026-10", (route) => route.fulfill({ json: view }));
  await page.route("**/api/rituals/months/2026-10/review", (route) => {
    view = { ...view, pending: [{ kind: "fatura_sem_conciliar", transaction_id: null, invoice_id: 7, batch_id: null }] };
    return route.fulfill({ status: 409, json: { code: "month_pending", message: "Resolva as pendências do mês antes de continuar." } });
  });
  await page.goto("/mes/2026-10/fechamento");
  const next = page.locator(".closing-next");
  await next.getByRole("button", { name: "Fechar outubro" }).click();
  await expect(next.getByRole("alert")).toHaveText("Resolva as pendências do mês antes de continuar.");
  await expect(next.getByRole("heading", { level: 2 })).toHaveText("Falta 1 fatura para conciliar, depois fechar outubro");
  await expect(next.getByRole("link", { name: "Ver a fatura" })).toHaveAttribute("href", "/dinheiro/faturas/7");
});

plain("fechamento: carregando, erro, vazio e desatualizado", async ({ page }) => {
  await mockMoney(page);
  let reply: "erro" | "vazio" | "ok" = "erro";
  await page.route("**/api/rituals/months/2026-10", async (route) => {
    if (reply === "erro") return route.fulfill({ status: 500, json: { code: "internal", message: "Erro." } });
    const empty = octoberView({ categories: [], pending: [], flow: { entradas_cents: 0, saidas_cents: 0, fluxo_cents: 0, entradas_pendentes_cents: 0, saidas_pendentes_cents: 0 } });
    return route.fulfill({ json: reply === "vazio" ? empty : octoberView() });
  });
  await page.goto("/mes/2026-10/fechamento");
  await expect(page.getByRole("heading", { name: "Não foi possível carregar o fechamento" })).toBeVisible();
  reply = "vazio";
  await page.getByRole("button", { name: "Tentar de novo" }).click();
  await expect(page.getByRole("heading", { name: "Nenhum lançamento em outubro" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Importar extrato ou fatura" })).toHaveAttribute("href", "/mes/2026-10/importacao");
  reply = "ok";
  await page.getByRole("button", { name: "Atualizar o fechamento" }).click();
  await expect(page.locator("h1")).toHaveText(nb("Sobram R$ 2.529,65 em outubro. Restaurantes passou do limite."));
  reply = "erro";
  await page.getByRole("button", { name: "Atualizar o fechamento" }).click();
  await expect(page.getByRole("heading", { name: "Fechamento desatualizado" })).toBeVisible();
  await expect(page.locator("h1")).toHaveText(nb("Sobram R$ 2.529,65 em outubro. Restaurantes passou do limite."));
});

// Correção da revisão (1.9b): estados da Importação e do Fechamento com a API simulada.
const batchOut = (id: number, extra: Partial<BatchOut> = {}): BatchOut => ({
  historical: false, cutoff_on: null, cutoff_excluded_count: 0, first_row_on: null, last_row_on: null,
  before_opening_count: 0, overlap_by_month: [], reviewed_count: 0, unreviewed_count: 3, skipped_duplicate_count: 0,
  uncategorized_count: 0,
  id, account_id: 2, profile_id: null, display_name: `extrato-${id}.ofx`, format: "ofx", parser_version: "ofx-1", namespace: "ofx:260",
  period_key: null, competence_month: null, state: "committed", job_id: null, error_code: null, row_count: 3, created_count: 3, linked_count: 0,
  changed_count: 0, ignored_count: 0, pending_count: 0, sum_cents: -10000, can_undo: true, created_at: "2026-10-20T12:00:00Z",
  committed_at: "2026-10-20T12:01:00Z", undo_at: null, revision: 1, ...extra,
});
const openBatch = (id: number, rows: number) => batchOut(id, { state: "preview", committed_at: null, row_count: rows, created_count: 0, unreviewed_count: 0, can_undo: false });
const rowOut = (n: number, extra: Partial<RowOut> = {}): RowOut => ({
  before_opening: false,
  category_id: null, category_source: null, category_rule_id: null, row_number: n, posted_on: "2026-10-02", amount_cents: -1000 - n, kind: "despesa",
  description_original: `COMPRA ${n}`, description_normalized: `COMPRA ${n}`, fitid: `F${n}`, original_currency: null, original_minor_units: null,
  original_scale: null, exchange_rate_decimal: null, installment_number: null, installment_total: null, candidates: [], decision: "nova",
  decided_by: "sistema", effect: "criar", transaction_id: null, error_code: null, ...extra,
});
const candidate = (transaction_id: number, posted_on: string, description_original: string, amount_cents: number): Candidate =>
  ({ transaction_id, match: "data", posted_on, description_original, amount_cents, kind: "despesa" });
const toCheck = (n: number, candidates: Candidate[]) => rowOut(n, {
  decision: "revisar", effect: null, posted_on: "2026-10-05", description_original: candidates[0].description_original, amount_cents: candidates[0].amount_cents, candidates,
});

/** /api/imports simulado: uma prévia aberta (linhas paginadas como no backend), o histórico e os pedidos recebidos. */
async function mockImports(page: Page, open: { batch: BatchOut; rows: RowOut[] }, history: BatchOut[], fail: number[] = []) {
  const calls: { method: string; path: string; body: unknown }[] = [];
  const pending = () => open.rows.filter((row) => row.decision === "revisar" || row.decision === "conflito").length;
  const current = () => ({ ...open.batch, pending_count: pending() });
  await page.route(/\/api\/imports(\/|\?|$)/, async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const method = request.method();
    calls.push({ method, path: url.pathname, body: request.postData() ? request.postDataJSON() : null });
    if (url.pathname === "/api/imports") return route.fulfill({ json: history.map((item) => (item.id === open.batch.id ? current() : item)) });
    const id = Number(url.pathname.split("/")[3]);
    if (fail.includes(id)) return route.fulfill({ status: 500, json: { code: "internal", message: "Não foi possível abrir a prévia." } });
    if (method === "GET") {
      const limit = Number(url.searchParams.get("limit") ?? 200);
      const offset = Number(url.searchParams.get("offset") ?? 0);
      return route.fulfill({ json: { batch: current(), rows: open.rows.slice(offset, offset + limit), total: open.rows.length, limit, offset } });
    }
    const decided = url.pathname.match(/\/rows\/(\d+)$/);
    if (method === "PATCH" && decided) {
      const body = request.postDataJSON() as { decision: "duplicata" | "distinta"; transaction_id?: number };
      const index = open.rows.findIndex((row) => row.row_number === Number(decided[1]));
      open.rows[index] = { ...open.rows[index], decision: body.decision, transaction_id: body.transaction_id ?? null, effect: body.decision === "duplicata" ? "vincular" : "criar" };
      open.batch = { ...open.batch, revision: open.batch.revision + 1 };
      return route.fulfill({ json: open.rows[index] });
    }
    if (method === "POST" && url.pathname.endsWith("/commit")) {
      const linked = open.rows.filter((row) => row.decision === "duplicata").length;
      open.batch = { ...open.batch, state: "committed", committed_at: "2026-10-28T12:00:00Z", created_count: open.rows.length - linked, linked_count: linked, can_undo: true };
      return route.fulfill({ json: current() });
    }
    return route.fulfill({ status: 404, json: { code: "not_found", message: "Não encontrado." } });
  });
  return calls;
}

const continueBatch = (page: Page, info: TestInfo, name: string) =>
  press(info, page.locator(".import-batches li", { hasText: name }).getByRole("button", { name: "Continuar" }));

test("prévia com 501 linhas: a linha 501 pede decisão, mostra o lançamento parecido e o botão conta o lote inteiro", async ({ page }, info) => {
  await mockMoney(page);
  const rows = Array.from({ length: 500 }, (_, index) => rowOut(index + 1));
  const open = { batch: openBatch(41, 501), rows: [...rows, toCheck(501, [candidate(901, "2026-10-04", "CAFE DA PRACA", -4590)])] };
  await mockImports(page, open, [open.batch]);
  await page.goto("/mes/2026-10/importacao");
  await continueBatch(page, info, "extrato-41.ofx");
  await expect(page.locator("h1")).toHaveText("501 lançamentos lidos e 1 valor para conferir.");
  const check = page.locator(".import-row--check");
  await expect(check).toHaveCount(1);
  await expect(check.getByText(nb("Já existe: 04/10 · CAFE DA PRACA · −R$ 45,90"))).toBeVisible();
  await expect(page.getByText(/^Mostrando/)).toHaveCount(0);
  await press(info, check.getByRole("button", { name: "É o mesmo lançamento" }));
  await expect(page.getByRole("button", { name: "Importar 500 lançamentos" })).toBeVisible();
});

test("prévia com 501 linhas novas: o botão promete as 501", async ({ page }, info) => {
  await mockMoney(page);
  const open = { batch: openBatch(41, 501), rows: Array.from({ length: 501 }, (_, index) => rowOut(index + 1)) };
  await mockImports(page, open, [open.batch]);
  await page.goto("/mes/2026-10/importacao");
  await continueBatch(page, info, "extrato-41.ofx");
  await expect(page.getByRole("button", { name: "Importar 501 lançamentos" })).toBeVisible();
});

test("vários candidatos: escolher qual é o mesmo envia esse lançamento e o commit não cria outro", async ({ page }, info) => {
  await mockMoney(page);
  const open = { batch: openBatch(41, 2), rows: [rowOut(1), toCheck(2, [candidate(901, "2026-10-04", "ACADEMIA", -12990), candidate(902, "2026-10-06", "ACADEMIA", -12990)])] };
  const calls = await mockImports(page, open, [open.batch]);
  await page.goto("/mes/2026-10/importacao");
  await continueBatch(page, info, "extrato-41.ofx");
  const check = page.locator(".import-row--check");
  const group = check.getByRole("group", { name: "Qual lançamento é o mesmo?" });
  await expect(group.getByRole("radio")).toHaveCount(2);
  await noHorizontalScroll(page);
  await page.screenshot({ path: info.outputPath("importacao-candidatos.png"), fullPage: true });
  await press(info, check.getByRole("button", { name: "É o mesmo lançamento" }));
  await expect(check.getByText("Escolha qual lançamento é o mesmo.")).toBeVisible();
  expect(calls.filter((call) => call.method === "PATCH")).toEqual([]);
  await group.getByRole("radio", { name: nb("06/10 · ACADEMIA · −R$ 129,90") }).check();
  await press(info, check.getByRole("button", { name: "É o mesmo lançamento" }));
  await expect(page.getByRole("button", { name: "Importar 1 lançamento" })).toBeVisible();
  expect(calls.filter((call) => call.method === "PATCH").map((call) => call.body)).toEqual([{ expected_revision: 1, decision: "duplicata", transaction_id: 902 }]);
  await press(info, page.getByRole("button", { name: "Importar 1 lançamento" }));
  await expect(page.locator("h1")).toHaveText("1 lançamento importado em outubro.");
  await expect(page.getByText("1 lançamento novo entra para revisar no Fechamento; 1 já estava no TomorrowPath.")).toBeVisible();
});

test("prévia antiga segue na lista com dez importações mais novas, e a prévia aberta sai da lista", async ({ page }, info) => {
  await mockMoney(page);
  const open = { batch: openBatch(40, 1), rows: [rowOut(1)] };
  const newer = Array.from({ length: 10 }, (_, index) => batchOut(60 - index));
  await mockImports(page, open, [...newer, open.batch]);
  await page.goto("/mes/2026-10/importacao");
  const list = page.locator(".import-batches li");
  await expect(list).toHaveCount(11);
  await continueBatch(page, info, "extrato-40.ofx");
  await expect(page.locator("h1")).toHaveText("1 lançamento lido.");
  await expect(list).toHaveCount(10);
  await expect(page.getByRole("button", { name: "Descartar prévia" })).toHaveCount(1);
  await expect(page.getByRole("button", { name: "Continuar" })).toHaveCount(0);
});

plain("erro ao continuar outra prévia depois de importar fica visível", async ({ page }) => {
  await mockMoney(page);
  const open = { batch: openBatch(41, 1), rows: [rowOut(1)] };
  await mockImports(page, open, [openBatch(42, 1), open.batch], [42]);
  await page.goto("/mes/2026-10/importacao");
  await page.locator(".import-batches li", { hasText: "extrato-41.ofx" }).getByRole("button", { name: "Continuar" }).click();
  await page.getByRole("button", { name: "Importar 1 lançamento" }).click();
  await expect(page.locator("h1")).toHaveText("1 lançamento importado em outubro.");
  await page.locator(".import-batches li", { hasText: "extrato-42.ofx" }).getByRole("button", { name: "Continuar" }).click();
  await expect(page.getByRole("alert")).toHaveText("Não foi possível abrir a prévia.");
});

/** Cor resolvida de uma variável no contexto do elemento (o [data-cat] troca as variáveis). */
const resolved = (target: Locator, property: string) => target.evaluate((element, name) => {
  const probe = document.createElement("span");
  probe.style.color = `var(${name})`;
  element.appendChild(probe);
  const color = getComputedStyle(probe).color;
  probe.remove();
  return color;
}, property);

test("fechamento: confirmar pela regra numa linha depois do primário, barra em pastel e legenda com ícone", async ({ page }, info) => {
  await mockMoney(page);
  const items = transactions().map((item) => (item.id === 12 ? { ...item, category_id: null, category_source: null } : item));
  await page.route("**/api/money/transactions?*", (route) => route.fulfill({ json: { items, total: items.length, limit: 500, offset: 0 } }));
  await page.route("**/api/rituals/months/2026-10", (route) => route.fulfill({ json: octoberView() }));
  await page.goto("/mes/2026-10/fechamento");
  const next = page.locator(".closing-next");
  const primary = next.getByRole("button", { name: "Revisar os 3 lançamentos" });
  const rule = next.getByRole("button", { name: "Confirmar 1 lançamento com categoria pela regra" });
  const [first, second] = [(await primary.boundingBox())!, (await rule.boundingBox())!];
  expect(second.y).toBeGreaterThanOrEqual(first.y + first.height);
  // No celular a coluna tem 358 px e o texto quebra; do desktop ao tablet, uma linha.
  if (info.project.name === "desktop") expect(second.height).toBeLessThanOrEqual(first.height + 1);
  await expect(next.getByText("1 já tem categoria pela regra.", { exact: false })).toBeVisible();

  // Segmento em pastel com filete na cor cheia; o excedente hachurado só no trecho que passou.
  const mercado = page.locator('.category-bar__seg[data-cat="mercado"]');
  const style = await mercado.evaluate((element) => { const css = getComputedStyle(element); return { background: css.backgroundColor, top: css.borderTopWidth, color: css.borderTopColor }; });
  expect(style).toEqual({ background: await resolved(mercado, "--cat-pastel"), top: "3px", color: await resolved(mercado, "--cat") });
  const rest = page.locator('.category-bar__seg[data-cat="sem-categoria"]');
  expect(await rest.evaluate((element) => getComputedStyle(element).backgroundColor)).toBe(await resolved(rest, "--surface-2"));
  const over = page.locator('.category-bar__seg[data-cat="restaurantes"]');
  const hatch = await over.evaluate((element) => {
    const after = getComputedStyle(element, "::after");
    return { from: parseFloat(after.left) / element.clientWidth, border: after.borderTopWidth, background: getComputedStyle(element).backgroundImage };
  });
  expect(hatch.from).toBeCloseTo(1 - 21240 / 81240, 1);
  expect(hatch.border).toBe("2px");
  expect(hatch.background).toBe("none");

  // Ícone da categoria ao lado do nome; "Sem categoria" com o ícone de dinheiro.
  const key = page.getByRole("list", { name: "Saídas de outubro por categoria" });
  await expect(key.locator('li[data-cat="mercado"] use')).toHaveAttribute("href", "#categoria-mercado");
  await expect(key.locator('li[data-cat="sem-categoria"] use')).toHaveAttribute("href", "#i-dinheiro");
  await expect(page.locator('.month-support [data-cat="restaurantes"] use')).toHaveAttribute("href", "#categoria-restaurantes");

  // Passos: feito com i-concluido, o que falta com i-circulo.
  const steps = next.getByRole("list", { name: "Etapas" }).locator("use");
  expect(await steps.evaluateAll((uses) => uses.map((use) => use.getAttribute("href")))).toEqual(["#i-concluido", "#i-atencao", "#i-circulo"]);
  if (info.project.name === "celular") {
    const widths = await page.getByRole("navigation", { name: "Visões do mês" }).getByRole("link").evaluateAll((links) => links.map((link) => link.getBoundingClientRect().width));
    expect(Math.max(...widths) - Math.min(...widths)).toBeLessThanOrEqual(1);
  }
  await noHorizontalScroll(page);
  await page.screenshot({ path: info.outputPath("fechamento-regra.png"), fullPage: true });
});
