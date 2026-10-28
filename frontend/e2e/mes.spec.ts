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
import { accounts, categories } from "./dinheiro-data";
import { expect, test } from "./fixtures";

type MonthView = components["schemas"]["MonthView"];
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
  await form.getByLabel("Arquivo OFX").setInputFiles({ name: `extrato-${tag}.ofx`, mimeType: "application/x-ofx", buffer: ofxFor(month) });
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
  await manual.getByLabel("Data").fill(`${month}-15`);
  await manual.getByLabel("Descrição").fill(`FEIRA ${tag}`);
  await manual.getByLabel("Valor em reais").fill("32,50");
  await press(info, manual.getByRole("button", { name: "Lançar" }));
  await expect(manual.getByRole("status")).toHaveText("Lançamento criado. Ele aparece para revisar no Fechamento.");

  // B3 pela tela de Dinheiro, que a Importação do Mês indica para investimentos.
  await press(info, page.getByRole("link", { name: "Importar investimentos" }));
  await expect(page).toHaveURL(/\/dinheiro\/importar$/);
  await expect(page.locator("#import-file")).toBeVisible();
  const b3Account = page.locator("#import-account");
  if (await b3Account.count()) await b3Account.selectOption({ label: `B3 sintética ${tag}` });
  await page.locator("#import-month").fill(month);
  await page.locator("#import-file").setInputFiles(path.join(root, "tests/fixtures/investimentos/b3/consolidado-mensal/b3-relatorio-consolidado-mensal.sintetico.xlsx"));
  await press(info, page.getByRole("button", { name: "Ver a prévia" }));
  await page.getByLabel(`O relatório é de ${name} de 2026`).check();
  await press(info, page.getByRole("button", { name: `Importar o relatório de ${name}` }));
  await expect(h1).toHaveText(`Relatório de ${name} importado.`);

  // Fechamento: só os lançamentos sem regra passam pela fila.
  await page.goto(`/mes/${month}/fechamento`);
  await expect(h1).toHaveText(nb(`Sobram R$ 3.781,56 em ${name}.`));
  await expect(page.locator(".headline__sub")).toHaveText(nb("Entradas R$ 5.150,00 · Saídas R$ 1.368,44 · Importado, 7 para revisar"));
  const next = page.locator(".closing-next");
  await expect(next.getByRole("heading", { level: 2 })).toHaveText(`Faltam 7 lançamentos para revisar, depois fechar ${name}`);
  const steps = next.getByRole("list", { name: "Etapas" });
  await expect(steps.getByRole("listitem")).toHaveText(["Importado, concluído", "Revisado: faltam 7 para revisar, passo atual", "Fechado, próximo passo"]);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await press(info, next.getByRole("button", { name: "Confirmar o 1 com categoria por regra" }));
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
  await expect(steps.getByRole("listitem")).toHaveText(["Importado, concluído", "Revisado: nada para revisar, concluído", "Fechado, passo atual"]);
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
  await form.getByLabel("Arquivo OFX").setInputFiles({ name: `extrato2-${tag}.ofx`, mimeType: "application/x-ofx", buffer: ofxFor(month, "conta-xml-utf8.ofx") });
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
  await expect(page.locator(".headline__sub")).toHaveText(nb("Entradas R$ 5.150,00 · Saídas R$ 1.368,44 · Importado, nada para revisar"));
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
  await expect(page.locator(".headline__sub")).toHaveText(nb("Entradas R$ 12.400,00 · Saídas R$ 9.870,35 · Importado, 4 para revisar"));
  await expect(page.locator(".closing-next h2")).toHaveText("Faltam 4 lançamentos para revisar, depois fechar outubro");
  await expect(page.getByText(nb("Passou R$ 212,40 do limite."))).toBeVisible();
  await expect(page.getByRole("list", { name: "Alertas do mês" })).toHaveCount(0);
  await noHorizontalScroll(page);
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
