import { createHash } from "node:crypto";
import path from "node:path";
import type { Page, TestInfo } from "@playwright/test";
import type { components } from "../src/api/types";
import { accounts, b3Preview, okxPreview } from "./dinheiro-data";
import { expect, test } from "./fixtures";
import { investmentSettings, portfolio } from "./investimentos-data";

type Preview = components["schemas"]["InvestmentImportPreview"];
type Movement = Preview["movements"][number];

const EMPTY = "O arquivo não trouxe nada para importar.";
const CRYPTO = "Depósitos e saques em cripto ou outra moeda mudam a quantidade, mas não contam no guardado, mesmo com valor em reais.";
const FEE = "Taxa negativa foi cobrada e positiva foi devolvida. Para saber se o valor em reais já inclui a taxa, confira a ordem no histórico da OKX.";
const TRADING_SCOPE = "Cada ordem já inclui as partes importadas antes nesta conta, e as ordens fora deste arquivo não aparecem aqui.";
const FUNDING_SCOPE = "Cada rendimento diário já inclui as partes importadas antes nesta conta, e os registros fora deste arquivo não aparecem aqui.";
const CONFLICT = "O mesmo registro da OKX aparece com dados diferentes, neste arquivo ou em uma importação anterior desta conta. Nada foi gravado. Baixe o CSV de novo na OKX ou escolha outro arquivo.";
const MISSING = "Há movimentos sem valor em reais no arquivo. O TomorrowPath não estima esse valor.";

// Com OKX_HUB_SHOTS, as capturas ficam numa pasta só para revisão; sem ela, vão para a saída do Playwright.
const shot = (page: Page, info: TestInfo, name: string) => page.screenshot({
  path: process.env.OKX_HUB_SHOTS ? path.join(process.env.OKX_HUB_SHOTS, name) : info.outputPath(name), fullPage: true,
});

// Mesmos valores que o leitor devolve para as fixtures sintéticas de tests/fixtures/investimentos/okx.
const movement = (symbol: string, extra: Partial<Movement>): Movement => ({
  ...okxPreview.movements[0], asset: { ...okxPreview.movements[0].asset!, name: symbol, symbol }, kind: "conversao", brl_quality: "medido", ...extra,
});

async function openPreview(page: Page, extra: Partial<Preview>) {
  await page.route("**/api/settings", (route) => route.fulfill({ json: investmentSettings }));
  await page.route("**/api/money/accounts", (route) => route.fulfill({ json: accounts }));
  await page.route("**/api/investments/imports/okx/preview?**", (route) => route.fulfill({ json: { ...okxPreview, internal_transfer_count: undefined, warnings: [], ...extra } }));
  await page.goto("/dinheiro/importar?origem=okx");
  await page.getByLabel("Arquivo CSV").setInputFiles({ name: "okx.csv", mimeType: "text/csv", buffer: Buffer.from("arquivo sintético") });
  await page.getByRole("button", { name: "Ver a prévia" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("no arquivo da OKX.");
}

// Como em dinheiro.spec: o erro chega ao fetch da página sem virar console.error, que o guard das fixtures reprova.
async function mockStatus(page: Page) {
  await page.addInitScript(() => {
    const original = window.fetch.bind(window);
    window.fetch = async (input, init) => {
      const response = await original(input, init);
      const status = response.headers.get("x-mock-status");
      // O pedido chegou à rota simulada, e só a resposta se perde: o fetch rejeita como numa conexão cortada.
      if (status === "perdida") throw new TypeError("Failed to fetch");
      return status ? new Response(await response.text(), { status: Number(status), headers: { "content-type": "application/json" } }) : response;
    };
  });
}
const refused = (code: string, message: string) => ({ headers: { "x-mock-status": "409" }, json: { code, message } });

test("Trading mostra a taxa com sinal ao lado do valor, sem descontar de novo", async ({ page }) => {
  await openPreview(page, { source: "trading", movements: [
    movement("BTC", { quantity: "0.000999", amount_cents: 59940, fee_cents: -60 }),
    movement("ETH", { quantity: "0.05", amount_cents: 100000, fee_cents: 0 }),
    movement("SOL", { quantity: "1", amount_cents: 80000, fee_cents: null }),
    movement("XYZ", { quantity: "2", amount_cents: 5010, fee_cents: 10 }),
  ] });
  const table = page.getByRole("table", { name: "Movimentos" });
  await expect(table.getByRole("columnheader")).toHaveText(["Data", "Tipo", "Investimento", "Quantidade", "Valor em reais", "Taxa em reais"]);
  const cells = (row: number) => table.getByRole("row").nth(row).getByRole("cell");
  await expect(cells(1).nth(4)).toHaveText("R$ 599,40");
  await expect(cells(1).nth(5)).toHaveText("−R$ 0,60");
  await expect(cells(2).nth(5)).toHaveText("R$ 0,00");
  await expect(cells(3).nth(5)).toHaveText("Não informada");
  await expect(cells(4).nth(5)).toHaveText("+R$ 0,10");
  await expect(page.getByText(FEE, { exact: true })).toBeVisible();
  await expect(page.getByText(TRADING_SCOPE, { exact: true })).toBeVisible();
  await expect(page.getByText(FUNDING_SCOPE)).toHaveCount(0);
});

test("Funding não mostra taxa e conta as transferências internas fora da lista", async ({ page }) => {
  await openPreview(page, { internal_transfer_count: 2 });
  await expect(page.getByRole("columnheader", { name: "Taxa em reais" })).toHaveCount(0);
  await expect(page.getByText(FEE)).toHaveCount(0);
  await expect(page.getByText(FUNDING_SCOPE, { exact: true })).toBeVisible();
  await expect(page.getByText(TRADING_SCOPE)).toHaveCount(0);
  await expect(page.getByText("2 transferências internas ficaram fora da lista. O saldo só mudou de lugar dentro da OKX.", { exact: true })).toBeVisible();
});

test("arquivo só com transferência interna explica a lista vazia uma vez", async ({ page }) => {
  await openPreview(page, { movements: [], internal_transfer_count: 1 });
  await expect(page.getByText("1 transferência interna ficou fora da lista. O saldo só mudou de lugar dentro da OKX.", { exact: true })).toBeVisible();
  await expect(page.getByText(EMPTY)).toHaveCount(0);
});

for (const [name, extra] of [["zero", { internal_transfer_count: 0 }], ["ausente", {}]] as const) {
  test(`contagem de transferências ${name} mantém o aviso de lista vazia`, async ({ page }) => {
    await openPreview(page, { movements: [], ...extra });
    await expect(page.getByText(EMPTY, { exact: true })).toBeVisible();
    await expect(page.getByText(/transferências? internas?/)).toHaveCount(0);
  });
}

test("depósito em cripto com valor em reais não é descrito como sem valor", async ({ page }) => {
  await openPreview(page, { warnings: ["entrada sem valor em reais"], movements: [movement("ETH", { kind: "evento", quantity: "0.25", amount_cents: 410000 })] });
  await expect(page.getByRole("table", { name: "Movimentos" })).toContainText("R$ 4.100,00");
  await expect(page.getByRole("list", { name: "Avisos da leitura" }).getByRole("listitem")).toHaveText([CRYPTO]);
  await expect(page.getByText(/sem valor em reais/i)).toHaveCount(0);
  // Depósito entra pelo próprio registro: não há soma de partes para explicar.
  await expect(page.getByText(/partes importadas antes/)).toHaveCount(0);
});

test("os dois avisos da OKX aparecem com textos próprios", async ({ page }) => {
  await openPreview(page, { warnings: ["amount_brl_missing", "entrada sem valor em reais"] });
  await expect(page.getByRole("list", { name: "Avisos da leitura" }).getByRole("listitem")).toHaveText([MISSING, CRYPTO]);
});

test("prévia desatualizada volta ao arquivo e uma nova prévia permite importar", async ({ page }, info) => {
  await mockStatus(page);
  const hashes: string[] = [];
  await page.route("**/api/investments/imports/okx/confirm?**", (route) => {
    hashes.push(new URL(route.request().url()).searchParams.get("preview_sha256")!);
    return route.fulfill(hashes.length === 1
      ? refused("investment_preview_changed", "O arquivo ou os dados mudaram. Confira uma nova prévia.")
      : { json: { source: "trading", movements: 1, warnings: [] } });
  });
  await openPreview(page, { source: "trading", movements: [movement("BTC", { quantity: "0.000999", amount_cents: 59940, fee_cents: -60 })] });
  await page.route("**/api/investments/imports/okx/preview?**", (route) => route.fulfill({ json: {
    ...okxPreview, source: "trading", warnings: [], preview_sha256: "c".repeat(64), movements: [movement("BTC", { quantity: "0.001998", amount_cents: 119880, fee_cents: -120 })],
  } }));
  await page.getByRole("button", { name: "Importar o arquivo da OKX" }).click();
  await expect(page.getByRole("alert")).toHaveText("O arquivo ou os dados mudaram. Confira uma nova prévia. Nada foi gravado, e okx.csv continua escolhido.");
  await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
  await expect(page.getByRole("region", { name: "Prévia" })).toHaveCount(0);
  if (info.project.name === "celular") await page.setViewportSize({ width: 320, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  await shot(page, info, `okx-previa-desatualizada-${info.project.name}.png`);
  await page.getByRole("button", { name: "Ver a prévia" }).click();
  await expect(page.getByRole("table", { name: "Movimentos" })).toContainText("0,001998");
  await expect(page.getByRole("alert")).toHaveCount(0);
  await page.getByRole("button", { name: "Importar o arquivo da OKX" }).click();
  // O número é o dos grupos deste arquivo, não o do histórico inteiro.
  await expect(page.getByRole("heading", { level: 2, name: "1 movimento no histórico da OKX para este arquivo.", exact: true })).toBeVisible();
  expect(hashes).toEqual([okxPreview.preview_sha256, "c".repeat(64)]);
});

test("registro divergente na confirmação pede outro arquivo", async ({ page }, info) => {
  await mockStatus(page);
  await page.route("**/api/investments/imports/okx/confirm?**", (route) => route.fulfill(refused("okx_id_conflict", "O mesmo registro da OKX aparece com dados diferentes, no arquivo ou em uma importação anterior.")));
  await openPreview(page, {});
  await page.getByRole("button", { name: "Importar o arquivo da OKX" }).click();
  await expect(page.getByRole("alert")).toHaveText(CONFLICT);
  await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
  if (info.project.name === "celular") await page.setViewportSize({ width: 320, height: 844 });
  await shot(page, info, `okx-registro-divergente-${info.project.name}.png`);
  await page.getByRole("button", { name: "Ver a prévia" }).click();
  await expect(page.getByText("Escolha o arquivo CSV da OKX.", { exact: true })).toBeVisible();
});

test("registro divergente já na prévia mantém o arquivo no campo", async ({ page }) => {
  await mockStatus(page);
  await page.route("**/api/settings", (route) => route.fulfill({ json: investmentSettings }));
  await page.route("**/api/money/accounts", (route) => route.fulfill({ json: accounts }));
  await page.route("**/api/investments/imports/okx/preview?**", (route) => route.fulfill(refused("okx_id_conflict", "O mesmo registro da OKX aparece com dados diferentes, no arquivo ou em uma importação anterior.")));
  await page.goto("/dinheiro/importar?origem=okx");
  await page.getByLabel("Arquivo CSV").setInputFiles({ name: "okx.csv", mimeType: "text/csv", buffer: Buffer.from("arquivo sintético") });
  await page.getByRole("button", { name: "Ver a prévia" }).click();
  await expect(page.getByRole("alert")).toHaveText(CONFLICT);
  await expect(page.getByLabel("Arquivo CSV")).toHaveValue(/okx\.csv$/);
});

const LOST = { headers: { "x-mock-status": "perdida" }, json: {} };
const lostText = (file: string, target: string, check: string, sentAt = "24/10/2026 às 14:32") => `Não foi possível confirmar a importação de ${file} na conta ${target}, enviada em ${sentAt}. Ela pode já ter entrado. ${check}`;
const listed = (movements: string) => `A prévia listou ${movements}. Antes de repetir, confira a conta, as datas e os valores em Investimentos, que não lista cada movimento.`;
const EFFECT = "Só retira este aviso, sem mudar a carteira.";
const unconfirmed = (file: string, account: string, movements = "2 movimentos, de 22/10/2026 a 23/10/2026") => lostText(file, account, listed(movements));
const unconfirmedB3 = (period: string) => lostText("relatorio.xlsx", `B3 (${period})`, "Antes de repetir, confira a conta e o período originais e os valores em Investimentos.");
const SENT_AT = "2026-10-24T17:32:00Z";
// Ajustes como ficam depois que o servidor grava o arquivo.
const savedSettings = (detail = "arquivo") => ({ ...investmentSettings, integrations: investmentSettings.integrations.map((item) => ({ ...item, last_success_at: SENT_AT, detail })) });
const unavailable = { headers: { "x-mock-status": "503" }, json: { code: "unavailable", message: "Indisponível." } };

for (const [name, reply] of [
  ["resposta perdida", LOST],
  ["resposta cortada no meio", { contentType: "application/json", body: '{"source":"funding","mov' }],
  ["erro interno", { headers: { "x-mock-status": "500" }, json: { code: "internal_error", message: "Erro interno." } }],
] as const) {
  test(`confirmação da OKX com ${name} manda conferir antes de repetir`, async ({ page }, info) => {
    await page.clock.setFixedTime(new Date(SENT_AT));
    await mockStatus(page);
    const sent: string[] = [];
    await page.route("**/api/investments/imports/okx/confirm?**", (route) => {
      sent.push(new URL(route.request().url()).searchParams.get("filename")!);
      return route.fulfill(sent.length === 1 ? reply : { json: { source: "funding", movements: 2, warnings: [] } });
    });
    await openPreview(page, {});
    let down = true;
    await page.route("**/api/settings", (route) => route.fulfill(down ? unavailable : { json: savedSettings() }));
    await page.getByRole("button", { name: "Importar o arquivo da OKX" }).click();
    const area = page.getByRole("region", { name: "Arquivo", exact: true });
    await expect(area.getByRole("alert")).toHaveText(unconfirmed("okx.csv", "OKX"));
    await expect(page.getByText("Nada foi gravado")).toHaveCount(0);
    await expect(area.getByText("Arquivo escolhido: okx.csv", { exact: true })).toBeVisible();
    await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
    await expect(page.getByRole("region", { name: "Prévia" })).toHaveCount(0);
    // Sem reler os ajustes, o horário anterior ao envio não pode passar por atual.
    await expect(area.getByRole("status")).toHaveText("Não foi possível ler a última importação.");
    if (info.project.name === "celular") await page.setViewportSize({ width: 320, height: 844 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
    await shot(page, info, `okx-sem-confirmacao-${name.replaceAll(" ", "-")}-${info.project.name}.png`);
    down = false;
    await area.getByRole("button", { name: "Conferir a última importação" }).click();
    await expect(area.getByRole("status")).toHaveText("Última importação em 24/10 às 14:32.");
    expect(sent).toEqual(["okx.csv"]);
    await page.getByRole("button", { name: "Ver a prévia" }).click();
    await page.getByRole("button", { name: "Importar o arquivo da OKX" }).click();
    await expect(page.getByRole("heading", { level: 2, name: "2 movimentos no histórico da OKX para este arquivo.", exact: true })).toBeVisible();
    expect(sent).toEqual(["okx.csv", "okx.csv"]);
  });
}

// 22:30 em São Paulo já é dia 25 em UTC: o aviso usa o dia de quem enviou.
for (const [name, movements, check] of [
  ["um dia", [movement("ETH", { posted_on: "2026-10-01" }), movement("BTC", { posted_on: "2026-10-01" })], listed("2 movimentos, de 01/10/2026")],
  ["nenhum movimento", [], "A prévia não listou movimentos, por isso não há datas para conferir. Antes de repetir, confira a conta original e o horário da última importação."],
] satisfies [string, Movement[], string][]) {
  test(`envio da OKX sem confirmação e com ${name} na prévia diz o que conferir`, async ({ page }, info) => {
    await page.clock.setFixedTime(new Date("2026-10-25T01:30:00Z"));
    await mockStatus(page);
    await page.route("**/api/investments/imports/okx/confirm?**", (route) => route.fulfill(LOST));
    await openPreview(page, { movements, internal_transfer_count: 1 });
    await page.getByRole("button", { name: "Importar o arquivo da OKX" }).click();
    await expect(page.getByRole("alert")).toHaveText(lostText("okx.csv", "OKX", check, "24/10/2026 às 22:30"));
    if (info.project.name === "celular") await page.setViewportSize({ width: 320, height: 844 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
    await shot(page, info, `okx-sem-confirmacao-${name.replaceAll(" ", "-")}-${info.project.name}.png`);
  });
}

test("leitura pela API da OKX não passa por importação do arquivo", async ({ page }) => {
  await page.clock.setFixedTime(new Date(SENT_AT));
  await mockStatus(page);
  await page.route("**/api/investments/imports/okx/confirm?**", (route) => route.fulfill(LOST));
  await openPreview(page, {});
  await page.route("**/api/settings", (route) => route.fulfill({ json: savedSettings("v1") }));
  await page.getByRole("button", { name: "Importar o arquivo da OKX" }).click();
  await expect(page.getByRole("region", { name: "Arquivo", exact: true }).getByRole("status")).toHaveText("Última leitura pela API em 24/10 às 14:32.");
});

test("prévia que falha não grava e não apaga o aviso do envio sem confirmação", async ({ page }) => {
  await page.clock.setFixedTime(new Date(SENT_AT));
  await mockStatus(page);
  await page.route("**/api/investments/imports/okx/confirm?**", (route) => route.fulfill(LOST));
  await openPreview(page, {});
  await page.getByRole("button", { name: "Importar o arquivo da OKX" }).click();
  const alerts = page.getByRole("region", { name: "Arquivo", exact: true }).getByRole("alert");
  await expect(alerts).toHaveText([unconfirmed("okx.csv", "OKX")]);
  await page.route("**/api/investments/imports/okx/preview?**", (route) => route.fulfill(LOST));
  await page.getByRole("button", { name: "Ver a prévia" }).click();
  await expect(alerts).toHaveText([unconfirmed("okx.csv", "OKX"), "Não foi possível falar com o servidor local. A prévia não grava nada."]);
  // Trocar de arquivo não responde se o envio entrou: o aviso fica, mas o arquivo antigo deixa de constar como escolhido.
  const kept = page.getByText(/^Arquivo escolhido:/);
  await expect(kept).toHaveText("Arquivo escolhido: okx.csv");
  await page.getByLabel("Arquivo CSV").setInputFiles({ name: "outro.csv", mimeType: "text/csv", buffer: Buffer.from("outro arquivo sintético") });
  await expect(kept).toHaveCount(0);
  await expect(alerts.first()).toHaveText(unconfirmed("okx.csv", "OKX"));
  // Na B3 o aviso da OKX não aparece; de volta à OKX, ele continua lá.
  await page.getByRole("radio", { name: /Relatório da B3/ }).check();
  await expect(alerts).toHaveCount(0);
  await page.getByRole("radio", { name: /Arquivo da OKX/ }).check();
  await expect(alerts).toHaveText([unconfirmed("okx.csv", "OKX")]);
  await expect(kept).toHaveCount(0);
});

// Como no servidor, o hash muda com a conta, o mês e o documento; aqui o nome do arquivo faz o papel do conteúdo.
const previewHash = (url: URL, state = "") => createHash("sha256").update(["account_id", "month", "filename"].map((key) => url.searchParams.get(key)).join("\0") + state).digest("hex");

// O b.csv vira o ano e vem fora de ordem: o intervalo não pode sair da primeira e da última linha, nem perder o ano.
const OTHER_MOVEMENTS = "4 movimentos, de 30/12/2025 a 03/01/2026";
const otherMovements = ["2026-01-02", "2025-12-30", "2026-01-03", "2025-12-31"].map((posted_on) => movement("ETH", { kind: "rendimento", posted_on }));

/** Responde às confirmações na ordem de `replies` e devolve o que foi enviado; `state` simula a base mudando entre prévias. */
async function openSends(page: Page, source: "b3" | "okx", replies: ("perdida" | "importada")[], start = `/dinheiro/importar?origem=${source}`) {
  const server = { sent: [] as string[], state: "" };
  await page.clock.setFixedTime(new Date(SENT_AT));
  await mockStatus(page);
  await page.route("**/api/settings", (route) => route.fulfill({ json: savedSettings() }));
  await page.route("**/api/money/accounts", (route) => route.fulfill({ json: [...accounts, { ...accounts.find((item) => item.name === "OKX")!, id: 60, name: "OKX 2" }] }));
  await page.route(`**/api/investments/imports/${source}/preview?**`, (route) => route.fulfill({ json: {
    ...(source === "b3" ? b3Preview : okxPreview), warnings: [], preview_sha256: previewHash(new URL(route.request().url()), server.state),
    ...(new URL(route.request().url()).searchParams.get("filename") === "b.csv" && { movements: otherMovements }),
  } }));
  await page.route(`**/api/investments/imports/${source}/confirm?**`, (route) => {
    const url = new URL(route.request().url());
    expect(url.searchParams.get("preview_sha256")).toBe(previewHash(url, server.state));
    server.sent.push(`${url.searchParams.get("filename")} na conta ${url.searchParams.get("account_id")}`);
    if (replies[server.sent.length - 1] !== "importada") return route.fulfill(LOST);
    return route.fulfill({ json: source === "b3"
      ? { positions: 3, movements: 2, prices: 0, assets_created: 0 }
      : { source: "funding", movements: 2, warnings: [] } });
  });
  await page.goto(start);
  return server;
}
async function sendOkx(page: Page, file: string, account: string) {
  await page.getByLabel("Conta", { exact: true }).selectOption({ label: account });
  await page.getByLabel("Arquivo CSV").setInputFiles({ name: file, mimeType: "text/csv", buffer: Buffer.from(`sintético ${file}`) });
  await page.getByRole("button", { name: "Ver a prévia" }).click();
  await page.getByRole("button", { name: "Importar o arquivo da OKX" }).click();
}
const OTHER_FILE = "O horário da última importação pode ser de outro arquivo ou de outra conta.";

for (const [name, file, account] of [["outro arquivo", "b.csv", "OKX"], ["a mesma escolha em outra conta", "a.csv", "OKX 2"]] as const) {
  test(`importar ${name} não apaga o aviso do envio sem confirmação`, async ({ page }) => {
    await openSends(page, "okx", ["perdida", "importada", "importada"]);
    const alerts = page.getByRole("alert");
    await sendOkx(page, "a.csv", "OKX");
    await expect(alerts).toHaveText([unconfirmed("a.csv", "OKX")]);
    await sendOkx(page, file, account);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Arquivo da OKX importado.");
    // O resultado do segundo envio não esconde a pendência do primeiro.
    await expect(alerts).toHaveText([unconfirmed("a.csv", "OKX")]);
    await page.getByRole("button", { name: "Importar outro arquivo" }).click();
    await expect(alerts).toHaveText([unconfirmed("a.csv", "OKX")]);
    await expect(page.getByText(/^Arquivo escolhido:/)).toHaveCount(0);
    await expect(page.getByText(OTHER_FILE, { exact: true })).toHaveCount(1);
    // Só o próprio documento, com a mesma prévia, responde ao aviso.
    await sendOkx(page, "a.csv", "OKX");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Arquivo da OKX importado.");
    await expect(alerts).toHaveCount(0);
  });
}

const gone = (account: string, others: boolean) => `A conta ${account} não está mais disponível para importar.${others ? " Escolha outra conta e confira uma nova prévia." : ""}`;

/** Arquiva a conta do arquivo em outra aba. `reread` volta a esta, e o React Query lê as contas de novo. */
async function archiveElsewhere(page: Page, name: "B3" | "OKX", others: boolean, reread = true) {
  const list = accounts.map((item) => (item.name === name ? { ...item, archived_at: "2026-10-24T17:31:00Z" } : item));
  if (others) list.push({ ...accounts.find((item) => item.name === name)!, id: 60, name: `${name} 2` });
  await page.route("**/api/money/accounts", (route) => route.fulfill({ json: list }));
  if (!reread) return;
  const response = page.waitForResponse("**/api/money/accounts");
  await page.evaluate(() => window.dispatchEvent(new Event("visibilitychange")));
  await (await response).finished();
}
async function openOwnPreview(page: Page, source: "b3" | "okx") {
  if (source === "b3") await page.getByLabel("Mês do relatório").fill("10/2026");
  await page.getByLabel(source === "b3" ? "Arquivo do relatório" : "Arquivo CSV").setInputFiles({ name: "a.csv", mimeType: "application/octet-stream", buffer: Buffer.from("arquivo sintético") });
  await page.getByRole("button", { name: "Ver a prévia" }).click();
  await expect(page.getByRole("region", { name: "Prévia" })).toBeVisible();
}

for (const [source, name] of [["okx", "OKX"], ["b3", "B3"]] as const) for (const others of [true, false]) {
  test(`conta da ${name} arquivada com a prévia aberta descarta a prévia quando ${others ? "resta outra conta" : "não resta conta"}`, async ({ page }, info) => {
    const server = await openSends(page, source, []);
    await openOwnPreview(page, source);
    await archiveElsewhere(page, name, others);
    await expect(page.getByRole("alert")).toHaveText(gone(name, others));
    await expect(page.getByRole("region", { name: "Prévia" })).toHaveCount(0);
    await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
    if (info.project.name === "celular") await page.setViewportSize({ width: 320, height: 844 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
    await shot(page, info, `${source}-conta-arquivada-${others ? "outra" : "nenhuma"}-${info.project.name}.png`);
    if (others) {
      // Mesmo com uma só conta na lista, ela precisa ser escolhida.
      const account = page.getByLabel("Conta", { exact: true });
      await expect(account).toHaveValue("");
      await expect(page.getByText("Arquivo escolhido: a.csv", { exact: true })).toBeVisible();
      await page.getByRole("button", { name: "Ver a prévia" }).click();
      await expect(account).toBeFocused();
      await expect(account).toHaveAccessibleDescription("Escolha a conta.");
      await account.selectOption({ label: `${name} 2` });
      // O seletor sai com a escolha da única conta, e o foco não pode cair no body.
      await expect(account).toHaveCount(0);
      await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
      await expect(page.getByRole("alert")).toHaveCount(0);
      const read = page.waitForRequest(`**/api/investments/imports/${source}/preview?**`);
      await page.getByRole("button", { name: "Ver a prévia" }).click();
      expect(new URL((await read).url()).searchParams.get("account_id")).toBe("60");
      await expect(page.getByText(`a.csv · ${name} 2`)).toBeVisible();
    } else {
      await expect(page.getByRole("button", { name: "Ver a prévia" })).toHaveCount(0);
      await expect(page.getByRole("link", { name: "Ver contas" })).toBeVisible();
    }
    expect(server.sent).toEqual([]);
  });
}

for (const others of [true, false]) {
  test(`resposta perdida com a conta da OKX arquivada durante o envio mantém o aviso quando ${others ? "resta outra conta" : "não resta conta"}`, async ({ page }) => {
    await openSends(page, "okx", []);
    const sent: string[] = [];
    await page.route("**/api/investments/imports/okx/confirm?**", async (route) => {
      sent.push(new URL(route.request().url()).searchParams.get("account_id")!);
      await archiveElsewhere(page, "OKX", others);
      // Sem a resposta, a prévia enviada continua na tela, com a conta dela.
      await expect(page.getByRole("button", { name: "Importando…" })).toBeVisible();
      await expect(page.getByText("a.csv · OKX", { exact: true })).toBeVisible();
      return route.fulfill(LOST);
    });
    const alerts = page.getByRole("alert");
    await sendOkx(page, "a.csv", "OKX");
    await expect(alerts).toHaveText([gone("OKX", others), unconfirmed("a.csv", "OKX")]);
    await page.getByRole("button", { name: "Já conferi este envio" }).click();
    await expect(alerts).toHaveText([gone("OKX", others)]);
    expect(sent).toEqual(["6"]);
  });
}

test("conta recusada pelo servidor atualiza a lista e pede outra conta", async ({ page }) => {
  await openSends(page, "okx", []);
  await page.route("**/api/investments/imports/okx/confirm?**", (route) => route.fulfill({ headers: { "x-mock-status": "422" }, json: { code: "account_unknown", message: "Conta não encontrada ou arquivada." } }));
  await openOwnPreview(page, "okx");
  // Esta aba ainda não sabe que a conta foi arquivada.
  await archiveElsewhere(page, "OKX", true, false);
  await page.getByRole("button", { name: "Importar o arquivo da OKX" }).click();
  await expect(page.getByRole("alert")).toHaveText([gone("OKX", true)]);
  await expect(page.getByLabel("Conta", { exact: true })).toHaveValue("");
});

test("dois envios sem confirmação ficam na tela e cada um é conferido à parte", async ({ page }, info) => {
  const server = await openSends(page, "okx", []);
  const alerts = page.getByRole("alert");
  await sendOkx(page, "a.csv", "OKX");
  await expect(alerts).toHaveCount(1);
  await sendOkx(page, "b.csv", "OKX 2");
  await expect(alerts).toHaveText([unconfirmed("a.csv", "OKX"), unconfirmed("b.csv", "OKX 2", OTHER_MOVEMENTS)]);
  await expect(page.getByText("Arquivo escolhido: b.csv", { exact: true })).toBeVisible();
  await expect(page.getByText(OTHER_FILE, { exact: true })).toHaveCount(1);
  if (info.project.name === "celular") await page.setViewportSize({ width: 320, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  await shot(page, info, `okx-dois-sem-confirmacao-${info.project.name}.png`);
  const list = page.getByRole("list", { name: "Envios sem confirmação" });
  const reviewed = (file: string) => list.getByRole("listitem").filter({ hasText: file }).getByRole("button", { name: "Já conferi este envio" });
  await expect(reviewed("a.csv")).toHaveAccessibleDescription(`${unconfirmed("a.csv", "OKX")} ${EFFECT}`);
  // Cada aviso explica o próprio botão.
  await expect(list.getByText(EFFECT, { exact: true })).toHaveCount(2);
  await reviewed("a.csv").click();
  await expect(alerts).toHaveText([unconfirmed("b.csv", "OKX 2", OTHER_MOVEMENTS)]);
  await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
  await reviewed("b.csv").click();
  await expect(alerts).toHaveCount(0);
  await expect(page.getByText(OTHER_FILE)).toHaveCount(0);
  // Reconhecer a conferência não envia nada de novo.
  expect(server.sent).toEqual(["a.csv na conta 6", "b.csv na conta 60"]);
});

test("se a prévia do mesmo arquivo mudou, o aviso fica até a pessoa conferir", async ({ page }) => {
  const server = await openSends(page, "okx", ["perdida", "importada"]);
  const alerts = page.getByRole("alert");
  await sendOkx(page, "a.csv", "OKX");
  await expect(alerts).toHaveCount(1);
  server.state = "histórico alterado";
  await sendOkx(page, "a.csv", "OKX");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Arquivo da OKX importado.");
  await expect(alerts).toHaveText([unconfirmed("a.csv", "OKX")]);
  await page.getByRole("button", { name: "Já conferi este envio" }).click();
  await expect(alerts).toHaveCount(0);
  expect(server.sent).toHaveLength(2);
});

test("importar setembro da B3 não apaga o aviso de outubro", async ({ page }) => {
  await openSends(page, "b3", ["perdida", "importada"]);
  const alerts = page.getByRole("alert");
  const send = async (month: string, name: string) => {
    await page.getByLabel("Mês do relatório").fill(month);
    await page.getByLabel("Arquivo do relatório").setInputFiles({ name: "relatorio.xlsx", mimeType: "application/octet-stream", buffer: Buffer.from("planilha sintética") });
    await page.getByRole("button", { name: "Ver a prévia" }).click();
    await page.getByRole("checkbox", { name: `O relatório é de ${name} de 2026`, exact: true }).check();
    await page.getByRole("button", { name: `Importar o relatório de ${name}`, exact: true }).click();
  };
  await send("10/2026", "outubro");
  await expect(alerts).toHaveText([unconfirmedB3("outubro de 2026")]);
  await send("09/2026", "setembro");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Relatório de setembro importado.");
  await expect(alerts).toHaveText([unconfirmedB3("outubro de 2026")]);
});

test("PC sem internet: a conferência lê do servidor local e não repete o envio", async ({ page }) => {
  await page.clock.setFixedTime(new Date(SENT_AT));
  await mockStatus(page);
  let sends = 0;
  await page.route("**/api/investments/imports/okx/confirm?**", (route) => { sends += 1; return route.fulfill(LOST); });
  await openPreview(page, {});
  let reads = 0;
  await page.route("**/api/settings", (route) => { reads += 1; return route.fulfill({ json: savedSettings() }); });
  // O React Query segue estes eventos do navegador; as rotas simuladas respondem como o servidor local.
  await page.evaluate(() => window.dispatchEvent(new Event("offline")));
  await page.getByRole("button", { name: "Importar o arquivo da OKX" }).click();
  const area = page.getByRole("region", { name: "Arquivo", exact: true });
  await expect(area.getByRole("alert")).toHaveText(unconfirmed("okx.csv", "OKX"));
  await expect(area.getByRole("status")).toHaveText("Última importação em 24/10 às 14:32.");
  await expect(area.getByRole("button", { name: "Conferir a última importação" })).not.toHaveAttribute("aria-disabled", "true");
  const before = reads;
  expect(before).toBeGreaterThan(0);
  await page.evaluate(() => window.dispatchEvent(new Event("online")));
  await expect.poll(() => reads).toBeGreaterThan(before);
  await expect(area.getByRole("alert")).toHaveText(unconfirmed("okx.csv", "OKX"));
  expect(sends).toBe(1);
});

test("Investimentos não mostra a leitura anterior ao envio sem confirmação", async ({ page }) => {
  await page.clock.setFixedTime(new Date(SENT_AT));
  await mockStatus(page);
  let release = () => {};
  const held = new Promise<void>((resolve) => { release = resolve; });
  let imported = false;
  let reads = 0;
  await page.route("**/api/settings", (route) => route.fulfill({ json: investmentSettings }));
  await page.route("**/api/money/accounts", (route) => route.fulfill({ json: accounts }));
  await page.route("**/api/investments/overview*", async (route) => {
    reads += 1;
    const data = portfolio();
    if (!imported) return route.fulfill({ json: data });
    data.summary.total.vale_hoje_cents = 9000000;
    await held;
    return route.fulfill({ json: data });
  });
  await page.route("**/api/investments/imports/okx/preview?**", (route) => route.fulfill({ json: okxPreview }));
  await page.route("**/api/investments/imports/okx/confirm?**", (route) => { imported = true; return route.fulfill(LOST); });
  try {
    await page.goto("/dinheiro/investimentos");
    const total = page.locator(".headline__sub");
    await expect(total).toContainText("88.684,72");
    // Navega por dentro do app: recarregar a página esvaziaria o cache que o teste quer exercitar.
    await page.getByRole("link", { name: "Importar extrato mensal" }).click();
    await page.getByRole("radio", { name: /Arquivo da OKX/ }).check();
    await page.getByLabel("Arquivo CSV").setInputFiles({ name: "okx.csv", mimeType: "text/csv", buffer: Buffer.from("arquivo sintético") });
    await page.getByRole("button", { name: "Ver a prévia" }).click();
    const settings = page.waitForResponse("**/api/settings");
    await page.getByRole("button", { name: "Importar o arquivo da OKX" }).click();
    await settings;
    // Com Investimentos fechada, a falha só relê os ajustes.
    expect(reads).toBe(1);
    await page.getByRole("link", { name: "Ver investimentos" }).click();
    await expect(page.getByText("Carregando investimentos…")).toBeVisible();
    await expect(page.getByText("88.684,72")).toHaveCount(0);
    release();
    await expect(total).toContainText("90.000,00");
  } finally { release(); }
});

test("voltar de Investimentos mantém os envios sem confirmação até a conferência de cada um", async ({ page }, info) => {
  await page.route("**/api/investments/overview*", (route) => route.fulfill({ json: portfolio() }));
  const server = await openSends(page, "okx", [], "/dinheiro/importar");
  const okx = page.getByRole("radio", { name: /Arquivo da OKX/ });
  const alerts = page.getByRole("alert");
  const visitInvestments = async () => {
    await page.getByRole("link", { name: "Ver investimentos" }).click();
    await expect(page.locator(".headline__sub")).toContainText("88.684,72");
    await page.goBack();
    await expect(page).toHaveURL("/dinheiro/importar");
  };
  await okx.check();
  await sendOkx(page, "a.csv", "OKX");
  await expect(alerts).toHaveCount(1);
  await sendOkx(page, "b.csv", "OKX 2");
  await expect(alerts).toHaveCount(2);
  await visitInvestments();
  // Sem origem no endereço, a tela abre na do aviso mais recente, e não na B3.
  await expect(okx).toBeChecked();
  await expect(alerts).toHaveText([unconfirmed("a.csv", "OKX"), unconfirmed("b.csv", "OKX 2", OTHER_MOVEMENTS)]);
  // O arquivo não fica guardado: para repetir, é preciso escolher de novo.
  await expect(page.getByText(/^Arquivo escolhido:/)).toHaveCount(0);
  if (info.project.name === "celular") await page.setViewportSize({ width: 320, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  await shot(page, info, `okx-volta-de-investimentos-${info.project.name}.png`);
  await page.getByRole("listitem").filter({ hasText: "a.csv" }).getByRole("button", { name: "Já conferi este envio" }).click();
  await expect(alerts).toHaveText([unconfirmed("b.csv", "OKX 2", OTHER_MOVEMENTS)]);
  await visitInvestments();
  await expect(alerts).toHaveText([unconfirmed("b.csv", "OKX 2", OTHER_MOVEMENTS)]);
  expect(server.sent).toEqual(["a.csv na conta 6", "b.csv na conta 60"]);
  // Os avisos ficam só na memória da aba.
  await page.reload();
  await expect(page.getByRole("radio", { name: /Relatório da B3/ })).toBeChecked();
  await okx.check();
  await expect(page.getByLabel("Arquivo CSV")).toBeVisible();
  await expect(alerts).toHaveCount(0);
});

test("falha que chega com Investimentos aberta refaz a leitura e deixa o aviso na origem do envio", async ({ page }) => {
  let release = () => {};
  const held = new Promise<void>((resolve) => { release = resolve; });
  // Só a primeira leitura responde na hora; as outras esperam o teste, para chegarem fora de ordem.
  const reads: ((cents: number) => Promise<void>)[] = [];
  await page.route("**/api/investments/overview*", async (route) => {
    const reply = (cents: number) => {
      const data = portfolio();
      data.summary.total.vale_hoje_cents = cents;
      return route.fulfill({ json: data });
    };
    if (reads.push(reply) === 1) await reply(8868472);
  });
  await openSends(page, "b3", [], "/dinheiro/investimentos");
  await page.route("**/api/investments/imports/b3/confirm?**", async (route) => { await held; return route.fulfill(LOST); });
  const openImport = page.getByRole("link", { name: "Importar extrato mensal" });
  const b3 = page.getByRole("radio", { name: /Relatório da B3/ });
  const total = page.locator(".headline__sub");
  const refresh = page.getByRole("button", { name: "Atualizar investimentos" });
  const loading = page.getByText("Carregando investimentos…");
  try {
    await openImport.click();
    await b3.check();
    await page.getByLabel("Mês do relatório").fill("10/2026");
    await page.getByLabel("Arquivo do relatório").setInputFiles({ name: "relatorio.xlsx", mimeType: "application/octet-stream", buffer: Buffer.from("planilha sintética") });
    await page.getByRole("button", { name: "Ver a prévia" }).click();
    await page.getByRole("checkbox", { name: "O relatório é de outubro de 2026", exact: true }).check();
    const lost = page.waitForResponse("**/api/investments/imports/b3/confirm?**");
    await page.getByRole("button", { name: "Importar o relatório de outubro", exact: true }).click();
    await expect(page.getByRole("button", { name: "Importando…" })).toBeVisible();
    await page.goBack();
    await expect(total).toContainText("88.684,72");
    await refresh.click();
    await expect(loading).toBeVisible();
    await expect.poll(() => reads.length).toBe(2);
    release();
    await lost;
    // A leitura em curso começou antes da falha: a tela a descarta, tira os valores e pede outra.
    await expect.poll(() => reads.length).toBe(3);
    await expect(page.getByText("88.684,72")).toHaveCount(0);
    await expect(loading).toBeVisible();
    await reads[2](9000000);
    await expect(total).toContainText("90.000,00");
    const late = page.waitForResponse("**/api/investments/overview*");
    await reads[1](8868472);
    await (await late).finished();
    await expect(loading).toHaveCount(0);
    await expect(refresh).toHaveAttribute("aria-disabled", "false");
    await expect(total).toContainText("90.000,00");
    expect(reads).toHaveLength(3);
    await openImport.click();
  } finally { release(); }
  // A origem do endereço prevalece; a do aviso fica marcada na lista.
  await expect(page.getByRole("radio", { name: /Extrato mensal da DriveWealth/ })).toBeChecked();
  await expect(b3).toHaveAccessibleName(/· 1 envio sem confirmação$/);
  await b3.check();
  await expect(page.getByRole("alert")).toHaveText([unconfirmedB3("outubro de 2026")]);
  await page.getByRole("button", { name: "Já conferi este envio" }).click();
  await expect(page.getByRole("alert")).toHaveCount(0);
  await expect(b3).not.toHaveAccessibleName(/sem confirmação/);
});

for (const [name, extra, action, check, period] of [
  ["mensal", {}, "Importar o relatório de outubro", "O relatório é de outubro de 2026", "outubro de 2026"],
  ["anual", { parser_version: "b3-negociacao-v1", years: [2026], positions: [] }, "Substituir 2026", "Substituir os movimentos de 2026 nesta conta", "2026"],
] satisfies [string, Partial<Preview>, string, string, string][]) {
  test(`relatório ${name} da B3 sem resposta guarda a escolha e pede nova conferência`, async ({ page }, info) => {
    await page.clock.setFixedTime(new Date(SENT_AT));
    await mockStatus(page);
    let sent = 0;
    await page.route("**/api/settings", (route) => route.fulfill({ json: sent ? savedSettings() : investmentSettings }));
    await page.route("**/api/money/accounts", (route) => route.fulfill({ json: accounts }));
    await page.route("**/api/investments/imports/b3/preview?**", (route) => route.fulfill({ json: { ...b3Preview, ...extra } }));
    await page.route("**/api/investments/imports/b3/confirm?**", (route) => { sent += 1; return route.fulfill(LOST); });
    await page.goto("/dinheiro/importar?origem=b3");
    await page.getByLabel("Mês do relatório").fill("10/2026");
    await page.getByLabel("Arquivo do relatório").setInputFiles({ name: "relatorio.xlsx", mimeType: "application/octet-stream", buffer: Buffer.from("planilha sintética") });
    await page.getByRole("button", { name: "Ver a prévia" }).click();
    await page.getByRole("checkbox", { name: check, exact: true }).check();
    await page.getByRole("button", { name: action, exact: true }).click();
    const area = page.getByRole("region", { name: "Arquivo", exact: true });
    await expect(area.getByRole("alert")).toHaveText(unconfirmedB3(period));
    await expect(area.getByRole("status")).toHaveText("Última importação em 24/10 às 14:32.");
    await expect(page.getByLabel("Mês do relatório")).toHaveValue("10/2026");
    await expect(area.getByText("Arquivo escolhido: relatorio.xlsx", { exact: true })).toBeVisible();
    // O aviso guarda o período enviado, mesmo que o campo mude depois.
    await page.getByLabel("Mês do relatório").fill("09/2026");
    await expect(area.getByRole("alert")).toHaveText(unconfirmedB3(period));
    await page.getByLabel("Mês do relatório").fill("10/2026");
    await shot(page, info, `b3-${name}-sem-confirmacao-${info.project.name}.png`);
    await page.getByRole("button", { name: "Ver a prévia" }).click();
    await expect(page.getByRole("checkbox", { name: check, exact: true })).not.toBeChecked();
    expect(sent).toBe(1);
  });
}

for (const [name, extra, last, hint] of [
  ["Trading", { source: "trading", movements: [movement("BTC", { quantity: "0.000999", amount_cents: 59940, fee_cents: -60 }), movement("ETH", { quantity: "0.05", amount_cents: 100000, fee_cents: 0 })] }, "−R$ 0,60", "Role a tabela para o lado para ver o valor em reais e a taxa."],
  ["Funding", { warnings: ["entrada sem valor em reais"], internal_transfer_count: 2, movements: [movement("ETH", { kind: "evento", quantity: "0.25", amount_cents: 410000 })] }, "R$ 4.100,00", "Role a tabela para o lado para ver o valor em reais."],
] satisfies [string, Partial<Preview>, string, string][]) {
  for (const width of [320, 390, 1366]) {
    test(`${name} em ${width} px avisa quando há colunas fora da vista e elas são alcançáveis`, async ({ page }, info) => {
      test.skip((width === 1366) !== (info.project.name === "desktop"), "Cada largura roda no projeto correspondente.");
      await page.setViewportSize({ width, height: width === 1366 ? 768 : 844 });
      await openPreview(page, extra);
      const region = page.getByRole("region", { name: "Tabela de movimentos" });
      const cell = region.getByRole("row").nth(1).getByRole("cell", { name: last, exact: true });
      const cut = width !== 1366;
      expect(await region.evaluate((node) => node.scrollWidth > node.clientWidth)).toBe(cut);
      await expect(page.getByText(hint, { exact: true })).toHaveCount(cut ? 1 : 0);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
      await page.evaluate(() => window.scrollTo(0, 0));
      await shot(page, info, `okx-${name.toLowerCase()}-${width}.png`);
      await region.focus();
      await region.evaluate((node) => { node.scrollLeft = node.scrollWidth; });
      await expect(cell).toBeInViewport({ ratio: 1 });
      if (cut) await shot(page, info, `okx-${name.toLowerCase()}-${width}-rolada.png`);
    });
  }
}
