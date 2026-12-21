// Dinheiro › Transferências (F-2). Banco descartável do e2e com dados sintéticos criados pela API: duas
// contas correntes marcadas pelo projeto e pela hora e um par de lançamentos de valor único, num mês de
// 2022 por caso e por projeto (ano que nenhum outro e2e usa), para o desktop e o celular não se cruzarem.
// As sugestões são globais: cada caso acha a sua pela marca. O vazio, a escolha entre faturas e o lote
// simulam as leituras; o pagamento com as duas pontas usa o POST real.
import AxeBuilder from "@axe-core/playwright";
// Falha HTTP vira console.error no navegador; os casos de 409 ficam fora do guard.
import { test as plain, type Locator, type Page, type TestInfo } from "@playwright/test";
import type { components } from "../src/api/types";
import { expect, test } from "./fixtures";

type S = components["schemas"];
const headers = { "X-TomorrowPath": "1" };
const nb = (text: string) => text.replaceAll("$ ", "$ ");
const press = (info: TestInfo, target: Locator) => (info.project.name === "celular" ? target.tap() : target.click());

async function call<T>(page: Page, method: "post" | "patch", url: string, data: unknown, status = method === "post" ? 201 : 200): Promise<T> {
  const response = await page.request[method](url, { headers, data });
  expect(response.status(), `${url} ${response.status() === status ? "" : await response.text()}`).toBe(status);
  return response.json();
}

interface Seed { base: { entradas: number; saidas: number }; tag: string; month: string; from: S["AccountOut"]; to: S["AccountOut"]; out: S["TransactionOut"]; incoming: S["TransactionOut"]; cents: number }

/** Duas contas e um par: saída numa, entrada na outra no dia seguinte, os dois para revisar. Uma compra
 *  comum de R$ 12,34 mantém a folha do Fechamento na tela depois que o par vira transferência. */
async function seed(page: Page, info: TestInfo, slot: number): Promise<Seed> {
  const month = `2022-${String(slot * 2 + (info.project.name === "celular" ? 2 : 1)).padStart(2, "0")}`;
  const tag = `${info.project.name}-${slot}-${Date.now().toString(36)}`;
  // Valor único por execução, para o par não casar com lançamento de outro caso.
  const cents = 9_000_000 + (Date.now() % 900_000) * 10 + slot * 2 + (info.project.name === "celular" ? 1 : 0);
  const account = (name: string) => call<S["AccountOut"]>(page, "post", "/api/money/accounts", { name: `${name} ${tag}`, kind: "corrente", opening_date: "2022-01-01" });
  const base = await monthFlow(page, month);
  const from = await account("Origem");
  const to = await account("Destino");
  const created = async (accountId: number, amount: number, day: string, description: string) =>
    (await call<S["TransactionCreated"]>(page, "post", "/api/money/transactions", {
      account_id: accountId, posted_on: `${month}-${day}`, amount_cents: amount, kind: amount < 0 ? "despesa" : "receita", description: `${description} ${tag}`,
    })).transaction;
  const out = await created(from.id, -cents, "10", "PIX ENVIADO");
  const incoming = await created(to.id, cents, "11", "PIX RECEBIDO");
  await created(from.id, -1234, "15", "PADARIA");
  return { base, tag, month, from, to, out, incoming, cents };
}

/** Entradas e saídas do mês (revisadas e para revisar), como a folha do Fechamento soma. */
async function monthFlow(page: Page, month: string) {
  const { flow } = await (await page.request.get(`/api/rituals/months/${month}`)).json() as S["MonthView"];
  return { entradas: flow.entradas_cents + flow.entradas_pendentes_cents, saidas: flow.saidas_cents + flow.saidas_pendentes_cents };
}

const money = (cents: number) => nb(`R$ ${Math.trunc(cents / 100).toLocaleString("pt-BR")},${String(cents % 100).padStart(2, "0")}`);

async function night(page: Page) {
  await page.addInitScript(() => localStorage.setItem("tp.theme", "dark"));
  await page.route("**/api/settings", async (route) => route.fulfill({ json: { ...await (await route.fetch()).json(), theme: "dark" } }));
}

async function layoutChecks(page: Page, info: TestInfo) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  if (info.project.name !== "celular") return;
  const small = await page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>("a[href], button, input, select, textarea, summary, [tabindex]:not([tabindex='-1'])")]
      .filter((el) => el.checkVisibility() && el.getClientRects().length > 0)
      .map((el) => ({ el, box: el.getBoundingClientRect() }))
      .filter(({ box }) => box.width < 44 || box.height < 44)
      .map(({ el, box }) => `${el.textContent?.trim() || el.className} ${Math.round(box.width)}x${Math.round(box.height)}`));
  expect(small).toEqual([]);
}

async function capture(page: Page, info: TestInfo, file: string, fullPage = true) {
  // Capturas do relatório em 1280 (desktop) e 390 (celular).
  if (info.project.name !== "celular") await page.setViewportSize({ width: 1280, height: 900 });
  await page.screenshot({ path: info.outputPath(file), fullPage });
}

/** O banco é o mesmo dos outros casos: sem isto, um extrato importado em outro teste aparece aqui. */
async function noStatement(page: Page) {
  await page.route("**/api/money/transfer-groups", (route) => route.fulfill({ json: [] }));
  await page.route("**/api/money/invoice-payments", (route) => route.fulfill({ json: [] }));
}

const pendingList = (page: Page) => page.locator("section[aria-labelledby=transfers-pending] .transfer-list > li");
const doneList = (page: Page) => page.locator("section[aria-labelledby=transfers-done] .transfer-list > li");

const axe = async (page: Page) => expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);

/** Entradas e Saídas da folha do Fechamento: o que já havia no mês, a compra comum e o par, se contar. */
async function expectFlow(page: Page, data: Seed, pair: boolean) {
  await page.goto(`/mes/${data.month}/fechamento`);
  const flow = page.locator(".closing-sheet__flow");
  const cents = pair ? data.cents : 0;
  await expect(flow).toContainText(`Entradas ${money(data.base.entradas + cents)}`);
  await expect(flow).toContainText(`Saídas ${money(data.base.saidas + 1234 + cents)}`);
}

test("Lançamentos avisa, a tela confirma o par fora das entradas e saídas, e desfazer devolve", async ({ page }, info) => {
  const data = await seed(page, info, 0);
  await expectFlow(page, data, true);

  await page.goto(`/dinheiro/lancamentos?mes=${data.month}`);
  const row = page.getByRole("row").filter({ hasText: `PIX ENVIADO ${data.tag}` });
  await expect(row).toContainText("Pode ser transferência entre contas suas");
  await press(info, row.getByRole("button", { name: `Revisar PIX ENVIADO ${data.tag}` }));
  const sheet = page.getByRole("dialog");
  await expect(sheet).toContainText("Este lançamento pode ser uma transferência entre contas suas.");
  await press(info, sheet.getByRole("link", { name: "Ver em Transferências" }));
  await expect(page).toHaveURL(/\/dinheiro\/transferencias$/);

  const item = pendingList(page).filter({ hasText: `PIX ENVIADO ${data.tag}` });
  await expect(item).toContainText(`De Origem ${data.tag} para Destino ${data.tag}`);
  await expect(item).toContainText(`10/${data.month.slice(5)} · PIX ENVIADO ${data.tag} · Origem ${data.tag}`);
  await expect(item).toContainText(`11/${data.month.slice(5)} · PIX RECEBIDO ${data.tag} · Destino ${data.tag}`);
  await expect(item).toContainText("Por que apareceu: Mesmo valor saiu de uma conta e entrou em outra com até 3 dias de diferença.");
  await expect(item.locator(".money-list__value")).toHaveText(money(data.cents));
  await expect(page.getByRole("link", { name: "Transferências", exact: true })).toHaveAttribute("aria-current", "page");
  await axe(page);
  await layoutChecks(page, info);
  await capture(page, info, "transferencias-sugestao.png");

  await press(info, item.getByRole("button", { name: `Confirmar transferência de ${money(data.cents)} de Origem ${data.tag} para Destino ${data.tag}` }));
  await expect(page.locator(".money-status")).toHaveText("Transferência confirmada. Os dois lançamentos saíram das entradas e das saídas do mês.");
  await expect(item).toHaveCount(0);
  await expect(page.locator("#transfers-pending")).toBeFocused();
  const done = doneList(page).filter({ hasText: `PIX ENVIADO ${data.tag}` });
  await expect(done).toContainText("Confirmada");
  await axe(page);
  await layoutChecks(page, info);
  await capture(page, info, "transferencias-confirmada.png");

  await expectFlow(page, data, false);

  await page.goto("/dinheiro/transferencias");
  await press(info, done.getByRole("button", { name: `Desfazer a transferência de ${money(data.cents)} de Origem ${data.tag} para Destino ${data.tag}` }));
  await expect(page.locator(".money-status")).toHaveText("Transferência desfeita. Os lançamentos voltaram para revisar.");
  await expect(page.locator("#transfers-done")).toBeFocused();
  await expect(pendingList(page).filter({ hasText: `PIX ENVIADO ${data.tag}` }).getByRole("button", { name: /^Confirmar/ })).toBeVisible();
  await expect(done).toHaveCount(0);
  await expectFlow(page, data, true);
});

plain("409: lançamento mudou ao confirmar e transferência mudou ao desfazer, a tela recarrega e avisa (Noite)", async ({ page }, info) => {
  const data = await seed(page, info, 1);
  await night(page);
  await page.goto("/dinheiro/transferencias");
  const item = pendingList(page).filter({ hasText: `PIX ENVIADO ${data.tag}` });
  await expect(item).toBeVisible();
  // Outra aba revisa a saída: a revisão que a tela tem fica velha.
  await call(page, "patch", `/api/money/transactions/${data.out.id}`, { expected_revision: data.out.revision, review_state: "revisado" });
  const confirm = item.getByRole("button", { name: /^Confirmar transferência/ });
  await press(info, confirm);
  await expect(item.getByRole("alert")).toHaveText("Um dos lançamentos mudou desde a última leitura. A lista foi recarregada: confira e tente de novo.");
  await axe(page);
  await layoutChecks(page, info);
  await capture(page, info, "transferencias-409-noite.png");
  await press(info, confirm);
  await expect(page.locator(".money-status")).toHaveText(/^Transferência confirmada/);

  const done = doneList(page).filter({ hasText: `PIX ENVIADO ${data.tag}` });
  await page.route("**/api/money/transfers/*", (route) => route.request().method() === "DELETE"
    ? route.fulfill({ status: 409, json: { code: "revision_conflict", message: "O registro mudou desde a última leitura." } })
    : route.continue());
  await press(info, done.getByRole("button", { name: /^Desfazer/ }));
  await expect(done.getByRole("alert")).toHaveText("A transferência mudou desde a última leitura. A lista foi recarregada: confira e tente de novo.");
  await page.unroute("**/api/money/transfers/*");
  await press(info, done.getByRole("button", { name: /^Desfazer/ }));
  await expect(page.locator(".money-status")).toHaveText(/^Transferência desfeita/);
});

test("vazio: sem sugestão e sem transferência confirmada", async ({ page }, info) => {
  await noStatement(page);
  await page.route("**/api/money/transfer-suggestions?*", (route) => route.fulfill({ json: [] }));
  await page.route("**/api/money/transfers?*", (route) => route.fulfill({ json: [] }));
  await page.goto("/dinheiro/transferencias");
  await expect(page.locator("h1")).toHaveText("Nenhuma transferência para confirmar.");
  await expect(page.getByRole("heading", { name: "Os pares aparecem aqui" })).toBeVisible();
  await expect(page.getByText("Quando o mesmo valor sai de uma conta sua e entra em outra, você confere e confirma a transferência.")).toBeVisible();
  await expect(page.getByRole("link", { name: "Ver lançamentos" })).toBeVisible();
  await axe(page);
  await layoutChecks(page, info);
  await capture(page, info, "transferencias-vazio.png");
});

test("pagamento de fatura com duas faturas candidatas pede a escolha e manda a fatura escolhida", async ({ page }, info) => {
  const [corrente, cartao] = [901, 902];
  const accounts = [
    { id: corrente, name: "Conta sintética", institution: null, kind: "corrente", currency: "BRL", custodian: null, opening_balance_cents: 0, opening_date: "2026-01-01", closing_day: null, due_day: null, archived_at: null, balance_cents: 0, balance_as_of: "2026-10-24", revision: 1 },
    { id: cartao, name: "Cartão sintético", institution: null, kind: "cartao", currency: "BRL", custodian: null, opening_balance_cents: 0, opening_date: "2026-01-01", closing_day: 24, due_day: 1, archived_at: null, balance_cents: 0, balance_as_of: "2026-10-24", revision: 1 },
  ];
  const leg = { id: 7001, account_id: corrente, posted_on: "2026-11-01", competence_month: "2026-11", amount_cents: -431280, description_original: "PAGAMENTO DE FATURA", revision: 4 };
  const invoice = (id: number, month: string, due: string, total: number) => ({ id, competence_month: month, due_on: due, informed_total_cents: total });
  await page.route("**/api/money/accounts", (route) => route.fulfill({ json: accounts }));
  await page.route("**/api/money/transfer-suggestions?*", (route) => route.fulfill({ json: [{
    from_account_id: corrente, to_account_id: cartao, amount_cents: 431280, out_transaction_id: 7001, in_transaction_id: null, reason: "pagamento_fatura", out_leg: leg, in_leg: null,
    ambiguous: false, invoice_candidates: [invoice(31, "2026-10", "2026-11-01", 431280), invoice(32, "2026-11", "2026-12-01", 120000)],
  }] }));
  await page.route("**/api/money/transfers?*", (route) => route.fulfill({ json: [] }));
  let sent: unknown = null;
  await page.route("**/api/money/transfers", (route) => { sent = route.request().postDataJSON(); return route.fulfill({ status: 201, json: {} }); });
  await page.goto("/dinheiro/transferencias");
  const item = pendingList(page).first();
  await expect(item).toContainText(nb("Qual fatura este pagamento quita? Pago agora: R$ 4.312,80."));
  await expect(item).toContainText(nb("Fatura de outubro · vence 01/11 · total R$ 4.312,80"));
  // Sem lote, a tela não tem primário: a ação da linha é secundária e vem depois da escolha.
  await expect(page.locator("main .button--primary:visible")).toHaveCount(0);
  const legend = await item.locator("legend").boundingBox();
  const button = await item.getByRole("button", { name: /^Confirmar pagamento/ }).boundingBox();
  expect(button!.y).toBeGreaterThan(legend!.y);
  await press(info, item.getByRole("button", { name: /^Confirmar pagamento/ }));
  await expect(item.getByRole("alert")).toHaveText("Escolha a fatura antes de confirmar.");
  expect(sent).toBeNull();
  await axe(page);
  await layoutChecks(page, info);
  await capture(page, info, "transferencias-fatura.png");
  await press(info, item.getByRole("radio", { name: /^Fatura de outubro/ }));
  await press(info, item.getByRole("button", { name: /^Confirmar pagamento da fatura de outubro: / }));
  await expect.poll(() => sent).toMatchObject({ kind: "pagamento_fatura", invoice_id: 31, leg_revisions: { "7001": 4 }, out_transaction_id: 7001 });
});

/** Contas e pontas sintéticas para os casos simulados do lote. As sugestões do banco do e2e são globais;
 *  confirmar em lote de verdade pegaria pares de outros casos, então o lote roda sobre leituras simuladas
 *  e conta os POSTs. O POST real está no primeiro caso e no pytest. */
function batchData() {
  const account = (id: number, name: string) => ({ id, name, institution: null, kind: "corrente", currency: "BRL", custodian: null, opening_balance_cents: 0,
    opening_date: "2026-01-01", closing_day: null, due_day: null, archived_at: null, balance_cents: 0, balance_as_of: "2026-10-24", revision: 1 });
  const leg = (id: number, accountId: number, cents: number, day: string, description: string) => ({ id, account_id: accountId,
    posted_on: `2026-10-${day}`, competence_month: "2026-10", amount_cents: cents, description_original: description, revision: 2 });
  const pair = (out: number, cents: number, outDay: string, inDay: string) => ({ from_account_id: 801, to_account_id: 802, amount_cents: cents,
    out_transaction_id: out, in_transaction_id: out + 1, reason: "par", out_leg: leg(out, 801, -cents, outDay, `PIX ENVIADO ${out}`), in_leg: leg(out + 1, 802, cents, inDay, `PIX RECEBIDO ${out}`),
    ambiguous: false, invoice_candidates: [] });
  return {
    pair,
    accounts: [account(801, "Conta A sintética"), account(802, "Conta B sintética")],
    // Dois que entram no lote (mesmo dia e dia seguinte) e um com 3 dias, que fica fora.
    suggestions: [pair(8001, 150000, "10", "10"), pair(8003, 25050, "12", "13"), pair(8005, 9900, "14", "17")],
  };
}

async function mockBatch(page: Page, postStatus: (call: number) => number) {
  const data = batchData();
  const posts: unknown[] = [];
  await page.route("**/api/money/accounts", (route) => route.fulfill({ json: data.accounts }));
  await page.route("**/api/money/transfer-suggestions?*", (route) => route.fulfill({ json: data.suggestions }));
  await page.route("**/api/money/transfers?*", (route) => route.fulfill({ json: [] }));
  await page.route("**/api/money/transfers", (route) => {
    posts.push(route.request().postDataJSON());
    const status = postStatus(posts.length);
    return route.fulfill(status === 201 ? { status, json: {} } : { status, json: { code: "transfer_taken", message: "A ponta já pertence a uma transferência." } });
  });
  return posts;
}

test("lote: prévia com a lista e o total, confirma um por um e fecha", async ({ page }, info) => {
  const posts = await mockBatch(page, () => 201);
  await page.goto("/dinheiro/transferencias");
  const box = page.locator(".transfer-batch");
  await expect(box).toContainText(nb("2 pares com o mesmo valor, entre contas suas e com até 1 dia de diferença, somando R$ 1.750,50."));
  // Com lote, ele é o único primário da tela; cada sugestão fica com a ação secundária.
  await expect(page.locator("main .button--primary:visible")).toHaveCount(1);
  await expect(box.locator(".button--primary")).toHaveText("Confirmar os 2 pares de uma vez");
  await press(info, box.getByRole("button", { name: "Confirmar os 2 pares de uma vez" }));
  const sheet = page.getByRole("dialog");
  await expect(sheet.getByRole("heading", { name: "Confirmar os 2 pares de uma vez" })).toBeFocused();
  await expect(sheet).toContainText(nb("Total: R$ 1.750,50."));
  const listed = sheet.getByRole("list", { name: "2 pares que serão confirmados" }).getByRole("listitem");
  await expect(listed).toHaveCount(2);
  await expect(listed.first()).toContainText("De Conta A sintética para Conta B sintética");
  await expect(sheet).not.toContainText("PIX ENVIADO 8005");
  await axe(page);
  await layoutChecks(page, info);
  await capture(page, info, "transferencias-lote.png");
  expect(posts).toEqual([]);
  await press(info, sheet.getByRole("button", { name: "Confirmar os 2", exact: true }));
  await expect(sheet).toHaveCount(0);
  await expect(page.locator(".money-status").first()).toHaveText("2 transferências confirmadas. Os lançamentos saíram das entradas e das saídas do mês.");
  await expect(page.locator("#transfers-pending")).toBeFocused();
  expect(posts).toEqual([
    expect.objectContaining({ out_transaction_id: 8001, in_transaction_id: 8002, kind: "propria", leg_revisions: { "8001": 2, "8002": 2 } }),
    expect.objectContaining({ out_transaction_id: 8003, in_transaction_id: 8004, kind: "propria" }),
  ]);
});

plain("lote para no primeiro erro e diz quantas entraram", async ({ page }, info) => {
  const posts = await mockBatch(page, (call) => (call === 1 ? 201 : 409));
  await page.goto("/dinheiro/transferencias");
  await press(info, page.getByRole("button", { name: "Confirmar os 2 pares de uma vez" }));
  const sheet = page.getByRole("dialog");
  await press(info, sheet.getByRole("button", { name: "Confirmar os 2", exact: true }));
  await expect(sheet.getByRole("alert")).toHaveText(nb("1 de 2 confirmada. A de R$ 250,50, de Conta A sintética para Conta B sintética, não entrou. Um dos lançamentos já está em outra transferência. A lista foi recarregada."));
  await expect(sheet.getByRole("button", { name: "Confirmar os 2", exact: true })).toHaveCount(0);
  expect(posts).toHaveLength(2);
  await axe(page);
  await press(info, sheet.getByRole("button", { name: "Fechar" }));
  await expect(sheet).toHaveCount(0);
  await expect(page.locator(".money-status").first()).toContainText("1 de 2 confirmada.");
});

plain("mostra cada moeda no lote, na fatura, no extrato e no histórico", async ({ page, context, baseURL }, info) => {
  const origin = new URL(baseURL!).origin;
  await context.route("**/*", (route) => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
  const data = batchData();
  const [brlFrom, brlTo] = data.accounts;
  const usdFrom = { ...brlFrom, id: 803, name: "Conta em dólar", currency: "USD" };
  const usdTo = { ...usdFrom, id: 804, name: "Reserva em dólar" };
  const usdCard = { ...usdFrom, id: 805, name: "Cartão em dólar", kind: "cartao" };
  const usdInvestment = { ...usdFrom, id: 806, name: "Investimento em dólar", kind: "investimento" };
  const brlCard = { ...brlFrom, id: 807, name: "Cartão em reais", kind: "cartao" };
  const brlInvestment = { ...brlFrom, id: 808, name: "Investimento em reais", kind: "investimento" };
  const brl = data.pair(8101, 10000, "10", "10");
  const usdSeed = data.pair(8103, 2000, "10", "11");
  const usd = { ...usdSeed, from_account_id: usdFrom.id, to_account_id: usdTo.id,
    out_leg: { ...usdSeed.out_leg, account_id: usdFrom.id }, in_leg: { ...usdSeed.in_leg, account_id: usdTo.id } };
  const foreign = data.pair(8105, 30000, "12", "12");
  const invoice = { id: 85, competence_month: "2026-10", due_on: "2026-11-01", informed_total_cents: 35000 };
  const payment = { ...foreign, from_account_id: usdFrom.id, to_account_id: usdCard.id, reason: "pagamento_fatura",
    out_leg: { ...foreign.out_leg, account_id: usdFrom.id, description_original: "FATURA EM DÓLAR" },
    in_transaction_id: null, in_leg: null, invoice_candidates: [invoice] };
  const wrongPayment = { ...payment, from_account_id: brlFrom.id, out_transaction_id: 8107,
    out_leg: { ...foreign.out_leg, id: 8107, description_original: "PAGAMENTO EM REAIS" } };
  const remittance = { ...brl, to_account_id: usdInvestment.id, reason: "investimento", out_transaction_id: 8109,
    out_leg: { ...brl.out_leg, id: 8109, description_original: "REMESSA INTERNACIONAL SINTÉTICA" }, in_transaction_id: null, in_leg: null, ambiguous: true };
  const localRemittance = { ...remittance, to_account_id: brlInvestment.id };
  const legacy = { ...usd, id: 71, revision: 3, kind: "propria", state: "confirmada", invoice_id: null, to_account_id: brlTo.id,
    out_leg: { ...usd.out_leg, description_original: "SAÍDA ANTIGA" }, in_leg: { ...brl.in_leg, description_original: "ENTRADA ANTIGA" } };
  const unknown = { ...legacy, id: 72, from_account_id: 999, out_leg: { ...legacy.out_leg, account_id: 999, description_original: "CONTA AUSENTE" }, in_leg: null };
  const statementLeg = { ...brl.out_leg, id: 8111, description_original: "PIX SINTÉTICO", pair_account_ids: [] };
  const statementBill = { account_id: brlCard.id, competence_month: "2026-10", invoice_id: 87, due_on: "2026-11-01",
    remaining_cents: 10000, total_cents: 15000, missing_cents: 400 };
  const posts: unknown[] = [];
  let undone = "";

  await page.route("**/api/money/accounts", (route) => route.fulfill({ json: [brlFrom, brlTo, usdFrom, usdTo, usdCard, usdInvestment, brlCard, brlInvestment] }));
  await page.route("**/api/money/transfer-suggestions?*", (route) => route.fulfill({ json: posts.length === 3
    ? [brl, usd, payment, wrongPayment] : [brl, usd, payment, wrongPayment, remittance, localRemittance] }));
  await page.route("**/api/money/transfers?*", (route) => route.fulfill({ json: undone ? [unknown] : [legacy, unknown] }));
  await page.route(/\/api\/money\/transfers\/71\?expected_revision=3$/, (route) => {
    undone = route.request().method();
    return route.fulfill({ status: 204 });
  });
  await page.route("**/api/money/transfer-groups", (route) => route.fulfill({ json: [
    { account_id: brlFrom.id, reason: "propria", party: "Pix em reais", target_kinds: ["corrente"], in_cents: 0, out_cents: 10000, legs: [statementLeg] },
  ] }));
  await page.route("**/api/money/invoice-payments", (route) => route.fulfill({ json: [
    { leg: { ...statementLeg, id: 8113, description_original: "PAGAMENTO DO EXTRATO" }, counts_as_expense: true, certain: false,
      candidates: [statementBill, { ...statementBill, account_id: usdCard.id, invoice_id: 88 }] },
  ] }));
  await page.route("**/api/money/transfers", (route) => {
    posts.push(route.request().postDataJSON());
    return route.fulfill(posts.length === 2 ? { status: 409, json: { code: "transfer_taken", message: "A ponta já pertence a uma transferência." } }
      : { status: 201, json: {} });
  });
  await page.goto("/dinheiro/transferencias");
  const box = page.locator(".transfer-batch");
  await expect(box).toContainText(nb("somando R$ 100,00 e US$ 20,00."));
  const bill = pendingList(page).filter({ hasText: "FATURA EM DÓLAR" });
  await expect(bill.locator(".transfer-invoice")).toHaveText(nb("Pagamento da fatura de outubro · vence 01/11 · total US$ 350,00. Pago agora: US$ 300,00."));
  await expect(bill.getByRole("button", { name: nb("Confirmar pagamento da fatura de outubro: US$ 300,00, de Conta em dólar para Cartão em dólar") })).toBeVisible();
  const blocked = pendingList(page).filter({ hasText: "PAGAMENTO EM REAIS" });
  await expect(blocked).toContainText("As contas desta sugestão estão em moedas diferentes.");
  await expect(blocked.getByRole("button")).toHaveCount(0);

  const statement = page.getByRole("region", { name: "Pagamentos de fatura" });
  const picker = statement.getByLabel("Fatura que ele quita");
  await expect(picker.getByRole("option")).toHaveCount(2);
  await expect(picker.getByRole("option", { name: /Cartão em dólar/ })).toHaveCount(0);
  await picker.selectOption(`${brlCard.id}-2026-10`);
  await expect(statement).toContainText(nb("Faltam R$ 4,00 em compras nesta fatura."));
  await press(info, page.getByRole("button", { name: "Conferir Pix em reais" }));
  const sheet = page.getByRole("dialog");
  await expect(sheet.getByRole("option")).toHaveCount(2);
  await expect(sheet.getByRole("option", { name: brlTo.name })).toBeAttached();
  await expect(sheet.getByRole("checkbox")).toHaveAccessibleName(nb("10/10 · PIX SINTÉTICO · saiu R$ 100,00"));
  await press(info, sheet.getByRole("button", { name: "Fechar" }));

  const history = doneList(page).filter({ hasText: "SAÍDA ANTIGA" });
  const legacyAmount = nb("Saída US$ 20,00 · Entrada R$ 100,00");
  await expect(history).toContainText(legacyAmount);
  await expect(doneList(page).filter({ hasText: "CONTA AUSENTE" })).toContainText("Moeda não disponível");
  const undo = history.getByRole("button", { name: `Desfazer a transferência de ${legacyAmount} de ${usdFrom.name} para ${brlTo.name}` });
  await expect(undo).toBeVisible();
  await layoutChecks(page, info);
  await capture(page, info, "transferencias-moedas.png");
  await press(info, undo);
  await expect(history).toHaveCount(0);
  expect(undone).toBe("DELETE");

  await press(info, box.getByRole("button", { name: "Confirmar os 2 pares de uma vez" }));
  await expect(sheet).toContainText(nb("Total: R$ 100,00 e US$ 20,00."));
  const pairs = sheet.getByRole("list", { name: "2 pares que serão confirmados" }).getByRole("listitem");
  await expect(pairs.nth(0)).toContainText(nb("R$ 100,00"));
  await expect(pairs.nth(1)).toContainText(nb("US$ 20,00"));
  await layoutChecks(page, info);
  await axe(page);
  await capture(page, info, "transferencias-lote-em-duas-moedas.png", false);
  await press(info, sheet.getByRole("button", { name: "Confirmar os 2", exact: true }));
  await expect(sheet.getByRole("alert")).toContainText(nb("1 de 2 confirmada. A de US$ 20,00, de Conta em dólar para Reserva em dólar, não entrou."));
  await capture(page, info, "transferencias-lote-erro-em-dolar.png", false);
  await press(info, sheet.getByRole("button", { name: "Fechar" }));
  const remittanceRows = pendingList(page).filter({ hasText: "REMESSA INTERNACIONAL SINTÉTICA" });
  const localName = nb(`Confirmar transferência de R$ 100,00 de ${brlFrom.name} para ${brlInvestment.name} (BRL)`);
  const abroadName = nb(`Confirmar transferência de R$ 100,00 de ${brlFrom.name} para ${usdInvestment.name} (USD)`);
  await expect(remittanceRows.getByRole("button", { name: localName })).toBeVisible();
  await expect(remittanceRows.getByRole("button", { name: abroadName })).toBeVisible();
  const abroad = info.project.name === "celular";
  await press(info, remittanceRows.getByRole("button", { name: abroad ? abroadName : localName }));
  await expect.poll(() => posts).toEqual([
    expect.objectContaining({ from_account_id: brlFrom.id, to_account_id: brlTo.id, amount_cents: 10000 }),
    expect.objectContaining({ from_account_id: usdFrom.id, to_account_id: usdTo.id, amount_cents: 2000 }),
    expect.objectContaining({ to_account_id: abroad ? usdInvestment.id : brlInvestment.id, amount_cents: 10000,
      out_transaction_id: 8109, in_transaction_id: null, leg_revisions: { "8109": 2 } }),
  ]);
  await expect(remittanceRows).toHaveCount(0);
});

test("grupo com subtotal nulo soma as pontas sem arredondar e mantém seus IDs", async ({ page }, info) => {
  const { accounts, suggestions } = batchData();
  const [from, target] = accounts;
  const seed = suggestions[0].out_leg;
  const legs = [
    { ...seed, id: 8201, amount_cents: -Number.MAX_SAFE_INTEGER, description_original: "DÉBITO GRANDE" },
    { ...seed, id: 8202, amount_cents: -2, description_original: "DÉBITO DE DOIS CENTAVOS" },
    { ...seed, id: 8203, amount_cents: 5, description_original: "CRÉDITO DE CINCO CENTAVOS" },
  ];
  const group = { account_id: from.id, reason: "propria", party: "Pix sintético", target_kinds: ["corrente"], in_cents: 5, out_cents: null, legs };
  const total = nb("saiu R$ 90.071.992.547.409,93 · entrou R$ 0,05");
  let sent: unknown;
  await page.route("**/api/money/accounts", (route) => route.fulfill({ json: accounts }));
  await page.route("**/api/money/transfer-suggestions?*", (route) => route.fulfill({ json: [] }));
  await page.route("**/api/money/transfers?*", (route) => route.fulfill({ json: [] }));
  await page.route("**/api/money/invoice-payments", (route) => route.fulfill({ json: [] }));
  await page.route("**/api/money/transfer-groups", (route) => route.fulfill({ json: sent ? [] : [group] }));
  await page.route("**/api/money/transfer-groups/confirm", (route) => {
    sent = route.request().postDataJSON();
    return route.fulfill({ json: legs.map(({ id }) => ({ id, expected_revision: 1 })) });
  });
  await page.goto("/dinheiro/transferencias");
  const groupRow = page.getByRole("region", { name: "Do extrato da conta" });
  await expect(groupRow).toContainText(total);
  await press(info, groupRow.getByRole("button", { name: "Conferir Pix sintético" }));
  const sheet = page.getByRole("dialog");
  await expect(sheet).toContainText(total);
  const smallDebit = sheet.getByRole("checkbox", { name: /DÉBITO DE DOIS CENTAVOS.*0,02/ });
  await expect(sheet.getByRole("checkbox", { name: /DÉBITO GRANDE.*90\.071\.992\.547\.409,91/ })).toBeChecked();
  await press(info, smallDebit);
  await expect(sheet).toContainText(nb("saiu R$ 90.071.992.547.409,91 · entrou R$ 0,05"));
  await press(info, smallDebit);
  await expect(sheet).toContainText(total);
  await layoutChecks(page, info);
  await press(info, sheet.getByRole("button", { name: "Confirmar 3 transferências" }));
  await expect.poll(() => sent).toEqual({ other_account_id: target.id,
    legs: legs.map(({ id, revision }) => ({ transaction_id: id, expected_revision: revision })) });
  await expect(groupRow).toHaveCount(0);
});

test("pagamento com as duas pontas, da corrente para o cartão, pede a fatura e quita a fatura", async ({ page }, info) => {
  // Regressão da revisão de código (achado 1): esse par vinha como "par" e confirmava sem fatura.
  const month = info.project.name === "celular" ? "2022-06" : "2022-05";
  const name = `Confirmar pagamento da fatura de ${month === "2022-05" ? "maio" : "junho"}`;
  const tag = `${info.project.name}-fatura-${Date.now().toString(36)}`;
  const cents = 8_000_000 + (Date.now() % 900_000) * 10 + (info.project.name === "celular" ? 1 : 0);
  const corrente = await call<S["AccountOut"]>(page, "post", "/api/money/accounts", { name: `Corrente ${tag}`, kind: "corrente", opening_date: "2022-01-01" });
  const cartao = await call<S["AccountOut"]>(page, "post", "/api/money/accounts", { name: `Cartão ${tag}`, kind: "cartao", opening_date: "2022-01-01", closing_day: 24, due_day: 1 });
  const bill = await call<S["InvoiceOut"]>(page, "post", "/api/money/invoices", { account_id: cartao.id, competence_month: month, informed_total_cents: cents });
  const created = async (accountId: number, amount: number, description: string) =>
    (await call<S["TransactionCreated"]>(page, "post", "/api/money/transactions", {
      account_id: accountId, posted_on: `${month}-20`, amount_cents: amount, kind: amount < 0 ? "despesa" : "receita", description: `${description} ${tag}`,
    })).transaction;
  await created(corrente.id, -cents, "PAGAMENTO DE FATURA");
  await created(cartao.id, cents, "PAGAMENTO RECEBIDO");

  await page.goto("/dinheiro/transferencias");
  const item = pendingList(page).filter({ hasText: `PAGAMENTO DE FATURA ${tag}` });
  await expect(item).toHaveCount(1);
  await expect(item).toContainText(`PAGAMENTO RECEBIDO ${tag}`);
  await expect(item).toContainText("Por que apareceu: Parece o pagamento da fatura do cartão.");
  await expect(item.locator(".transfer-invoice")).toContainText(`Pagamento da fatura de ${month === "2022-05" ? "maio" : "junho"}`);
  const confirm = item.getByRole("button", { name: new RegExp(`^${name}: `) });
  await expect(confirm).toHaveText(name);
  await axe(page);
  await layoutChecks(page, info);
  await capture(page, info, "transferencias-pagamento-duas-pontas.png");
  await press(info, confirm);
  await expect(page.locator(".money-status")).toHaveText(/^Transferência confirmada/);
  await expect(item).toHaveCount(0);
  const paid = await (await page.request.get(`/api/money/invoices/${bill.id}`)).json() as S["InvoiceOut"];
  expect([paid.paid_cents, paid.payment_status]).toEqual([cents, "paga"]);
  await expect(doneList(page).filter({ hasText: `PAGAMENTO DE FATURA ${tag}` })).toContainText("Pagamento de fatura");
});

test("fronteira da paginação: par ambíguo fica fora do lote sem a rival na página, e a prévia grande rola pelo teclado", async ({ page }, info) => {
  // Regressão das revisões (código, achado 2; tela, M1): 499 pares únicos e um cuja outra candidata só
  // vem na página seguinte. O backend marca o par como ambíguo antes de paginar.
  const data = batchData();
  await noStatement(page);
  const first = [...Array.from({ length: 499 }, (_, n) => data.pair(8000 + n * 2, 10_000 + n, "10", "10")),
    { ...data.pair(9998, 50_000, "10", "10"), ambiguous: true }];
  const base = data.pair(9998, 50_000, "10", "11");
  const rival = { ...base, in_transaction_id: 9997, in_leg: { ...base.in_leg, id: 9997 }, ambiguous: true };
  await page.route("**/api/money/accounts", (route) => route.fulfill({ json: data.accounts }));
  await page.route("**/api/money/transfer-suggestions?*", (route) =>
    route.fulfill({ json: new URL(route.request().url()).searchParams.get("offset") === "0" ? first : [rival] }));
  await page.route("**/api/money/transfers?*", (route) => route.fulfill({ json: [] }));
  await page.goto("/dinheiro/transferencias");
  const box = page.locator(".transfer-batch");
  await expect(page.locator("h1")).toHaveText("500 ou mais transferências para confirmar.");
  await expect(box).toContainText("499 pares com o mesmo valor");
  await press(info, box.getByRole("button", { name: "Confirmar os 499 pares de uma vez" }));
  const sheet = page.getByRole("dialog");
  const listed = sheet.getByRole("list", { name: "499 pares que serão confirmados" });
  await expect(listed.getByRole("listitem")).toHaveCount(499);
  await expect(listed).not.toContainText("PIX ENVIADO 9998");
  expect(await listed.evaluate((el) => el.scrollHeight > el.clientHeight)).toBe(true);
  await listed.focus();
  await page.keyboard.press("End");
  await expect.poll(() => listed.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
  await axe(page);
  await layoutChecks(page, info);
  // A lista tem 500 linhas: a captura fica na folha, sem a página inteira.
  await capture(page, info, "transferencias-lote-grande.png", false);
  await page.keyboard.press("Escape");
  await expect(sheet).toHaveCount(0);
  await press(info, page.getByRole("button", { name: "Ver mais sugestões" }));
  await expect(pendingList(page)).toHaveCount(501);
  await expect(box).toContainText("499 pares com o mesmo valor");
});
