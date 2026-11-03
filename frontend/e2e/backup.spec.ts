// B-1: cartão de backup em Ajustes e abertura da conta em Dinheiro › Contas. Roda no banco
// descartável do e2e, com contas marcadas por execução.
import AxeBuilder from "@axe-core/playwright";
import type { Page, TestInfo } from "@playwright/test";
// Falha HTTP vira console.error no navegador; o 503 esperado fica fora do guard das fixtures.
import { test as plain } from "@playwright/test";
import { test, expect } from "./fixtures";

const headers = { "X-TomorrowPath": "1" };
const nb = (text: string) => text.replaceAll("R$ ", "R$ ");
const tagOf = (info: TestInfo) => `${info.project.name}${Date.now().toString(36)}x`;

async function created(page: Page, url: string, data: unknown): Promise<{ id: number }> {
  const response = await page.request.post(url, { headers, data });
  expect(response.status(), await response.text()).toBe(201);
  return response.json();
}

async function targets(page: Page, info: TestInfo, scope: string) {
  if (info.project.name !== "celular") return;
  for (const element of await page.locator(`${scope} button:visible, ${scope} a:visible, ${scope} input:visible, ${scope} select:visible`).all()) {
    const box = await element.boundingBox();
    expect(box!.height, await element.evaluate((node) => node.outerHTML.slice(0, 80))).toBeGreaterThanOrEqual(44);
  }
}

test("Ajustes › Backup: faz o backup, mostra o último e a pasta", async ({ page }, info) => {
  await page.goto("/ajustes#backup");
  const card = page.locator("#backup");
  await expect(card).toContainText("Não vai para nenhuma nuvem");
  await expect(card.getByText("Os arquivos ficam na pasta de dados:")).toBeVisible();
  await card.getByRole("button", { name: "Fazer backup agora" }).click();
  await expect(card.getByRole("status").filter({ hasText: "Backup feito." })).toBeVisible();
  await expect(card).toContainText(/Último backup: .+ · \d+ KB\./);
  for (const scheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme: scheme });
    expect((await new AxeBuilder({ page }).include("#backup").analyze()).violations, scheme).toEqual([]);
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await targets(page, info, "#backup");
  await card.screenshot({ path: info.outputPath("backup.png") });
});

plain("Ajustes › Backup: erro mostra a próxima ação", async ({ page }) => {
  await page.route("**/api/backups", (route) => route.request().method() === "POST"
    ? route.fulfill({ status: 503, json: { code: "backup_failed", message: "Não foi possível criar o backup." } }) : route.continue());
  await page.goto("/ajustes#backup");
  await page.locator("#backup").getByRole("button", { name: "Fazer backup agora" }).click();
  await expect(page.locator("#backup").getByRole("alert")).toContainText("Veja se há espaço livre no disco e tente de novo.");
});

test("Contas: recuar e avançar a abertura mantêm o saldo com lançamentos no intervalo", async ({ page }, info) => {
  const tag = tagOf(info);
  const year = info.project.name === "celular" ? "2021" : "2020";
  const account = await created(page, "/api/money/accounts", { name: `Abertura ${tag}`, kind: "corrente", opening_balance_cents: 100000, opening_date: `${year}-03-01` });
  await created(page, "/api/money/transactions", { account_id: account.id, posted_on: `${year}-02-10`, kind: "receita", description: `Antes ${tag}`, amount_cents: 20000 });
  await created(page, "/api/money/transactions", { account_id: account.id, posted_on: `${year}-03-10`, kind: "despesa", description: `Depois ${tag}`, amount_cents: -5000 });
  const balance = async () => ((await (await page.request.get("/api/money/accounts")).json()) as { id: number; balance_cents: number; opening_date: string }[]).find((item) => item.id === account.id)!;
  const before = (await balance()).balance_cents;

  await page.goto("/dinheiro/contas");
  await page.getByRole("button", { name: `Editar Abertura ${tag}` }).click();
  const edit = page.getByRole("dialog", { name: `Editar Abertura ${tag}` });
  await edit.getByLabel("Data do saldo inicial").fill(`${year}-02-01`);
  await edit.getByRole("button", { name: "Continuar" }).click();
  const move = page.getByRole("dialog", { name: /Mover a abertura para/ });
  await expect(move.getByLabel(/Saldo em/)).toHaveValue("800,00");
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await move.screenshot({ path: info.outputPath("contas-recuar.png") });
  await move.getByRole("button", { name: "Mover a abertura", exact: true }).click();
  await expect(move).toBeHidden();
  await expect(page.getByRole("status").filter({ hasText: "Abertura movida" })).toContainText(nb(`com saldo de R$ 800,00 nesse dia.`));
  const after = await balance();
  expect(after.opening_date).toBe(`${year}-02-01`);
  expect(after.balance_cents).toBe(before);

  await page.getByRole("button", { name: `Editar Abertura ${tag}` }).click();
  const again = page.getByRole("dialog", { name: `Editar Abertura ${tag}` });
  await again.getByLabel("Data do saldo inicial").fill(`${year}-03-15`);
  await again.getByRole("button", { name: "Continuar" }).click();
  await expect(move.getByLabel(/Saldo em/)).toHaveValue("950,00");
  await expect(move).toContainText("ficam fora do saldo a partir da nova data");
  expect((await balance()).opening_date).toBe(`${year}-02-01`);
  await move.screenshot({ path: info.outputPath("contas-avancar.png") });
  await move.getByRole("button", { name: "Mover a abertura", exact: true }).click();
  await expect(move).toBeHidden();
  expect((await balance()).opening_date).toBe(`${year}-03-15`);
  expect((await balance()).balance_cents).toBe(before);
});
