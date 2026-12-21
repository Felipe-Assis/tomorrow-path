import type { Page } from "@playwright/test";
import type { components } from "../src/api/types";
import { accounts, okxPreview } from "./dinheiro-data";
import { expect, test } from "./fixtures";
import { investmentSettings } from "./investimentos-data";

type Preview = components["schemas"]["InvestmentImportPreview"];
type Movement = Preview["movements"][number];

const EMPTY = "O arquivo não trouxe nada para importar.";
const CRYPTO = "Depósitos e saques em cripto ou outra moeda mudam a quantidade, mas não contam no guardado, mesmo com valor em reais.";
const FEE = "Taxa negativa foi cobrada e positiva foi devolvida. Para saber se o valor em reais já inclui a taxa, confira a ordem no histórico da OKX.";
const MISSING = "Há movimentos sem valor em reais no arquivo. O TomorrowPath não estima esse valor.";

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
});

test("Funding não mostra taxa e conta as transferências internas fora da lista", async ({ page }) => {
  await openPreview(page, { internal_transfer_count: 2 });
  await expect(page.getByRole("columnheader", { name: "Taxa em reais" })).toHaveCount(0);
  await expect(page.getByText(FEE)).toHaveCount(0);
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
});

test("os dois avisos da OKX aparecem com textos próprios", async ({ page }) => {
  await openPreview(page, { warnings: ["amount_brl_missing", "entrada sem valor em reais"] });
  await expect(page.getByRole("list", { name: "Avisos da leitura" }).getByRole("listitem")).toHaveText([MISSING, CRYPTO]);
});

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
      await page.screenshot({ path: info.outputPath(`okx-${name.toLowerCase()}-${width}.png`), fullPage: true });
      await region.focus();
      await region.evaluate((node) => { node.scrollLeft = node.scrollWidth; });
      await expect(cell).toBeInViewport({ ratio: 1 });
      if (cut) await page.screenshot({ path: info.outputPath(`okx-${name.toLowerCase()}-${width}-rolada.png`), fullPage: true });
    });
  }
}
