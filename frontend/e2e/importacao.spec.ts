// Mês › Importação de planilhas (I-2). Roda no banco descartável do e2e com as fixtures sintéticas da
// I-1 e CSVs gerados aqui, com cabeçalho e textos marcados por execução para não reconhecer o perfil de
// outro teste. Prévia aberta segura o fechamento de qualquer mês (1.9a): os fluxos que criam prévia usam
// a mesma trava de mes.spec.ts e terminam com a prévia confirmada ou descartada.
import { closeSync, openSync, readFileSync, rmSync } from "node:fs";
import path from "node:path";
import AxeBuilder from "@axe-core/playwright";
// Falha HTTP vira console.error no navegador; os casos de 409 e 422 esperados ficam fora do guard.
import { test as plain, type Locator, type Page, type TestInfo } from "@playwright/test";
import { expect, test } from "./fixtures";

const headers = { "X-TomorrowPath": "1" };
const root = path.resolve(import.meta.dirname, "../..");
const tabular = (name: string) => readFileSync(path.join(root, "tests/fixtures/tabular", name, "extrato.xlsx"));
const XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
// O money() da tela põe espaço sem quebra depois de R$ (voz §4).
const nb = (text: string) => text.replaceAll("R$ ", "R$ ");
// Termina em letra para a data do nome do arquivo não grudar no marcador.
const tagOf = (info: TestInfo) => `${info.project.name}${Date.now().toString(36)}x`;

async function exclusive(body: () => Promise<void>) {
  const lock = path.join(process.env.TOMORROW_PATH_E2E_DATA_DIR!, "mes-e2e.lock");
  for (;;) {
    try { closeSync(openSync(lock, "wx")); break; } catch { await new Promise((resolve) => setTimeout(resolve, 250)); }
  }
  try { await body(); } finally { rmSync(lock, { force: true }); }
}

async function created(page: Page, url: string, data: unknown): Promise<{ id: number; revision: number }> {
  const response = await page.request.post(url, { headers, data });
  expect(response.status(), await response.text()).toBe(201);
  return response.json();
}

async function openPreview(page: Page, button: Locator, filename: string): Promise<number> {
  const accepted = page.waitForResponse(response => {
    const url = new URL(response.url());
    return url.pathname === "/api/imports/preview" && url.searchParams.get("filename") === filename
      && response.request().method() === "POST";
  });
  await button.click();
  const response = await accepted;
  expect(response.status(), await response.text()).toBe(202);
  const { batch_id: id } = await response.json();
  expect(Number.isSafeInteger(id)).toBe(true);
  return id;
}

async function discardPreview(page: Page, id: number) {
  // O histórico também oferece descartar: esta ação pertence à prévia aberta.
  const preview = page.locator('section[aria-labelledby="import-next"]');
  const discarded = page.waitForResponse(response => new URL(response.url()).pathname === `/api/imports/${id}/preview`
    && response.request().method() === "DELETE");
  await preview.getByRole("button", { name: "Descartar prévia", exact: true }).click();
  expect((await discarded).status()).toBe(204);
  await expect(preview).toHaveCount(0);
}

async function noHorizontalScroll(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
}

async function targets(page: Page, info: TestInfo) {
  if (info.project.name !== "celular") return;
  // Uma leitura só: a lista de controles não muda entre uma medida e outra.
  const sizes = await page.locator("main button:visible, main a:visible, main summary:visible, main select:visible, main input:visible").evaluateAll((nodes) =>
    nodes.map((node) => { const box = node.getBoundingClientRect(); return { width: box.width, height: box.height, html: node.outerHTML.slice(0, 80) }; }));
  for (const item of sizes) {
    expect(item.width, item.html).toBeGreaterThanOrEqual(44);
    expect(item.height, item.html).toBeGreaterThanOrEqual(44);
  }
}

/** Tudo o que o navegador guarda: localStorage, sessionStorage, IndexedDB e o cache do service worker. */
async function stored(page: Page): Promise<string> {
  return page.evaluate(async () => {
    const out: string[] = [];
    for (const storage of [localStorage, sessionStorage]) {
      for (let index = 0; index < storage.length; index++) { const key = storage.key(index)!; out.push(key, storage.getItem(key) ?? ""); }
    }
    for (const info of await indexedDB.databases()) {
      const db = await new Promise<IDBDatabase>((resolve, reject) => { const open = indexedDB.open(info.name!); open.onsuccess = () => resolve(open.result); open.onerror = () => reject(open.error); });
      for (const store of Array.from(db.objectStoreNames)) {
        out.push(JSON.stringify(await new Promise<unknown[]>((resolve) => { const all = db.transaction(store).objectStore(store).getAll(); all.onsuccess = () => resolve(all.result); })));
      }
      db.close();
    }
    for (const name of await caches.keys()) {
      const cache = await caches.open(name);
      for (const request of await cache.keys()) { const response = await cache.match(request); out.push(request.url, response ? await response.text() : ""); }
    }
    return out.join("\n");
  });
}

/** Mês próprio por projeto, longe dos meses que os outros testes fecham. */
const monthOf = (info: TestInfo) => (info.project.name === "celular" ? { month: "2024-04", name: "abril", mm: "04" } : { month: "2024-05", name: "maio", mm: "05" });

test("CSV sem perfil: mapear, salvar, prévia, confirmar, desfazer e reconhecer pelo perfil", async ({ page }, info) => {
  test.setTimeout(150_000);
  await exclusive(async () => {
    const { month, name, mm } = monthOf(info);
    const tag = tagOf(info);
    const h1 = page.locator("h1");
    const file = `extrato-${tag}-${month}.csv`;
    const csv = Buffer.from([
      `Data;Histórico ${tag};Valor`,
      `05/${mm}/2024;Mercado sintético ${tag};-120,50`,
      `06/${mm}/2024;SALDO DO DIA;0,00`,
      `07/${mm}/2024;Salário sintético ${tag};3.000,00`,
      `08/${mm}/2024;Farmácia sintética ${tag};-38,00`,
    ].join("\r\n"), "utf8");

    await created(page, "/api/money/accounts", { name: `Outra conta ${tag}`, kind: "corrente", opening_date: "2024-01-01" });
    await page.goto(`/mes/${month}/importacao`);
    await expect(h1).toHaveText(`Extratos e faturas de ${name} entram por aqui.`);
    // Nova conta pela própria importação (item 10).
    const form = page.locator("form.bank-import");
    const opener = form.getByRole("button", { name: "Nova conta" });
    await opener.click();
    const dialog = page.getByRole("dialog", { name: "Nova conta" });
    await dialog.getByLabel("Nome").fill(`Conta planilha ${tag}`);
    await dialog.getByLabel("Saldo inicial").fill("0");
    await dialog.getByLabel("Data de abertura").fill("01/01/2024");
    await dialog.getByRole("button", { name: "Salvar conta" }).click();
    await expect(dialog).toBeHidden();
    await expect(form.getByLabel("Conta", { exact: true })).toBeFocused();
    await expect(form.getByLabel("Conta", { exact: true }).locator("option:checked")).toHaveText(`Conta planilha ${tag}`);

    await form.getByLabel("Arquivo do banco").setInputFiles({ name: file, mimeType: "text/csv", buffer: csv });
    await form.getByRole("button", { name: "Ver a prévia" }).click();
    await expect(h1).toHaveText("Escolha as colunas desta planilha.");
    await expect(h1).toBeFocused();
    const mapping = page.getByRole("region", { name: "Como ler esta planilha" });
    await expect(mapping.getByRole("region", { name: /Amostra do arquivo: 4 linhas/ })).toContainText(`Mercado sintético ${tag}`);
    await mapping.getByLabel("Data", { exact: true }).selectOption("Data");
    await mapping.getByLabel("Descrição", { exact: true }).selectOption(`Histórico ${tag}`);
    await mapping.getByLabel("Coluna do valor").selectOption("Valor");
    await expect(mapping.getByText(nb(`Esta linha vira saída de R$ 120,50: Mercado sintético ${tag}, 05/${mm}/2024.`))).toBeVisible();
    const result = mapping.getByRole("complementary", { name: "Como as primeiras linhas vão entrar" });
    await expect(result.getByRole("listitem")).toHaveCount(4);
    await mapping.getByLabel("Ignorar linhas com estes textos").fill("SALDO DO DIA");
    await expect(result.getByRole("listitem")).toHaveCount(3);
    await expect(result).toContainText(nb("+R$ 3.000,00"));
    await expect(mapping.getByLabel("Nome do perfil")).toHaveValue(`extrato-${tag}`);
    await mapping.getByLabel("Nome do perfil").fill(`Banco sintético ${tag}`);
    await noHorizontalScroll(page);
    await page.screenshot({ path: info.outputPath("mapeamento.png"), fullPage: true });
    const batchId = await openPreview(page, mapping.getByRole("button", { name: "Salvar perfil e ver a prévia" }), file);

    await expect(h1).toHaveText("3 lançamentos lidos.");
    await expect(page.locator(".headline__sub")).toHaveText(nb(`Conta planilha ${tag} · ${file} · total lido R$ 2.841,50`));
    await expect(page.getByRole("radio", { name: /Extrato do mês/ })).toBeChecked();
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    await noHorizontalScroll(page);
    const committed = page.waitForResponse(response => new URL(response.url()).pathname === `/api/imports/${batchId}/commit`
      && response.request().method() === "POST");
    await page.getByRole("button", { name: "Importar 3 lançamentos" }).click();
    const commitResponse = await committed;
    expect(commitResponse.status(), await commitResponse.text()).toBe(200);
    expect(await commitResponse.json()).toMatchObject({ id: batchId, state: "committed", created_count: 3 });
    await expect(h1).toHaveText(`3 lançamentos importados em ${name}.`);

    const batch = page.locator(".import-batches li").filter({ hasText: file });
    await batch.getByRole("button", { name: "Desfazer importação" }).click();
    await page.getByRole("dialog", { name: "Desfazer importação" }).getByRole("button", { name: "Desfazer importação" }).click();
    await expect(page.locator(".import-batches").getByRole("status")).toHaveText("Importação desfeita.");

    // O mesmo arquivo de novo: o perfil salvo reconhece as colunas.
    await page.getByRole("button", { name: "Importar outro arquivo" }).click();
    await page.locator("form.bank-import").getByLabel("Conta", { exact: true }).selectOption({ label: `Conta planilha ${tag}` });
    await page.locator("form.bank-import").getByLabel("Arquivo do banco").setInputFiles({ name: file, mimeType: "text/csv", buffer: csv });
    await page.locator("form.bank-import").getByRole("button", { name: "Ver a prévia" }).click();
    await expect(h1).toHaveText(`Planilha reconhecida como “Banco sintético ${tag}”.`);
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    await page.screenshot({ path: info.outputPath("reconhecida.png"), fullPage: true });
    const reopenedId = await openPreview(page, page.getByRole("button", { name: "Ver a prévia" }), file);
    expect(reopenedId).not.toBe(batchId);
    await expect(h1).toHaveText("3 lançamentos lidos.");

    // Nada do arquivo fica guardado no navegador.
    const saved = await stored(page);
    for (const text of [`Mercado sintético ${tag}`, `Histórico ${tag}`, "120,50", "3.000,00"]) expect(saved).not.toContain(text);
    await discardPreview(page, reopenedId);
    await expect(page.getByRole("status").filter({ hasText: "Prévia descartada." })).toHaveText("Prévia descartada. Nenhum lançamento foi importado.");
    expect((await page.request.get(`/api/imports/${reopenedId}`)).status()).toBe(404);
    await expect(h1).toHaveText(`Extratos e faturas de ${name} entram por aqui.`);
  });
});

async function uploadSheet(page: Page, tag: string, file: string, buffer: Buffer) {
  const account = await created(page, "/api/money/accounts", { name: `Planilha XLSX ${tag}`, kind: "corrente", opening_date: "2026-01-01" });
  await page.goto("/mes/2026-10/importacao");
  const form = page.locator("form.bank-import");
  await form.getByLabel("Conta", { exact: true }).selectOption(String(account.id));
  await form.getByLabel("Arquivo do banco").setInputFiles({ name: file, mimeType: XLSX, buffer });
  await form.getByRole("button", { name: "Ver a prévia" }).click();
  // Outra execução pode já ter salvo um perfil para estas colunas: cria-se outro, para mapear de novo.
  await expect(page.locator("h1")).toHaveText(/Escolha as colunas desta planilha\.|Planilha reconhecida como/);
  if (await page.getByRole("button", { name: "Criar outro perfil" }).isVisible()) await page.getByRole("button", { name: "Criar outro perfil" }).click();
  await expect(page.locator("h1")).toHaveText("Escolha as colunas desta planilha.");
  return page.getByRole("region", { name: "Como ler esta planilha" });
}

test("XLSX com débito e crédito vira saída e entrada", async ({ page }, info) => {
  test.setTimeout(90_000);
  await exclusive(async () => {
    const tag = tagOf(info);
    const file = `debito-credito-${tag}.xlsx`;
    const mapping = await uploadSheet(page, tag, file, tabular("debit_credit"));
    await expect(mapping.getByRole("radio", { name: "Débito e crédito em colunas separadas" })).toBeChecked();
    await expect(mapping.getByLabel("Débito (saídas)")).toHaveValue("Débito");
    await expect(mapping.getByLabel("Crédito (entradas)")).toHaveValue("Crédito");
    const result = mapping.getByRole("complementary");
    await expect(result).toContainText(nb("−R$ 109,15"));
    await expect(result).toContainText(nb("+R$ 45,99"));
    await mapping.getByLabel("Nome do perfil").fill(`Débito e crédito ${tag}`);
    const id = await openPreview(page, mapping.getByRole("button", { name: "Salvar perfil e ver a prévia" }), file);
    await expect(page.locator("h1")).toHaveText("2 lançamentos lidos.");
    const read = page.locator(".import-read");
    await expect(read).toContainText(nb("−R$ 109,15"));
    await expect(read).toContainText(nb("+R$ 45,99"));
    await discardPreview(page, id);
    await expect(page.locator("h1")).toHaveText("Extratos e faturas de outubro entram por aqui.");
  });
});

test("fatura com sinal invertido mostra as compras como saídas", async ({ page }, info) => {
  test.setTimeout(90_000);
  await exclusive(async () => {
    const tag = tagOf(info);
    const file = `fatura-${tag}.xlsx`;
    const mapping = await uploadSheet(page, tag, file, tabular("card"));
    await expect(mapping.getByText(nb("Esta linha vira entrada de R$ 109,15: Compra parcelada sintética, 20/10/2026."))).toBeVisible();
    await mapping.getByRole("radio", { name: "Positivo é saída, comum em fatura de cartão" }).check();
    await expect(mapping.getByText(nb("Esta linha vira saída de R$ 109,15: Compra parcelada sintética, 20/10/2026."))).toBeVisible();
    await mapping.getByLabel("Nome do perfil").fill(`Fatura invertida ${tag}`);
    const id = await openPreview(page, mapping.getByRole("button", { name: "Salvar perfil e ver a prévia" }), file);
    await expect(page.locator("h1")).toHaveText("2 lançamentos lidos.");
    const read = page.locator(".import-read");
    await expect(read.getByRole("listitem").filter({ hasText: "Compra parcelada sintética" })).toContainText(nb("−R$ 109,15"));
    await expect(read.getByRole("listitem").filter({ hasText: "Estorno sintético" })).toContainText(nb("+R$ 45,99"));
    await discardPreview(page, id);
  });
});

test("histórico: categorias da planilha, data de corte e abertura da conta", async ({ page }, info) => {
  test.setTimeout(150_000);
  await exclusive(async () => {
    const tag = tagOf(info);
    // Ano só deste cenário no celular: 2022 tem março fechado pelo inter-pdf-real, e a trava só serializa a execução.
    const year = info.project.name === "celular" ? "2018" : "2023";
    const h1 = page.locator("h1");
    const account = await created(page, "/api/money/accounts", { name: `Histórico ${tag}`, kind: "corrente", opening_date: `${year}-03-01` });
    const market = await created(page, "/api/money/categories", { name: `Mercado ${tag}`, type: "despesa" });
    await created(page, "/api/money/transactions", { account_id: account.id, posted_on: `${year}-03-10`, kind: "despesa", description: `Já lançado ${tag}`, amount_cents: -1000 });
    const accountNow = async () => ((await (await page.request.get("/api/money/accounts")).json()) as { id: number; balance_cents: number; opening_date: string }[]).find((item) => item.id === account.id)!;
    const before = (await accountNow()).balance_cents;
    const csv = Buffer.from([
      `Data;Descrição;Valor;Categoria ${tag}`,
      `05/02/${year};Feira antiga ${tag};-50,00;Mercado ${tag}`,
      `06/02/${year};Salário antigo ${tag};2.000,00;Salário ${tag}`,
      `12/03/${year};Depois do corte ${tag};-10,00;mercado ${tag}`,
    ].join("\r\n"), "utf8");

    await page.goto(`/mes/${year}-02/importacao`);
    const form = page.locator("form.bank-import");
    await form.getByLabel("Conta", { exact: true }).selectOption(String(account.id));
    await form.getByLabel("Arquivo do banco").setInputFiles({ name: `planilha-antiga-${tag}.csv`, mimeType: "text/csv", buffer: csv });
    await form.getByRole("button", { name: "Ver a prévia" }).click();
    const mapping = page.getByRole("region", { name: "Como ler esta planilha" });
    await expect(mapping.getByLabel("Data", { exact: true })).toHaveValue("Data");
    await mapping.getByLabel("Categoria", { exact: true }).selectOption(`Categoria ${tag}`);
    await mapping.getByRole("button", { name: "Salvar perfil e ver a prévia" }).click();
    await expect(h1).toHaveText("3 lançamentos lidos.");

    // Extrato do mês também avisa a abertura e o que a conta já tem.
    await expect(page.getByRole("radio", { name: /Extrato do mês/ })).toBeChecked();
    const dates = page.getByRole("region", { name: "Datas da planilha" });
    await expect(dates).toContainText(`2 linhas são de antes da abertura de Histórico ${tag}, em 01/03/${year}. Elas ficam no histórico, sem mudar o saldo da conta.`);
    await expect(dates.getByRole("row", { name: `mar/${year} 1 Já tem lançamentos` })).toBeVisible();
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);

    await page.getByRole("radio", { name: /Histórico \(planilha antiga\)/ }).check();
    const history = page.getByRole("region", { name: "Histórico da planilha" });
    await expect(history).toContainText("Comece pelos últimos 12 meses.");
    const market_ = history.getByLabel(`Categoria para “Mercado ${tag}”`);
    await expect(market_.locator("option:checked")).toHaveText("Usar o nome da planilha");
    await expect(market_.locator(`option[value="${market.id}"]`)).toHaveText(`Mercado ${tag}`);
    await history.getByLabel(`Categoria para “Salário ${tag}”`).selectOption("nova");
    await history.getByLabel("Tipo", { exact: true }).selectOption("receita");
    await expect(history.getByRole("row", { name: `Mercado ${tag} 2` })).toBeVisible();
    // Nome de uma categoria que já existe fica no campo, sem criar nada.
    await history.getByLabel("Nome da categoria nova").fill(`mercado ${tag}`);
    await history.getByRole("button", { name: "Salvar correspondência e refazer a prévia" }).click();
    await expect(history.getByText(`Já existe “Mercado ${tag}”. Escolha ela na lista.`)).toBeVisible();
    await expect(history.getByLabel("Nome da categoria nova")).toBeFocused();
    await history.getByLabel("Nome da categoria nova").fill(`Salário ${tag}`);
    await history.getByRole("button", { name: "Salvar correspondência e refazer a prévia" }).click();
    const status = page.getByRole("status").filter({ hasText: "Prévia refeita" });
    await expect(status).toHaveText("Prévia refeita com a correspondência das categorias.");
    await expect(status).toBeFocused();
    await expect(h1).toHaveText("3 lançamentos lidos.");
    await expect(history.getByLabel(`Categoria para “Salário ${tag}”`).locator("option:checked")).toHaveText(`Salário ${tag}`);

    await expect(history).toContainText(`Sugestão: importar até 28/02/${year}, o dia antes de mar/${year}, que a conta já tem.`);
    await expect(history.getByLabel("Importar até")).toHaveValue(`28/02/${year}`);
    await history.getByRole("button", { name: "Aplicar a data de corte" }).click();
    await expect(h1).toHaveText("2 lançamentos lidos.");
    await expect(status).toHaveText(`Prévia refeita com a data de corte em 28/02/${year}.`);
    await expect(status).toBeFocused();
    await expect(history).toContainText(`Data de corte: 28/02/${year}. 1 linha depois dela fica de fora.`);

    // A abertura só muda depois de importar, quando os lançamentos já estão na conta.
    await expect(history).toContainText(`2 linhas são de antes da abertura de Histórico ${tag}, em 01/03/${year}.`);
    await expect(history).toContainText(`Se quiser incluir esses lançamentos no cálculo do saldo, depois de importar você pode mover a abertura para 05/02/${year}.`);
    await expect(history.getByRole("button", { name: /Mover a abertura/ })).toHaveCount(0);
    // Mover é opção, não problema: a nota é neutra, sem a caixa de atenção.
    await expect(history.locator("p", { hasText: "linhas são de antes da abertura" })).not.toHaveClass(/notice/);

    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    await noHorizontalScroll(page);
    await page.screenshot({ path: info.outputPath("historico.png"), fullPage: true });
    await page.getByRole("button", { name: "Importar 2 lançamentos" }).click();
    await expect(h1).toHaveText(/2 lançamentos importados em/);
    await expect(page.getByText("Histórico: 2 lançamentos entraram revisados e 0 ficaram para revisar.")).toBeVisible();
    await expect(page.getByText("Backup feito antes da carga.")).toBeVisible();
    // O histórico anterior à abertura entra sem mudar o saldo da conta.
    expect((await accountNow()).balance_cents).toBe(before);

    await expect(page.locator("p", { hasText: "lançamentos são de antes da abertura" })).not.toHaveClass(/notice/);
    await page.getByRole("button", { name: `Mover a abertura para 05/02/${year}` }).click();
    const move = page.getByRole("dialog", { name: `Mover a abertura para 05/02/${year}` });
    await expect(move.getByLabel(`Saldo em 05/02/${year}`)).toHaveValue("−1.950,00");
    await expect(move).toContainText(nb("Os 2 lançamentos de 05/02/" + year + " a 28/02/" + year + " somam +R$ 1.950,00 e saem do saldo de abertura."));
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    await page.screenshot({ path: info.outputPath("mover-abertura.png"), fullPage: true });
    await move.getByRole("button", { name: "Mover a abertura", exact: true }).click();
    await expect(move).toBeHidden();
    const moved = page.getByRole("status").filter({ hasText: "Abertura movida" });
    await expect(moved).toHaveText(nb(`Abertura movida para 05/02/${year}, com saldo de −R$ 1.950,00 nesse dia.`));
    await expect(moved).toBeFocused();
    const after = await accountNow();
    expect(after.opening_date).toBe(`${year}-02-05`);
    expect(after.balance_cents).toBe(before);
    await expect(page.getByRole("button", { name: /Mover a abertura/ })).toHaveCount(0);
  });
});

plain("histórico: repetir a correspondência depois de uma falha não cria a categoria de novo", async ({ page }, info) => {
  test.setTimeout(120_000);
  await exclusive(async () => {
    const tag = tagOf(info);
    const year = info.project.name === "celular" ? "2020" : "2021";
    const file = `repetir-${tag}.csv`;
    const account = await created(page, "/api/money/accounts", { name: `Repetir ${tag}`, kind: "corrente", opening_date: `${year}-01-01` });
    const csv = Buffer.from([
      `Data;Descrição;Valor;Grupo ${tag}`,
      `05/02/${year};Padaria antiga ${tag};-12,00;Padaria ${tag}`,
      `06/02/${year};Café antigo ${tag};-8,00;Padaria e café ${tag}`,
    ].join("\r\n"), "utf8");
    await page.goto(`/mes/${year}-02/importacao`);
    const form = page.locator("form.bank-import");
    await form.getByLabel("Conta", { exact: true }).selectOption(String(account.id));
    await form.getByLabel("Arquivo do banco").setInputFiles({ name: file, mimeType: "text/csv", buffer: csv });
    await form.getByRole("button", { name: "Ver a prévia" }).click();
    const mapping = page.getByRole("region", { name: "Como ler esta planilha" });
    await mapping.getByLabel("Categoria", { exact: true }).selectOption(`Grupo ${tag}`);
    await mapping.getByRole("button", { name: "Salvar perfil e ver a prévia" }).click();
    await expect(page.locator("h1")).toHaveText("2 lançamentos lidos.");
    await page.getByRole("radio", { name: /Histórico \(planilha antiga\)/ }).check();
    const history = page.getByRole("region", { name: "Histórico da planilha" });
    // As duas linhas criam a mesma categoria, escrita de jeitos diferentes.
    for (const text of [`Padaria ${tag}`, `Padaria e café ${tag}`]) await history.getByLabel(`Categoria para “${text}”`).selectOption("nova");
    await history.getByLabel("Nome da categoria nova").nth(1).fill(`  PADARIA ${tag} `);
    let failed = false;
    await page.route("**/api/imports/profiles/*", async (route) => {
      if (route.request().method() === "PATCH" && !failed) { failed = true; await route.fulfill({ status: 409, json: { code: "revision_conflict", message: "O perfil mudou desde a última leitura." } }); }
      else await route.continue();
    });
    await history.getByRole("button", { name: "Salvar correspondência e refazer a prévia" }).click();
    await expect(page.getByRole("alert").filter({ hasText: "O perfil mudou desde a última leitura." }).first()).toBeVisible();
    const id = await openPreview(page, history.getByRole("button", { name: "Salvar correspondência e refazer a prévia" }), file);
    await expect(page.getByRole("status").filter({ hasText: "Prévia refeita" })).toHaveText("Prévia refeita com a correspondência das categorias.");
    const categories = (await (await page.request.get("/api/money/categories")).json()) as { name: string }[];
    expect(categories.filter((item) => item.name.toLowerCase().includes(`padaria ${tag}`.toLowerCase()))).toHaveLength(1);
    await discardPreview(page, id);
  });
});

for (const theme of ["light", "dark"] as const) {
  test(`mapeamento: acessibilidade, rolagem e alvos no tema ${theme}`, async ({ page }, info) => {
    const tag = tagOf(info);
    await page.route("**/api/settings", async (route) => {
      if (route.request().method() !== "GET") return route.continue();
      const response = await route.fetch();
      await route.fulfill({ response, json: { ...(await response.json()), theme } });
    });
    if (info.project.name === "desktop") await page.setViewportSize({ width: 1280, height: 900 });
    // Linhas largas: a amostra rola dentro do quadro, a página não.
    const wide = Array.from({ length: 12 }, (_, index) => `Coluna larga ${index + 1} ${tag}`);
    const csv = Buffer.from([["Data", "Descrição", "Valor", ...wide].join(";"), ...Array.from({ length: 30 }, (_, index) =>
      [`${String(index + 1).padStart(2, "0")}/01/2024`, `Linha sintética ${index + 1} com texto comprido`, "-1,00", ...wide].join(";"))].join("\r\n"), "utf8");
    // Conta própria do caso: o formulário só aparece com conta, e o caso roda sozinho.
    const account = await created(page, "/api/money/accounts", { name: `Mapeamento ${tag}`, kind: "corrente", opening_date: "2024-01-01" });
    await page.goto("/mes/2024-01/importacao");
    const form = page.locator("form.bank-import");
    await form.getByLabel("Conta", { exact: true }).selectOption(String(account.id));
    await form.getByLabel("Arquivo do banco").setInputFiles({ name: `largo-${tag}.csv`, mimeType: "text/csv", buffer: csv });
    await form.getByRole("button", { name: "Ver a prévia" }).click();
    await expect(page.locator("h1")).toHaveText("Escolha as colunas desta planilha.");
    await expect(page.locator("main [aria-busy='true']")).toHaveCount(0);
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    await noHorizontalScroll(page);
    await targets(page, info);
    await page.screenshot({ path: info.outputPath(`mapeamento-${info.project.name === "celular" ? 390 : 1280}-${theme}.png`), fullPage: true });
  });
}

plain("linha do cabeçalho: fora do arquivo diz o motivo; outra linha lê de novo as colunas", async ({ page }, info) => {
  const tag = tagOf(info);
  const csv = Buffer.from(["Data;Descrição;Valor", ...Array.from({ length: 5 }, (_, index) => `0${index + 1}/01/2024;Linha sintética ${tag};-1,00`)].join("\r\n"), "utf8");
  await page.goto("/mes/2024-01/importacao");
  const form = page.locator("form.bank-import");
  await form.getByLabel("Arquivo do banco").setInputFiles({ name: `cabecalho-${tag}.csv`, mimeType: "text/csv", buffer: csv });
  await form.getByRole("button", { name: "Ver a prévia" }).click();
  const mapping = page.getByRole("region", { name: "Como ler esta planilha" });
  const sample = mapping.getByRole("region", { name: /Amostra do arquivo/ });
  await expect(mapping.getByText("Cabeçalho lido na linha 1: Data, Descrição, Valor.")).toBeVisible();
  await expect(sample.getByRole("rowheader").first()).toHaveText("2");
  await expect(sample.getByRole("columnheader").first()).toHaveText("Linha");
  await mapping.getByLabel("Linha do cabeçalho").fill("201");
  await mapping.getByRole("button", { name: "Ler esta linha como cabeçalho" }).click();
  await expect(mapping.getByText("Essa linha não existe neste arquivo. Use uma linha com os nomes das colunas.")).toBeVisible();
  await mapping.getByLabel("Linha do cabeçalho").fill("2");
  await mapping.getByRole("button", { name: "Ler esta linha como cabeçalho" }).click();
  await expect(mapping.getByLabel("Data", { exact: true }).locator("option").nth(1)).toHaveText("01/01/2024");
  await expect(mapping.getByLabel("Linha do cabeçalho")).toHaveValue("2");
  await expect(mapping.getByText(`Cabeçalho lido na linha 2: 01/01/2024, Linha sintética ${tag}, -1,00.`)).toBeVisible();
  await expect(sample.getByRole("rowheader").first()).toHaveText("3");
});

test("editar o perfil reconhecido lê como a amostra da tela, na linha do cabeçalho do perfil", async ({ page }, info) => {
  test.setTimeout(90_000);
  await exclusive(async () => {
    const tag = tagOf(info);
    const file = `perfil-${tag}.csv`;
    const h1 = page.locator("h1");
    // A primeira linha engana a detecção: o cabeçalho de verdade está na linha 3.
    const csv = Buffer.from([
      `Conta ${tag};Agência;Período`,
      "01/10/2026;0001;out/2026",
      `Data;Descricao ${tag};Valor`,
      `05/10/2026;Farmácia sintética ${tag};-38,00`,
      `06/10/2026;Padaria sintética ${tag};-12,00`,
    ].join("\r\n"), "utf8");
    const inspected = await (await page.request.post(`/api/imports/inspect?filename=${file}&header_row=2`, { headers: { ...headers, "Content-Type": "application/octet-stream" }, data: csv })).json();
    // Perfil salvo de um arquivo antigo em CP1252.
    const saved = { version: 1, file: { kind: "csv", encoding: "cp1252", delimiter: ";", sheet: null, header_row: 2 },
      columns: { date: "Data", description: [`Descricao ${tag}`], amount: "Valor", debit: null, credit: null, installment: null, category: null, original_amount: null, original_currency: null },
      date_format: "dd/mm/aaaa", decimal: ",", sign: "natural", ignore_rows_containing: [] };
    await created(page, "/api/imports/profiles", { name: `Perfil antigo ${tag}`, header_fingerprint: inspected.inspection.header_fingerprint, mapping: saved, origin: "manual" });
    const account = await created(page, "/api/money/accounts", { name: `Editar perfil ${tag}`, kind: "corrente", opening_date: "2026-01-01" });
    await page.goto("/mes/2026-10/importacao");
    const form = page.locator("form.bank-import");
    await form.getByLabel("Conta", { exact: true }).selectOption(String(account.id));
    await form.getByLabel("Arquivo do banco").setInputFiles({ name: file, mimeType: "text/csv", buffer: csv });
    await form.getByRole("button", { name: "Ver a prévia" }).click();
    await expect(h1).toHaveText(`Planilha reconhecida como “Perfil antigo ${tag}”.`);
    await page.getByRole("button", { name: "Editar o perfil" }).click();
    await expect(h1).toHaveText(`Editar o perfil “Perfil antigo ${tag}”.`);
    const mapping = page.getByRole("region", { name: `Editar o perfil “Perfil antigo ${tag}”` });
    await expect(mapping.getByText(`Cabeçalho lido na linha 3: Data, Descricao ${tag}, Valor.`)).toBeVisible();
    await expect(mapping.getByLabel("Data", { exact: true })).toHaveValue("Data");
    await expect(mapping.getByRole("complementary")).toContainText(`Farmácia sintética ${tag}`);
    const id = await openPreview(page, mapping.getByRole("button", { name: "Salvar perfil e ver a prévia" }), file);
    await expect(h1).toHaveText("2 lançamentos lidos.");
    await expect(page.locator(".import-read")).toContainText(`Farmácia sintética ${tag}`);
    await discardPreview(page, id);
  });
});

test.describe("com o service worker ativo", () => {
  test.use({ serviceWorkers: "allow" });

  test("nada da planilha fica no navegador depois de mapear, ver a prévia e importar", async ({ page }, info) => {
    test.setTimeout(120_000);
    await exclusive(async () => {
      const tag = tagOf(info);
      const h1 = page.locator("h1");
      const account = await created(page, "/api/money/accounts", { name: `Privacidade ${tag}`, kind: "corrente", opening_date: "2024-01-01" });
      const csv = Buffer.from([`Data;Texto ${tag};Valor`, `05/02/2024;Consulta sintética ${tag};-77,31`, `06/02/2024;Reembolso sintético ${tag};12,40`].join("\r\n"), "utf8");
      await page.goto("/mes/2024-02/importacao");
      await page.evaluate(() => navigator.serviceWorker.ready);
      await page.reload();
      expect(await page.evaluate(() => navigator.serviceWorker.controller !== null)).toBe(true);
      const form = page.locator("form.bank-import");
      await form.getByLabel("Conta", { exact: true }).selectOption(String(account.id));
      await form.getByLabel("Arquivo do banco").setInputFiles({ name: `privacidade-${tag}.csv`, mimeType: "text/csv", buffer: csv });
      await form.getByRole("button", { name: "Ver a prévia" }).click();
      const mapping = page.getByRole("region", { name: "Como ler esta planilha" });
      await mapping.getByLabel("Data", { exact: true }).selectOption("Data");
      await mapping.getByLabel("Descrição", { exact: true }).selectOption(`Texto ${tag}`);
      await mapping.getByLabel("Coluna do valor").selectOption("Valor");
      await mapping.getByLabel("Nome do perfil").fill(`Privacidade ${tag}`);
      await mapping.getByRole("button", { name: "Salvar perfil e ver a prévia" }).click();
      await expect(h1).toHaveText("2 lançamentos lidos.");
      await page.getByRole("button", { name: "Importar 2 lançamentos" }).click();
      await expect(h1).toHaveText("2 lançamentos importados em fevereiro.");
      // O worker controla a página e guardou a casca do app: o cache lido é o de verdade.
      const urls = await page.evaluate(async () => (await Promise.all((await caches.keys()).map(async (name) => (await (await caches.open(name)).keys()).map((request) => request.url)))).flat());
      expect(urls.length).toBeGreaterThan(0);
      expect(urls.filter((url) => new URL(url).pathname.startsWith("/api/"))).toEqual([]);
      const saved = await stored(page);
      for (const text of [`Consulta sintética ${tag}`, `Reembolso sintético ${tag}`, `Texto ${tag}`, `privacidade-${tag}`]) expect(saved).not.toContain(text);
    });
  });
});

plain("Ajustes › Importação: renomear e apagar perfil, com o uso explicado", async ({ page }, info) => {
  test.setTimeout(90_000);
  await exclusive(async () => {
    const tag = tagOf(info);
    const csv = `Data;Texto ${tag};Valor\r\n01/01/2024;Linha sintética ${tag};-1,00\r\n`;
    const inspected = await (await page.request.post(`/api/imports/inspect?filename=perfil-${tag}.csv`, { headers: { ...headers, "Content-Type": "application/octet-stream" }, data: Buffer.from(csv) })).json();
    const mapping = { version: 1, file: { kind: "csv", encoding: null, delimiter: null, sheet: null, header_row: 0 },
      columns: { date: "Data", description: [`Texto ${tag}`], amount: "Valor", debit: null, credit: null, installment: null, category: null, original_amount: null, original_currency: null },
      date_format: "dd/mm/aaaa", decimal: ",", sign: "natural", ignore_rows_containing: [] };
    const profile = await created(page, "/api/imports/profiles", { name: `Perfil ${tag}`, header_fingerprint: inspected.inspection.header_fingerprint, mapping, origin: "manual" });
    const account = await created(page, "/api/money/accounts", { name: `Perfil em uso ${tag}`, kind: "corrente", opening_date: "2024-01-01" });
    const accepted = await (await page.request.post(`/api/imports/preview?account_id=${account.id}&format=csv&filename=perfil-${tag}.csv&profile_id=${profile.id}`,
      { headers: { ...headers, "Content-Type": "application/octet-stream" }, data: Buffer.from(csv) })).json();
    await expect.poll(async () => (await (await page.request.get(`/api/jobs/${accepted.job_id}`)).json()).status).toBe("succeeded");
    try {
      await page.goto("/ajustes/importacao");
      const section = page.getByRole("region", { name: "Importação de planilhas" });
      const item = section.getByRole("listitem").filter({ hasText: `Perfil ${tag}` });
      await expect(item).toContainText("Mapeado à mão");
      await item.getByRole("button", { name: `Renomear Perfil ${tag}` }).click();
      const rename = page.getByRole("dialog", { name: `Renomear “Perfil ${tag}”` });
      await rename.getByLabel("Nome do perfil").fill(`Perfil novo ${tag}`);
      await rename.getByRole("button", { name: "Salvar nome" }).click();
      await expect(section.getByRole("status")).toHaveText("Perfil renomeado.");
      const renamed = section.getByRole("listitem").filter({ hasText: `Perfil novo ${tag}` });
      await renamed.getByRole("button", { name: `Apagar Perfil novo ${tag}` }).click();
      const remove = page.getByRole("dialog", { name: `Apagar “Perfil novo ${tag}”?` });
      await remove.getByRole("button", { name: "Apagar perfil" }).click();
      await expect(remove.getByRole("alert")).toHaveText(/foi usado por uma prévia aberta ou por uma importação/);
      expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
      await page.screenshot({ path: info.outputPath("ajustes-perfil-em-uso.png"), fullPage: true });
      await remove.getByRole("button", { name: "Manter perfil" }).click();
      await expect(remove).toBeHidden();
      expect((await page.request.delete(`/api/imports/${accepted.batch_id}/preview`, { headers })).status()).toBe(204);
      await renamed.getByRole("button", { name: `Apagar Perfil novo ${tag}` }).click();
      await page.getByRole("dialog", { name: `Apagar “Perfil novo ${tag}”?` }).getByRole("button", { name: "Apagar perfil" }).click();
      await expect(section.getByRole("status")).toHaveText("Perfil apagado.");
      await expect(section.getByRole("listitem").filter({ hasText: `Perfil novo ${tag}` })).toHaveCount(0);
    } finally {
      await page.request.delete(`/api/imports/${accepted.batch_id}/preview`, { headers });
    }
  });
});

test("Dinheiro › Importar abre a origem certa e manda o banco para Mês › Importação", async ({ page }) => {
  await page.goto("/dinheiro/importar?origem=okx");
  await expect(page.getByRole("radio", { name: /Arquivo da OKX/ })).toBeChecked();
  await page.goto("/dinheiro/importar?origem=banco");
  await expect(page.getByRole("radio", { name: /Extrato ou fatura do banco/ })).toBeChecked();
  await expect(page.locator("main")).not.toContainText("ainda não estão disponíveis");
  const month = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date()).slice(0, 7);
  await expect(page.getByRole("link", { name: "Importar extrato ou fatura do mês" })).toHaveAttribute("href", `/mes/${month}/importacao`);
  await page.goto("/ajustes/integracoes");
  await expect(page.locator('#integration-okx a[href="/dinheiro/importar?origem=okx"]')).toHaveCount(1);
  const links = page.locator('#integracoes a[href^="/dinheiro/importar"]');
  expect(await links.count()).toBeGreaterThan(0);
  for (const href of await links.evaluateAll((items) => items.map((item) => item.getAttribute("href")))) {
    expect(href).toMatch(/^\/dinheiro\/importar\?origem=(b3|okx|drivewealth)$/);
  }
  await expect(page.locator('#integration-okx a[href="/dinheiro/importar?origem=okx"]')).toHaveCount(1);
});

test("celular: planilha e CSV ficam para mapear no PC", async ({ page }, info) => {
  const tag = tagOf(info);
  await created(page, "/api/money/accounts", { name: `Celular ${tag}`, kind: "corrente", opening_date: "2024-01-01" });
  await page.goto("/m/hoje");
  await page.getByRole("button", { name: "Enviar arquivo", exact: true }).click();
  const format = page.getByRole("combobox", { name: "Formato", exact: true });
  expect(await format.locator("option").allTextContents()).not.toContain("Extrato CSV");
  await expect(page.getByText("Planilhas e CSV: mapeie no PC, em Mês › Importação.", { exact: true })).toBeVisible();
});

/** Extrato da conta do Inter com muitas linhas, todas inventadas. A mais nova vem primeiro, com o saldo. */
function interStatement(month: string, lines: number, holder: string, tag: string, invoice: number): Buffer {
  const cents = (value: number) => `${value < 0 ? "-" : ""}${Math.floor(Math.abs(value) / 100).toLocaleString("pt-BR")},${String(Math.abs(value) % 100).padStart(2, "0")}`;
  const samples: [string, string, number][] = [
    ["Pix enviado", holder, -150000], ["Aplicação", "CDB FICTICIO", -80000], ["Resgate", "CDB FICTICIO", 60000],
    ["Pix enviado", `Mercado sintético ${tag}`, -4590], ["Débito automático", `Previdência fictícia ${tag}`, -30000],
    ["Pix recebido", holder, 200000], ["Débito B3", "COMPRA FICTICIA", -25000], ["Compra no débito", `Padaria sintética ${tag}`, -1890],
    ["Crédito Evento B3", "PROVENTO FICTICIO", 1234], ["Estorno", `Mercado sintético ${tag}`, 990],
  ];
  const [year, mm] = month.split("-");
  let balance = 500000;
  const body = Array.from({ length: lines }, (_, index) => {
    const [history, party, base] = samples[index % samples.length];
    const value = base + (base < 0 ? -index : index);
    const day = String(28 - Math.floor((index * 28) / lines)).padStart(2, "0");
    const line = `${day}/${mm}/${year};${history} ;${party};${cents(value)};${cents(balance)}`;
    balance -= value;
    return line;
  });
  body.push(`01/${mm}/${year};Pagamento efetuado;Fatura cartão Inter;${cents(-invoice)};${cents(balance)}`);
  balance += invoice;
  body.push(`01/${mm}/${year};Tipo novo do banco;ALGO FICTICIO;${cents(-790)};${cents(balance)}`);
  return Buffer.from([" Extrato Conta Corrente ", "Conta ;000000000", `Período ;01/${mm}/${year} a 28/${mm}/${year}`, "Saldo ;5.000,00", "", "Data Lançamento;Histórico;Descrição;Valor;Saldo", ...body].join("\r\n"), "utf8");
}

test("Extrato da conta Inter: grupos na prévia, escolha, lote de transferências, fatura e desfazer", async ({ page }, info) => {
  test.setTimeout(240_000);
  await exclusive(async () => {
    const { month, name } = monthOf(info);
    const tag = tagOf(info);
    const holder = `Fulano de Teste ${tag}`;
    const h1 = page.locator("h1");
    const lines = 400;
    // Um valor por projeto: a compra que a outra execução deixou também poderia casar com o pagamento.
    const invoice = info.project.name === "celular" ? 30000 : 41000;
    await created(page, "/api/money/accounts", { name: `Conta Inter ${tag}`, kind: "corrente", opening_date: "2024-01-01" });
    await created(page, "/api/money/accounts", { name: `Corretora ${tag}`, kind: "investimento", opening_date: "2024-01-01" });
    const card = await created(page, "/api/money/accounts", { name: `Cartão ${tag}`, kind: "cartao", opening_date: "2024-01-01", closing_day: 24, due_day: 1 });
    const axe = async (label: string) => expect((await new AxeBuilder({ page }).analyze()).violations, label).toEqual([]);
    const shot = async (label: string, width: number) => {
      const folder = process.env.TOMORROW_PATH_E2E_SHOTS;
      if (!folder) return;
      const size = page.viewportSize()!;
      await page.setViewportSize({ width, height: size.height });
      await page.screenshot({ path: path.join(folder, `${label}-${width}.png`), fullPage: true });
      await page.setViewportSize(size);
    };
    const width = info.project.name === "celular" ? 390 : 1280;

    await page.goto(`/mes/${month}/importacao`);
    const form = page.locator("form.bank-import");
    await form.getByLabel("Conta", { exact: true }).selectOption({ label: `Conta Inter ${tag}` });
    await form.getByLabel("Arquivo do banco").setInputFiles({ name: `inter-${tag}.csv`, mimeType: "text/csv", buffer: interStatement(month, lines, holder, tag, invoice) });
    await form.getByRole("button", { name: "Ver a prévia" }).click();
    const summary = page.getByRole("region", { name: "O que há no extrato" });
    await expect(summary).toBeVisible({ timeout: 30_000 });
    await expect(h1).toBeFocused();

    // O nome vale para todos os extratos; outra execução pode ter deixado outro nome salvo.
    await summary.getByLabel("Seu nome completo, como no extrato").fill(holder);
    await summary.getByRole("button", { name: "Salvar nome" }).click();
    await expect(summary.locator("#statement-status")).toBeFocused({ timeout: 30_000 });
    // Tipo que o app não conhece: fica aberto no alto, fora dos gastos.
    await expect(summary).toContainText("1 lançamento tem um tipo que o TomorrowPath não conhece: Tipo novo do banco.");
    await expect(summary.getByLabel("Tipo de ALGO FICTICIO")).toBeVisible();
    const own = summary.locator("details", { hasText: "Pix entre suas contas" });
    await expect(own).toContainText(`${lines / 5} lançamentos`);
    const spent = summary.locator("details").filter({ has: page.locator("summary", { hasText: "Gastos" }) });
    await spent.locator("summary").click();
    await spent.getByLabel(`Tipo de Previdência fictícia ${tag}`).selectOption("transferencia");
    await expect(summary.locator("#statement-status")).toContainText("agora é transferência", { timeout: 30_000 });
    await expect(summary.locator("details", { hasText: "Marcados por você como transferência" })).toContainText(`${lines / 10} lançamentos`);
    await expect(summary.locator("details", { hasText: "Fatura sem detalhe" })).toContainText("1 lançamento");
    await noHorizontalScroll(page);
    await targets(page, info);
    await axe("prévia do extrato");
    await shot("previa-extrato", width);

    await page.getByRole("button", { name: `Importar ${lines + 2} lançamentos` }).click();
    await expect(h1).toHaveText(`${lines + 2} lançamentos importados em ${name}.`, { timeout: 30_000 });
    const bought = { account_id: card.id, posted_on: `${month}-01`, competence_month: month, amount_cents: -invoice, kind: "despesa", description: `Compra ${tag}` };
    await created(page, "/api/money/transactions", bought);

    await page.getByRole("link", { name: "Conferir transferências" }).click();
    await expect(h1).toHaveText("Transferências para conferir.");
    const payments = page.getByRole("region", { name: "Pagamentos de fatura" });
    await expect(payments).toContainText("contando em dobro");
    await expect(payments.getByLabel("Fatura que ele quita").first().locator("option:checked")).toContainText(`Cartão ${tag}`);
    await noHorizontalScroll(page);
    await targets(page, info);
    await axe("transferências do extrato");
    await shot("transferencias-extrato", width);
    await payments.getByRole("button", { name: "Confirmar 1 pagamento" }).click();
    const status = page.locator("#statement-transfers-status");
    await expect(status).toContainText("1 pagamento ligado à fatura");
    await expect(status).toBeFocused();

    await page.getByRole("button", { name: "Conferir Investimentos" }).click();
    const dialog = page.getByRole("dialog", { name: "Investimentos" });
    await dialog.getByLabel("Em qual conta de investimento?").selectOption({ label: `Corretora ${tag}` });
    await shot("grupo-investimentos", width);
    await dialog.getByRole("button", { name: `Confirmar ${lines * 0.3} transferências` }).click();
    await expect(status).toContainText(`${lines * 0.3} transferências confirmadas com Corretora ${tag}.`, { timeout: 30_000 });
    await status.getByRole("button", { name: "Desfazer esta confirmação" }).click();
    await expect(status).toContainText("Confirmação desfeita.", { timeout: 30_000 });

    // A importação só se desfaz depois do vínculo com a fatura; a folha oferece os dois passos.
    await page.goto(`/mes/${month}/importacao`);
    const item = page.locator(".import-batches li", { hasText: `inter-${tag}` });
    await item.getByRole("button", { name: "Desfazer importação" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Desfazer 1 transferência" }).click();
    await expect(page.locator(".import-batches")).toContainText("Agora você pode desfazer a importação.");
    await item.getByRole("button", { name: "Desfazer importação" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Desfazer importação" }).click();
    await expect(item).toContainText("Desfeita", { timeout: 30_000 });
  });
});

test("Extrato do Banco do Brasil: Rende Fácil num grupo e Pix para o Inter confirmado em lote", async ({ page }, info) => {
  test.setTimeout(180_000);
  await exclusive(async () => {
    const { month } = monthOf(info);
    const [year, mm] = month.split("-");
    const tag = tagOf(info);
    // Mais de 25 caracteres: o banco corta o nome, e a tela recebe o nome inteiro.
    const holder = `Fulano ${tag} de Teste Sobrenome Ficticio`;
    const cents = (value: number) => `${value < 0 ? "-" : ""}${Math.floor(Math.abs(value) / 100).toLocaleString("pt-BR")},${String(Math.abs(value) % 100).padStart(2, "0")}`;
    const days = ["05", "09", "13"];
    const value = (index: number) => (info.project.name === "celular" ? 71100 : 82200) + index;
    let balance = 900000;
    const bb = ["\"Data\",\"Lançamento\",\"Detalhes\",\"N° documento\",\"Valor\",\"Tipo Lançamento\"", `"01/${mm}/${year}","Saldo Anterior","","","${cents(balance)}",""`];
    days.forEach((day, index) => {
      bb.push(`"${day}/${mm}/${year}","BB Rende Fácil","Rende Facil","1","${cents(value(index))}","Entrada"`);
      bb.push(`"${day}/${mm}/${year}","Pix - Enviado","${day}/${mm} 07:51 ${holder.slice(0, 25)}","2","${cents(-value(index))}","Saída"`);
    });
    bb.push(`"28/${mm}/${year}","S A L D O","","","${cents(balance)}",""`);
    const inter: string[] = [];
    balance = 900000;
    [...days].reverse().forEach((day, position) => {
      const amount = value(days.length - 1 - position);
      // Cai na outra conta três dias depois: o lote ainda cobre.
      inter.push(`${String(Number(day) + 3).padStart(2, "0")}/${mm}/${year};Pix recebido;${holder};${cents(amount)};${cents(balance)}`);
      balance -= amount;
    });
    await created(page, "/api/money/accounts", { name: `Inter ${tag}`, kind: "corrente", opening_date: "2024-01-01" });
    await created(page, "/api/money/accounts", { name: `Banco do Brasil ${tag}`, kind: "corrente", opening_date: "2024-01-01" });
    const summary = page.getByRole("region", { name: "O que há no extrato" });
    const send = async (account: string, name: string, buffer: Buffer) => {
      await page.goto(`/mes/${month}/importacao`);
      const form = page.locator("form.bank-import");
      await form.getByLabel("Conta", { exact: true }).selectOption({ label: account });
      await form.getByLabel("Arquivo do banco").setInputFiles({ name, mimeType: "text/csv", buffer });
      await form.getByRole("button", { name: "Ver a prévia" }).click();
      await expect(summary).toBeVisible({ timeout: 30_000 });
      await summary.getByLabel("Seu nome completo, como no extrato").fill(holder);
      await summary.getByRole("button", { name: "Salvar nome" }).click();
      await expect(summary.locator("#statement-status")).toBeFocused({ timeout: 30_000 });
      await expect(summary.locator("details", { hasText: "Pix entre suas contas" })).toContainText("3 lançamentos");
    };
    const head = [" Extrato Conta Corrente ", "Conta ;000000000", `Período ;01/${mm}/${year} a 28/${mm}/${year}`, `Saldo ;${cents(900000)}`, "", "Data Lançamento;Histórico;Descrição;Valor;Saldo"];
    await send(`Inter ${tag}`, `inter-bb-${tag}.csv`, Buffer.from([...head, ...inter].join("\r\n"), "utf8"));
    await page.getByRole("button", { name: "Importar 3 lançamentos" }).click();
    await expect(page.locator("h1")).toContainText("3 lançamentos importados");
    await send(`Banco do Brasil ${tag}`, `bb-${tag}.csv`, Buffer.from(bb.join("\r\n"), "latin1"));
    await expect(summary.locator("details", { hasText: "BB Rende Fácil" })).toContainText("3 lançamentos");
    await expect(summary.getByRole("heading", { name: "Entram no mês" })).toHaveCount(0);
    await noHorizontalScroll(page);
    await page.getByRole("button", { name: "Importar 6 lançamentos" }).click();
    // O banco guarda o que outros casos deixaram: a tela recebe só o que é destas duas contas.
    const accounts = await (await page.request.get("/api/money/accounts")).json() as { id: number; name: string }[];
    const mine = accounts.filter((item) => item.name.endsWith(` ${tag}`)).map((item) => item.id);
    for (const path of ["transfer-suggestions?*", "transfer-groups"]) await page.route(`**/api/money/${path}`, async (route) => {
      const response = await route.fetch();
      const items = await response.json() as { account_id?: number; from_account_id?: number }[];
      await route.fulfill({ response, json: items.filter((item) => mine.includes(item.account_id ?? item.from_account_id ?? 0)) });
    });
    await page.getByRole("link", { name: "Conferir transferências" }).click();
    await expect(page.locator(".transfer-batch")).toContainText("com até 3 dias de diferença");
    await page.getByRole("button", { name: "Confirmar os 3 pares de uma vez" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Confirmar os 3" }).click();
    await expect(page.getByRole("button", { name: "Confirmar os 3 pares de uma vez" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Conferir Pix entre suas contas" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Conferir BB Rende Fácil" })).toHaveCount(1);
  });
});
