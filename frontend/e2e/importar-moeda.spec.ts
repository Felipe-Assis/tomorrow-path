import { open, unlink } from "node:fs/promises";
import path from "node:path";
import { test as plain, type BrowserContext, type Page, type TestInfo } from "@playwright/test";
import { expect, test } from "./fixtures";

const headers = { "X-TomorrowPath": "1" };
const nbsp = (text: string) => text.replace(/(R\$|US\$|USD) /g, "$1\u00a0");
const preview = (page: Page) => page.getByRole("region", { name: "Prévia do arquivo" });
const next = (page: Page) => page.locator('section[aria-labelledby="import-next"]');
const history = (page: Page) => page.getByRole("region", { name: "Últimas importações" });
const form = (page: Page) => page.locator("form.bank-import");

// Prévia aberta impede fechar qualquer mês, inclusive nos outros arquivos da suíte.
let releaseLock: (() => Promise<void>) | undefined;
test.beforeEach(async () => {
  test.setTimeout(120_000);
  const lock = path.join(process.env.TOMORROW_PATH_E2E_DATA_DIR!, "mes-e2e.lock");
  for (;;) {
    try {
      const handle = await open(lock, "wx");
      releaseLock = async () => { await handle.close(); await unlink(lock); };
      break;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
  }
});
test.afterEach(async () => {
  await releaseLock?.();
  releaseLock = undefined;
});

async function account(page: Page, name: string, currency: "USD" | "BRL", opening_date: string) {
  const response = await page.request.post("/api/money/accounts", { headers, data: { name, kind: "corrente", currency, opening_date } });
  expect(response.status(), await response.text()).toBe(201);
  const saved = await response.json();
  expect(saved.currency).toBe(currency);
  return String(saved.id);
}

async function choose(page: Page, id: string, name: string, rows: string[]) {
  await form(page).getByLabel("Conta", { exact: true }).selectOption(id);
  await form(page).getByLabel("Arquivo do banco").setInputFiles({ name, mimeType: "text/csv", buffer: Buffer.from(rows.join("\r\n")) });
  await form(page).getByRole("button", { name: "Ver a prévia" }).click();
  const mapping = page.getByRole("region", { name: "Como ler esta planilha" });
  await mapping.getByLabel("Data", { exact: true }).selectOption("Data");
  await mapping.getByLabel("Descrição", { exact: true }).selectOption(rows[0].split(";")[1]);
  await mapping.getByLabel("Coluna do valor").selectOption("Valor");
  return mapping;
}

async function capture(page: Page, info: TestInfo, name: string) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  await page.screenshot({ path: info.outputPath(`${name}.png`), fullPage: true });
}

test("conta em dólar mantém USD da amostra à abertura e ao histórico", async ({ page }, info) => {
  const year = info.project.name === "desktop" ? 2010 : 2011;
  const name = `Conta sintética ${year}`;
  const file = `usd-${year}.csv`;
  const id = await account(page, name, "USD", `${year}-03-01`);
  const transaction = await page.request.post("/api/money/transactions", { headers, data: {
    account_id: Number(id), posted_on: `${year}-03-05`, kind: "receita", description: "Outro mês", amount_cents: 1500,
  } });
  expect(transaction.status(), await transaction.text()).toBe(201);
  await page.goto(`/mes/${year}-02/importacao`);
  const mapping = await choose(page, id, file, [
    `Data;Histórico ${year};Valor;Valor (BRL);Valor (JPY);Valor (zł)`,
    `05/02/${year};Compra de teste;-12,50;10,00;20,00;30,00`,
    `06/02/${year};Recebimento de teste;US$ 24,50;10,00;20,00;30,00`,
    `05/03/${year};Outro mês;15,00;10,00;20,00;30,00`,
  ]);
  const amount = mapping.getByLabel("Coluna do valor");
  for (const incompatible of ["Valor (BRL)", "Valor (JPY)", "Valor (zł)"]) {
    await amount.selectOption(incompatible);
    await expect(amount).toHaveAccessibleDescription(/A coluna indica outra moeda/);
    await expect(mapping.getByRole("complementary")).toContainText("Corrija as colunas de valor para ver a amostra.");
    await expect(mapping.getByRole("complementary")).not.toContainText("US$");
  }
  await mapping.getByRole("button", { name: "Salvar perfil e ver a prévia" }).click();
  await expect(amount).toBeFocused();
  await amount.selectOption("Valor");
  await expect(page.locator(".headline__sub")).toContainText(`${name} · USD`);
  await expect(mapping).toContainText("Valores sem marca de moeda entram em USD.");
  await expect(mapping).toContainText(nbsp("Esta linha vira saída de US$ 12,50"));
  await expect(mapping.getByRole("complementary")).toContainText(nbsp("+US$ 24,50"));
  await capture(page, info, "usd-mapeamento");

  await mapping.getByRole("button", { name: "Salvar perfil e ver a prévia" }).click();
  await expect(preview(page)).toContainText(nbsp("−US$ 12,50"));
  await expect(preview(page).getByText(/Já existe:.*Outro mês/)).toContainText(nbsp("+US$ 15,00"));
  await expect(page.locator(".headline__sub")).toContainText(nbsp("total lido US$ 27,00"));
  await page.getByRole("radio", { name: /Histórico \(planilha antiga\)/ }).check();
  const dates = page.getByRole("region", { name: "Histórico da planilha" });
  await dates.getByLabel("Importar até").fill(`28/02/${year}`);
  await dates.getByRole("button", { name: "Aplicar a data de corte" }).click();
  await expect(page.locator(".headline__sub")).toContainText(nbsp("total lido US$ 12,00"));
  await expect(dates).toContainText("1 linha depois dela fica de fora.");
  await expect(next(page)).toContainText(`${name} · USD`);
  await capture(page, info, "usd-previa");

  await next(page).getByRole("button", { name: "Importar 2 lançamentos" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(/2 lançamentos importados/);
  await expect(history(page).getByRole("listitem").filter({ hasText: file })).toContainText(`${name} · USD`);
  await expect(page.getByText(`Conta de destino em USD · ${name}`)).toBeVisible();
  await page.getByRole("button", { name: `Mover a abertura para 05/02/${year}` }).click();
  const move = page.getByRole("dialog", { name: `Mover a abertura para 05/02/${year}` });
  await expect(move).toContainText(nbsp("somam +US$ 12,00"));
  await expect(move.getByLabel(`Saldo em 05/02/${year} (USD)`)).toHaveValue("−12,00");
  await move.getByLabel(`Saldo em 05/02/${year} (USD)`).fill("-13,00");
  await expect(move).toContainText(nbsp("O saldo da conta passa a US$ 14,00."));
  await capture(page, info, "usd-abertura");
  await move.getByRole("button", { name: "Mover a abertura", exact: true }).click();
  await expect(page.getByRole("status").filter({ hasText: "Abertura movida" })).toContainText(nbsp("saldo de −US$ 13,00"));
});

test("conta em reais mostra valor lançado em BRL e original em USD", async ({ page }, info) => {
  const tag = info.project.name;
  const id = await account(page, `Conta reais ${tag}`, "BRL", "2024-01-01");
  await page.goto("/mes/2024-04/importacao");
  const mapping = await choose(page, id, `original-${tag}.csv`, [
    `Data;Histórico original ${tag};Valor;Valor estrangeiro;Moeda estrangeira`,
    "03/04/2024;Compra sintética;R$ -43,00;8,50;USD",
  ]);
  await mapping.getByLabel("Valor original (outra moeda)", { exact: true }).selectOption("Valor estrangeiro");
  await mapping.getByLabel("Moeda original", { exact: true }).selectOption("Moeda estrangeira");
  await expect(mapping).toContainText(nbsp("Esta linha vira saída de R$ 43,00"));
  await mapping.getByRole("button", { name: "Salvar perfil e ver a prévia" }).click();
  await expect(preview(page)).toContainText(nbsp("−R$ 43,00"));
  await expect(preview(page)).toContainText(nbsp("Valor original USD 8,50"));
  await next(page).getByRole("button", { name: "Descartar prévia" }).click();
  await expect(preview(page)).toBeHidden();
});

test("corrigir a regra depois de uma prévia recusada reutiliza o perfil da conta USD", async ({ page }, info) => {
  const tag = info.project.name;
  const id = await account(page, `Conta saldo ignorado ${tag}`, "USD", "2024-01-01");
  await page.goto("/mes/2024-06/importacao");
  const mapping = await choose(page, id, `saldo-ignorado-${tag}.csv`, [
    `Data;Histórico saldo ${tag};Valor`,
    "03/06/2024;SALDO DO DIA;R$ 900,00",
    "04/06/2024;Compra sintética;US$ -12,50",
  ]);
  const sample = mapping.getByRole("complementary");
  const ignore = mapping.getByLabel("Ignorar linhas com estes textos");
  const save = mapping.getByRole("button", { name: "Salvar perfil e ver a prévia" });
  const mismatch = page.getByRole("alert").filter({ hasText: "A moeda do arquivo não serve para esta conta." });
  const profilePath = "/api/imports/profiles";
  async function saveProfile() {
    const write = page.waitForResponse((response) =>
      ["POST", "PATCH"].includes(response.request().method()) && new URL(response.url()).pathname.startsWith(profilePath));
    await save.click();
    return write;
  }

  await expect(sample).toContainText("Corrija as colunas de valor para ver a amostra.");
  await ignore.fill("TEXTO AUSENTE");
  await expect(sample).toContainText("A amostra indica outra moeda.");
  await expect(sample).toContainText("A prévia valida as linhas que não foram ignoradas.");
  await expect(sample).not.toContainText("US$");
  const created = await saveProfile();
  expect(created.request().method()).toBe("POST");
  expect(created.status(), await created.text()).toBe(201);
  let saved = await created.json();
  await expect(save).toBeEnabled();
  await expect(mismatch).toBeVisible();
  await expect(ignore).toHaveValue("TEXTO AUSENTE");

  for (const rule of ["OUTRO TEXTO AUSENTE", "SALDO DO DIA"]) {
    await ignore.fill(rule);
    const updated = await saveProfile();
    expect(updated.request().method()).toBe("PATCH");
    expect(new URL(updated.url()).pathname).toBe(`${profilePath}/${saved.id}`);
    expect(updated.request().postDataJSON()).toMatchObject({ expected_revision: saved.revision });
    expect(updated.status(), await updated.text()).toBe(200);
    const revised = await updated.json();
    expect(revised).toMatchObject({ id: saved.id, revision: saved.revision + 1 });
    saved = revised;
    if (rule !== "SALDO DO DIA") {
      await expect(save).toBeEnabled();
      await expect(mismatch).toBeVisible();
      await expect(ignore).toHaveValue(rule);
    }
  }
  await expect(preview(page)).toContainText("Compra sintética");
  await expect(preview(page)).toContainText(nbsp("−US$ 12,50"));
  await expect(preview(page)).not.toContainText("SALDO DO DIA");
  await expect(next(page).getByRole("button", { name: "Importar 1 lançamento" })).toBeEnabled();
  await next(page).getByRole("button", { name: "Descartar prévia" }).click();
  await expect(preview(page)).toBeHidden();
});

// A fixture comum registra todo console.error. Aqui HTTP 422 e 409 são esperados.
async function guardNetwork(context: BrowserContext, baseURL: string) {
  const origin = new URL(baseURL).origin;
  await context.route("**/*", (route) => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
  await context.routeWebSocket("**/*", (socket) => socket.close());
}

for (const response of ["validação", "lote falho"] as const) {
  plain(`moeda incompatível orienta como corrigir após ${response}`, async ({ page, context, baseURL }, info) => {
    await guardNetwork(context, baseURL!);
    const tag = `${info.project.name}-${response === "validação" ? "422" : "job"}`;
    const id = await account(page, `Conta USD ${tag}`, "USD", "2024-01-01");
    const failure = { id: 50001, account_id: Number(id), format: "csv", state: "failed", error_code: "currency_mismatch", display_name: `misto-${tag}.csv`, row_count: 0 };
    const posts: string[] = [];
    await page.route("**/api/imports/preview?*", async (route) => {
      posts.push(new URL(route.request().url()).searchParams.get("account_id") ?? "");
      if (response === "validação") {
        await route.fulfill({ status: 422, json: { code: "currency_mismatch", message: "Erro de teste" } });
      } else {
        await route.fulfill({ status: 202, json: { batch_id: failure.id, job_id: 50002 } });
      }
    });
    if (response === "lote falho") {
      await page.route("**/api/jobs/50002", (route) => route.fulfill({ json: { status: "failed" } }));
      await page.route(`**/api/imports/${failure.id}?*`, (route) => route.fulfill({ json: { batch: failure, rows: [], total: 0 } }));
      await page.route("**/api/imports", (route) => route.fulfill({ json: posts.length ? [failure] : [] }));
    }
    await page.goto("/mes/2024-04/importacao");
    const mapping = await choose(page, id, failure.display_name, [
      `Data;Histórico ${tag};Valor`,
      ...Array.from({ length: 30 }, (_, index) => `03/04/2024;Linha sintética ${index + 1};-5,00`),
      "03/04/2024;Compra em reais;R$ -43,00",
      "04/04/2024;Compra em dólar;US$ -5,00",
    ]);
    await expect(mapping.getByRole("complementary")).toContainText(nbsp("−US$ 5,00"));
    await mapping.getByRole("button", { name: "Salvar perfil e ver a prévia" }).click();
    const alert = page.getByRole("alert").filter({ hasText: "A moeda do arquivo não serve para esta conta." });
    await expect(alert).toContainText("separe os lançamentos por moeda");
    await expect(alert).toContainText("escolha uma conta em BRL");
    await expect(preview(page)).toHaveCount(0);
    expect(posts).toEqual([id]);
    if (response === "lote falho") await expect(history(page)).toContainText("A moeda do arquivo não serve para esta conta.");
    await mapping.getByRole("button", { name: "Escolher outro arquivo" }).click();
    await expect(form(page).getByLabel("Conta", { exact: true })).toHaveValue(id);
  });
}

plain("prévia antiga pode ser descartada e relida com o arquivo em memória", async ({ page, context, baseURL }, info) => {
  await guardNetwork(context, baseURL!);
  const tag = info.project.name;
  const id = await account(page, `Conta reler ${tag}`, "USD", "2024-01-01");
  await page.goto("/mes/2024-05/importacao");
  const mapping = await choose(page, id, `reler-${tag}.csv`, [
    `Data;Histórico reler ${tag};Valor`,
    "03/05/2024;Despesa sintética;-5,00",
  ]);
  const accepted = page.waitForResponse(/\/api\/imports\/preview\?/);
  await mapping.getByRole("button", { name: "Salvar perfil e ver a prévia" }).click();
  const first = (await (await accepted).json()).batch_id;
  await expect(preview(page)).toContainText(nbsp("−US$ 5,00"));
  await page.route(`**/api/imports/${first}/commit`, (route) => route.fulfill({ status: 409, json: { code: "preview_stale", message: "Prévia antiga" } }));
  await next(page).getByRole("button", { name: "Importar 1 lançamento" }).click();
  await expect(next(page).getByRole("alert")).toBeFocused();
  await expect(next(page)).toContainText("Gere uma nova prévia antes de importar.");
  const discard = page.waitForResponse((res) => res.url().endsWith(`/api/imports/${first}/preview`) && res.request().method() === "DELETE");
  const reread = page.waitForResponse(/\/api\/imports\/preview\?/);
  await next(page).getByRole("button", { name: "Descartar e reler arquivo" }).click();
  expect((await discard).status()).toBe(204);
  expect((await (await reread).json()).batch_id).not.toBe(first);
  await expect(next(page).getByRole("button", { name: "Importar 1 lançamento" })).toBeEnabled();
  await expect(preview(page)).toContainText(nbsp("−US$ 5,00"));
  await next(page).getByRole("button", { name: "Descartar prévia" }).click();
  await expect(preview(page)).toBeHidden();
});
