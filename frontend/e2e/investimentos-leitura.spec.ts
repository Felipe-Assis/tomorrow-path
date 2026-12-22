import path from "node:path";
import type { Page, Route, TestInfo } from "@playwright/test";
import type { components } from "../src/api/types";
import { accounts, okxPreview } from "./dinheiro-data";
import { expect, test } from "./fixtures";
import { investmentSettings, portfolio, type Overview } from "./investimentos-data";

const LOADING = "Carregando investimentos…";
const total = (page: Page) => page.locator(".headline__sub");
const refresh = (page: Page) => page.getByRole("button", { name: "Atualizar investimentos", exact: true });
/** Capturas para revisão, só com TOMORROW_PATH_E2E_SHOTS. */
async function shot(page: Page, info: TestInfo, name: string, fullPage = false) {
  const folder = process.env.TOMORROW_PATH_E2E_SHOTS;
  if (folder) await page.screenshot({ path: path.join(folder, `${name}-${info.project.name}.png`), fullPage });
}

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-10-24T11:40:00Z"));
  await page.route("**/api/settings", (route) => route.fulfill({ json: investmentSettings }));
});

/** A primeira leitura responde na hora, salvo com `held`; as outras esperam o teste. `null` simula falha sem erro no console do Chromium. */
async function mockReads(page: Page, held = false) {
  const reads: ((data: Overview | null) => Promise<void>)[] = [];
  await page.route("**/api/investments/overview*", async (route) => {
    const reply = (json: Overview | null) => route.fulfill({ json });
    if (reads.push(reply) === 1 && !held) await reply(portfolio());
  });
  return reads;
}

const drivePreview: components["schemas"]["DriveWealthPreview"] = {
  source: "drivewealth", month: "2026-09", preview_sha256: "b".repeat(64), parser_version: "drivewealth-v1", warnings: [], classifications_required: [],
  positions: [], movements: [], prices: [], ending_value_cents: 0, holdings_value_cents: 0, difference_cents: 0, net_dividends_native: "0.00", unknown_activities: [],
};
const IMPORTS = {
  okx: { preview: okxPreview, field: "Arquivo CSV", file: "okx.csv", mimeType: "text/csv", confirm: "Importar o arquivo da OKX", done: "Arquivo da OKX importado." },
  drivewealth: { preview: drivePreview, field: "Arquivo PDF", file: "extrato.pdf", mimeType: "application/pdf", confirm: "Importar o extrato", done: "O extrato de setembro de 2026 da DriveWealth entrou." },
};
type Source = keyof typeof IMPORTS;

async function mockImport(page: Page, source: Source) {
  const confirms: Route[] = [];
  const drive = { ...accounts.find((account) => account.custodian === "OKX")!, id: 8, name: "Conta internacional do Inter", custodian: "DriveWealth", currency: "USD" };
  await page.route("**/api/money/accounts", (route) => route.fulfill({ json: [...accounts, drive] }));
  await page.route(`**/api/investments/imports/${source}/preview?**`, (route) => route.fulfill({ json: IMPORTS[source].preview }));
  await page.route(`**/api/investments/imports/${source}/confirm?**`, (route) => { confirms.push(route); });
  return confirms;
}
async function sendImport(page: Page, source: Source) {
  const { field, file, mimeType, confirm } = IMPORTS[source];
  await page.getByLabel(field).setInputFiles({ name: file, mimeType, buffer: Buffer.from("arquivo sintético") });
  await page.getByRole("button", { name: "Ver a prévia" }).click();
  await page.getByRole("button", { name: confirm }).click();
}
const IMPORTED = { source: "funding", movements: 2, warnings: [] };

/** Deixa Investimentos aberta com uma importação sem resposta. `lose` perde a confirmação, e a tela precisa ler de novo. */
async function openWithPendingImport(page: Page, source: Source = "okx") {
  const reads = await mockReads(page);
  const confirms = await mockImport(page, source);
  await page.goto("/dinheiro/investimentos");
  await page.getByRole("link", { name: "Importar extrato mensal" }).click();
  // O link já abre a DriveWealth.
  if (source === "okx") await page.getByRole("radio", { name: /Arquivo da OKX/ }).check();
  await sendImport(page, source);
  await expect.poll(() => confirms.length).toBe(1);
  await page.goBack();
  await expect(total(page)).toContainText("88.684,72");
  expect(reads).toHaveLength(1);
  return { reads, lose: () => confirms[0].fulfill({ json: null }), succeed: () => confirms[0].fulfill({ json: IMPORTED }) };
}

/** A leitura seguinte, um dia depois e com outros valores. */
function nextPortfolio() {
  const data = portfolio();
  data.summary.as_of = "2026-10-25";
  Object.assign(data.summary.total, { guardado_cents: 7900000, vale_hoje_cents: 9000000, rendeu_cents: 1100000 });
  data.positions[0].vale_hoje_cents = 2300000;
  const month = data.history.at(-1)!;
  month.as_of = "2026-10-25";
  month.summary.total.vale_hoje_cents = 9000000;
  return data;
}

test("Informar saldo guarda o que foi digitado durante a releitura e salva uma vez", async ({ page }) => {
  const writes: unknown[] = [];
  await page.route("**/api/investments/balance/manual", (route) => { writes.push(route.request().postDataJSON()); return route.fulfill({ json: {} }); });
  const { reads, lose } = await openWithPendingImport(page);
  await page.getByRole("button", { name: "Informar saldo", exact: true }).click();
  const balance = page.getByLabel("Saldo em dólar");
  await balance.fill("1.100,00");
  await lose();
  await expect.poll(() => reads.length).toBe(2);
  await expect(total(page)).toHaveCount(0);
  await expect(balance).toHaveValue("1.100,00");
  await expect(balance).toBeFocused();
  await page.getByRole("button", { name: "Salvar saldo", exact: true }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByText("Saldo salvo.", { exact: true })).toBeVisible();
  // Quem abriu a folha saiu da tela com os valores antigos.
  await expect(refresh(page)).toBeFocused();
  // A leitura pedida antes de salvar não responde pelo saldo novo.
  await expect.poll(() => reads.length).toBe(3);
  await reads[2](nextPortfolio());
  await expect(total(page)).toContainText("90.000,00");
  const late = page.waitForResponse("**/api/investments/overview*");
  await reads[1](portfolio());
  await (await late).finished();
  await expect(refresh(page)).toHaveAttribute("aria-disabled", "false");
  await expect(total(page)).toContainText("90.000,00");
  expect(writes).toEqual([expect.objectContaining({ value_native: "1100.00", expected_revision: "a".repeat(64) })]);
});

test("Informar custo inicial guarda o que foi digitado quando a releitura falha e salva uma vez", async ({ page }) => {
  const writes: unknown[] = [];
  await page.route("**/api/investments/imports/drivewealth/initial-cost", (route) => { writes.push(route.request().postDataJSON()); return route.fulfill({ json: {} }); });
  const { reads, lose } = await openWithPendingImport(page);
  await page.getByRole("button", { name: "Informar custo inicial", exact: true }).click();
  const fields = [["Custo em dólar", "1.000,00"], ["Data da migração", "2026-10-01"], ["PTAX de compra do relatório", "5,1"], ["Data da PTAX", "2026-09-30"]] as const;
  for (const [label, value] of fields) await page.getByLabel(label, { exact: true }).fill(value);
  await lose();
  await expect.poll(() => reads.length).toBe(2);
  await reads[1](null);
  await expect(page.getByText("Não foi possível carregar os investimentos", { exact: true })).toBeVisible();
  for (const [label, value] of fields) await expect(page.getByLabel(label, { exact: true })).toHaveValue(value);
  await page.getByRole("button", { name: "Salvar custo inicial", exact: true }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByText("Custo inicial salvo como estimado.", { exact: true })).toBeVisible();
  await expect.poll(() => reads.length).toBe(3);
  await reads[2](nextPortfolio());
  await expect(total(page)).toContainText("90.000,00");
  expect(writes).toEqual([{ account_id: 2, asset_id: 7, posted_on: "2026-10-01", native_amount: "1000.00", fx_rate: "5.1", fx_date: "2026-09-30" }]);
});

for (const [name, opener, before, after] of [
  ["do total", /^R\$\s78\.000,00$/, "78.000,00", "79.000,00"],
  ["de um tipo", /^Tesouro Direto/, "22.480,00", "23.000,00"],
  ["do mês atual", /^Outubro de 2026/i, "88.684,72", "90.000,00"],
] as const) {
  test(`detalhe ${name} troca o valor anterior pelo da nova leitura`, async ({ page }) => {
    const { reads, lose } = await openWithPendingImport(page);
    // Pelo teclado: no gráfico, a posição do clique escolheria outro mês.
    await page.getByRole("button", { name: opener }).focus();
    await page.keyboard.press("Enter");
    const dialog = page.getByRole("dialog");
    await expect(dialog).toContainText(before);
    await lose();
    await expect(dialog.getByRole("status")).toHaveText(LOADING);
    await expect(dialog).not.toContainText(before);
    await expect.poll(() => reads.length).toBe(2);
    await reads[1](nextPortfolio());
    await expect(dialog).toContainText(after);
    await expect(dialog).not.toContainText(before);
    await expect(dialog.getByRole("status")).toHaveText("");
    await page.keyboard.press("Escape");
    await expect(refresh(page)).toBeFocused();
  });
}

test("detalhe do percentual troca o valor anterior pelo da nova leitura", async ({ page }) => {
  const comparison = {
    start: "2025-10-24", end: "2026-10-24", cash_flows_since: "2021-01-01", cdi_cents: 8995179, ipca_cents: 8110354, current_cents: 8868472,
    cdi_as_of: "2026-10-23", ipca_as_of: "2026-09-01", time_weighted_pct: "4.5", time_weighted_approximate: true, photo_dates: ["2025-10-24"],
    estimated: false, reason: null, source: "Banco Central · SGS 12 e 433",
  };
  const held: Route[] = [];
  let hold = false;
  await page.route("**/api/investments/benchmarks", (route) => { if (hold) held.push(route); else return route.fulfill({ json: comparison }); });
  const { lose } = await openWithPendingImport(page);
  await page.getByRole("button", { name: "Ver o percentual ponderado pelo tempo", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("4,5%");
  await expect(dialog.getByRole("status")).toHaveText("");
  hold = true;
  await lose();
  await expect(dialog.getByRole("status")).toHaveText("Carregando comparação…");
  await expect(dialog).not.toContainText("4,5%");
  await expect.poll(() => held.length).toBe(1);
  await held[0].fulfill({ json: { ...comparison, time_weighted_pct: "5.25" } });
  await expect(dialog).toContainText("5,25%");
});

test("sem rede, a tela e o detalhe explicam a pausa e leem ao reconectar", async ({ page }) => {
  const { reads, lose } = await openWithPendingImport(page);
  await total(page).getByRole("button").last().click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("78.000,00");
  // O React Query segue estes eventos do navegador; as rotas simuladas continuam respondendo.
  await page.evaluate(() => window.dispatchEvent(new Event("offline")));
  await lose();
  const paused = "Sem rede, a leitura está pausada. Reconecte para continuar.";
  await expect(dialog.getByRole("status")).toHaveText(paused);
  await expect(page.locator(".investments__refresh [role=status]")).toHaveText(paused);
  await expect(dialog).not.toContainText("78.000,00");
  expect(reads).toHaveLength(1);
  await page.evaluate(() => window.dispatchEvent(new Event("online")));
  await expect.poll(() => reads.length).toBe(2);
  await reads[1](nextPortfolio());
  await expect(dialog).toContainText("79.000,00");
});

test("detalhe aberto avisa quando mostra a última leitura, sem rede ou depois de falha", async ({ page }) => {
  const reads = await mockReads(page);
  await page.goto("/dinheiro/investimentos");
  await total(page).getByRole("button").last().click();
  const dialog = page.getByRole("dialog");
  await page.evaluate(() => window.dispatchEvent(new Event("offline")));
  await page.locator("#investments-refresh").evaluate((button: HTMLButtonElement) => button.click());
  await expect(dialog.getByRole("status")).toHaveText("Sem rede, a leitura está pausada. Mostrando a última leitura.");
  await expect(dialog).toContainText("78.000,00");
  expect(reads).toHaveLength(1);
  await page.evaluate(() => window.dispatchEvent(new Event("online")));
  await expect.poll(() => reads.length).toBe(2);
  await reads[1](null);
  await expect(dialog.getByRole("status")).toHaveText("Não foi possível atualizar. Mostrando a última leitura.");
  await expect(dialog).toContainText("78.000,00");
});

test("sem folha aberta, o foco do valor retirado vai para Atualizar investimentos", async ({ page }) => {
  const { lose } = await openWithPendingImport(page);
  await total(page).getByRole("button").first().focus();
  await lose();
  await expect(total(page)).toHaveCount(0);
  await expect(refresh(page)).toBeFocused();
});

test("a releitura que retira só o tipo focado leva o foco para Atualizar investimentos, e não o tira de quem apenas lia", async ({ page }, info) => {
  const reads = await mockReads(page);
  await page.goto("/dinheiro/investimentos");
  const kind = (name: RegExp) => page.locator(".investments__allocation").getByRole("button", { name });
  const without = (...ids: number[]) => { const data = nextPortfolio(); return { ...data, positions: data.positions.filter((item) => !ids.includes(item.asset_id)) }; };
  // Sem mover o foco, como a releitura que o React Query faz sozinho.
  const readAgain = () => refresh(page).evaluate((button: HTMLButtonElement) => button.click());

  await kind(/^Renda fixa/).focus();
  await readAgain();
  await expect.poll(() => reads.length).toBe(2);
  await reads[1](without(6));
  await expect(kind(/^Renda fixa/)).toHaveCount(0);
  await expect(total(page)).toContainText("90.000,00");
  await expect(refresh(page)).toBeFocused();
  await shot(page, info, "investimentos-foco");

  await refresh(page).blur();
  await readAgain();
  await expect.poll(() => reads.length).toBe(3);
  await reads[2](without(5, 6));
  await expect(kind(/^Ações e ETFs no Brasil/)).toHaveCount(0);
  await expect(page.locator("body")).toBeFocused();
});

type Reserve = components["schemas"]["PortfolioOut"];
const RESERVE: Reserve = {
  goal_id: 1, revision: 2, title: "Reserva de emergência", target_cents: 6000000, contribution_cents: null, guardado_cents: 3840000, vale_hoje_cents: 3918000,
  month_saved_cents: null, month_status: "sem_dado", observed_at: "2026-10-23T12:00:00Z", quality: "measured", stale: false, has_crypto: false,
  pairs: [{ account_id: 1, asset_id: 3, fraction: "1" }],
  options: [
    { account_id: 1, asset_id: 3, account_name: "B3", asset_name: "Tesouro Selic", primary_goal_id: 1, archived: false, allocations: [{ goal_id: 1, expected_revision: 2, fraction: "1" }] },
    { account_id: 1, asset_id: 6, account_name: "B3", asset_name: "CDB Inter", primary_goal_id: null, archived: false, allocations: [] },
  ],
};
const reserveRegion = (page: Page) => page.getByRole("region", { name: "Reserva de emergência", exact: true });

/** `now` é o que o servidor devolve; com `hold`, a leitura espera em `held`. */
async function mockReserve(page: Page) {
  const server = { now: RESERVE, hold: false, held: [] as Route[], writes: [] as unknown[] };
  await page.route("**/api/settings", (route) => route.fulfill({ json: { ...investmentSettings, reserve_goal_id: 1 } }));
  await page.route("**/api/goals/1/portfolio", (route) => {
    if (route.request().method() === "PUT") server.writes.push(route.request().postDataJSON());
    else if (server.hold) { server.held.push(route); return; }
    return route.fulfill({ json: server.now });
  });
  return server;
}

test("a seleção da reserva continua quando a releitura falha e não mostra os valores anteriores", async ({ page }) => {
  const server = await mockReserve(page);
  const { reads, lose } = await openWithPendingImport(page);
  const region = reserveRegion(page);
  await expect(region).toContainText("38.400,00");
  await expect(region.getByText("Carregando a reserva…")).toHaveCount(0);
  await region.getByRole("button", { name: "Escolher os investimentos da reserva" }).click();
  const cdb = region.getByRole("checkbox", { name: "B3 · CDB Inter", exact: true });
  await cdb.check();
  server.hold = true;
  await lose();
  await expect.poll(() => reads.length).toBe(2);
  await expect.poll(() => server.held.length).toBe(1);
  await expect(region).not.toContainText("38.400,00");
  await reads[1](null);
  await expect(page.getByText("Não foi possível carregar os investimentos", { exact: true })).toBeVisible();
  await expect(cdb).toBeChecked();
  await expect(cdb).toBeFocused();
  // A leitura pedida antes de salvar chega por último e não desfaz a seleção salva.
  server.now = { ...RESERVE, revision: 3, guardado_cents: 3900000, pairs: [...RESERVE.pairs, { account_id: 1, asset_id: 6, fraction: "1" }] };
  await region.getByRole("button", { name: "Salvar investimentos da reserva" }).click();
  await expect(region.getByText("Investimentos da reserva salvos.", { exact: true })).toBeVisible();
  const late = page.waitForResponse("**/api/goals/1/portfolio");
  await server.held[0].fulfill({ json: RESERVE });
  await (await late).finished();
  await refresh(page).click();
  await expect.poll(() => reads.length).toBe(3);
  await reads[2](nextPortfolio());
  await expect(total(page)).toContainText("90.000,00");
  await expect(region).toContainText("39.000,00");
  expect(server.writes).toEqual([{ expected_revision: 2, pairs: [{ account_id: 1, asset_id: 3 }, { account_id: 1, asset_id: 6 }] }]);
});

test("a divisão entre metas guarda os percentuais antes, durante e depois da releitura", async ({ page }) => {
  await mockReserve(page);
  await page.route("**/api/goals", (route) => route.fulfill({ json: [
    { id: 1, title: "Reserva de emergência", unit: "BRL", state: "ativa", revision: 2 },
    { id: 2, title: "Curso", unit: "BRL", state: "ativa", revision: 1 },
  ] }));
  const writes: unknown[] = [];
  await page.route("**/api/goals/portfolio/allocation", (route) => { writes.push(route.request().postDataJSON()); return route.fulfill({ json: [] }); });
  const { reads, lose } = await openWithPendingImport(page);
  const region = reserveRegion(page);
  await region.getByRole("button", { name: "Escolher os investimentos da reserva" }).click();
  await region.getByRole("button", { name: "Dividir entre metas · B3 · Tesouro Selic", exact: true }).click();
  await region.getByRole("checkbox", { name: "Curso", exact: true }).check();
  const reserve = region.getByLabel("Parte desta meta (%) · Reserva de emergência", { exact: true });
  const course = region.getByLabel("Parte desta meta (%) · Curso", { exact: true });
  await reserve.fill("60");
  await course.fill("40");
  const kept = async () => {
    await expect(reserve).toHaveValue("60");
    await expect(course).toHaveValue("40");
    await expect(course).toBeFocused();
  };
  await lose();
  await expect.poll(() => reads.length).toBe(2);
  await expect(total(page)).toHaveCount(0);
  await kept();
  await reads[1](nextPortfolio());
  await expect(total(page)).toContainText("90.000,00");
  await kept();
  await region.getByRole("button", { name: "Salvar a divisão", exact: true }).click();
  await expect(region.getByText("Divisão salva.", { exact: true })).toBeVisible();
  expect(writes).toEqual([{ account_id: 1, asset_id: 3, removed: [], allocations: [
    { goal_id: 1, expected_revision: 2, fraction: "0.600000" }, { goal_id: 2, expected_revision: 1, fraction: "0.400000" },
  ] }]);
});

test("importação da DriveWealth sem resposta relê a carteira e a reserva sem perder o saldo digitado", async ({ page }) => {
  const server = await mockReserve(page);
  const { reads, lose } = await openWithPendingImport(page, "drivewealth");
  await expect(reserveRegion(page)).toContainText("38.400,00");
  await page.getByRole("button", { name: "Informar saldo", exact: true }).click();
  const balance = page.getByLabel("Saldo em dólar");
  await balance.fill("1.100,00");
  server.now = { ...RESERVE, guardado_cents: 3900000 };
  await lose();
  await expect.poll(() => reads.length).toBe(2);
  await expect(total(page)).toHaveCount(0);
  await reads[1](nextPortfolio());
  await expect(total(page)).toContainText("90.000,00");
  await expect(balance).toHaveValue("1.100,00");
  await expect(balance).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(reserveRegion(page)).toContainText("39.000,00");
  // O aviso espera na tela de importação, mesmo que a resposta tenha se perdido fora dela.
  await page.getByRole("link", { name: "Importar extrato mensal" }).click();
  await expect(page.getByRole("alert")).toContainText("Não foi possível confirmar a importação de extrato.pdf na conta Conta internacional do Inter (setembro de 2026)");
});

for (const [name, source] of [["da OKX", "okx"], ["da DriveWealth", "drivewealth"]] as const) {
  test(`importação ${name} confirmada com Investimentos aberta atualiza também a reserva`, async ({ page }, info) => {
    const server = await mockReserve(page);
    const { reads, succeed } = await openWithPendingImport(page, source);
    const region = reserveRegion(page);
    await expect(region).toContainText("38.400,00");
    await expect(region.getByText("Carregando a reserva…")).toHaveCount(0);
    server.now = { ...RESERVE, guardado_cents: 3900000 };
    await succeed();
    await expect(region).toContainText("39.000,00");
    await expect.poll(() => reads.length).toBe(2);
    await reads[1](nextPortfolio());
    await expect(total(page)).toContainText("90.000,00");
    await shot(page, info, `investimentos-reserva-${source}`, true);
  });

  test(`importação ${name} confirmada descarta a primeira leitura pedida antes dela`, async ({ page }) => {
    const reads = await mockReads(page, true);
    const confirms = await mockImport(page, source);
    const openInvestments = page.getByRole("link", { name: "Ver investimentos" });
    await page.goto(`/dinheiro/importar?origem=${source}`);
    await sendImport(page, source);
    await expect.poll(() => confirms.length).toBe(1);
    // A OKX sem confirmação e a DriveWealth importada oferecem a conferência em Investimentos, e a primeira leitura começa ali.
    await confirms[0].fulfill({ json: source === "okx" ? null : IMPORTED });
    await openInvestments.click();
    await expect(page.getByText(LOADING, { exact: true })).toBeVisible();
    await expect.poll(() => reads.length).toBe(1);
    await page.goBack();
    await sendImport(page, source);
    await expect.poll(() => confirms.length).toBe(2);
    await confirms[1].fulfill({ json: IMPORTED });
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(IMPORTS[source].done);
    await openInvestments.click();
    await expect.poll(() => reads.length).toBe(2);
    await reads[1](nextPortfolio());
    await expect(total(page)).toContainText("90.000,00");
    const late = page.waitForResponse("**/api/investments/overview*");
    await reads[0](portfolio());
    await (await late).finished();
    await expect(refresh(page)).toHaveAttribute("aria-disabled", "false");
    await expect(total(page)).toContainText("90.000,00");
  });
}
