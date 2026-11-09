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

// O app ignora prefers-color-scheme: a Noite só entra pela preferência gravada (GET /api/settings).
async function useTheme(page: Page, theme: "light" | "dark") {
  await page.route("**/api/settings", async (route) => {
    if (route.request().method() !== "GET") return route.continue();
    const response = await route.fetch();
    await route.fulfill({ response, json: { ...(await response.json()), theme } });
  });
}

async function targets(page: Page, info: TestInfo, scope: string) {
  if (info.project.name !== "celular") return;
  for (const element of await page.locator(`${scope} button:visible, ${scope} a:visible, ${scope} input:visible, ${scope} select:visible`).all()) {
    const box = await element.boundingBox();
    expect(box!.height, await element.evaluate((node) => node.outerHTML.slice(0, 80))).toBeGreaterThanOrEqual(44);
  }
}

test("Ajustes › Backup: faz o backup, mostra o último e a pasta", async ({ page }, info) => {
  await page.goto("/ajustes/backup");
  const card = page.locator("#backup");
  await expect(card).toContainText("Não vai para nenhuma nuvem");
  await expect(card.getByText("Os arquivos ficam em:")).toBeVisible();
  await card.getByRole("button", { name: "Fazer backup agora" }).click();
  await expect(card.getByRole("status").filter({ hasText: "Backup feito." })).toBeVisible();
  // No ano atual a data leva só dia e mês (voz, seção 4).
  await expect(card).toContainText(/Último backup: \d{2}\/\d{2} às \d{2}:\d{2} · \d+ KB\./);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await targets(page, info, "#backup");
  await card.screenshot({ path: info.outputPath("backup.png") });
});

plain("Ajustes › Backup: erro mostra a próxima ação", async ({ page }) => {
  await page.route("**/api/backups", (route) => route.request().method() === "POST"
    ? route.fulfill({ status: 503, json: { code: "backup_failed", message: "Não foi possível criar o backup." } }) : route.continue());
  await page.goto("/ajustes/backup");
  await page.locator("#backup").getByRole("button", { name: "Fazer backup agora" }).click();
  await expect(page.locator("#backup").getByRole("alert")).toContainText("Veja se há espaço livre no disco e tente de novo.");
});

plain("Ajustes › Backup: erro de leitura deixa o botão abaixo do aviso", async ({ page }, info) => {
  await page.route("**/api/backups/latest", (route) => route.fulfill({ status: 503, json: { code: "backup_unreadable", message: "Não foi possível ler os backups." } }));
  await page.goto("/ajustes/backup");
  const card = page.locator("#backup");
  const alert = card.getByRole("alert");
  await expect(alert).toContainText("Não foi possível ler os backups.");
  const retry = card.getByRole("button", { name: "Tentar de novo" });
  const [a, r] = [await alert.boundingBox(), await retry.boundingBox()];
  expect(r!.y, "o botão fica abaixo do texto do aviso").toBeGreaterThanOrEqual(a!.y + a!.height - 1);
  await targets(page, info, "#backup");
});

for (const theme of ["light", "dark"] as const) {
  test(`Dia e Noite (${theme}): cartão de backup e folhas de Contas sem violação de axe`, async ({ page }, info) => {
    const tag = tagOf(info);
    const year = info.project.name === "celular" ? "2021" : "2020";
    await useTheme(page, theme);
    const account = await created(page, "/api/money/accounts", { name: `Tema ${tag}`, kind: "corrente", opening_balance_cents: 100000, opening_date: `${year}-03-01` });
    await created(page, "/api/money/transactions", { account_id: account.id, posted_on: `${year}-02-10`, kind: "receita", description: `Antes ${tag}`, amount_cents: 20000 });

    await page.goto("/ajustes/backup");
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
    await expect(page.locator("#backup")).toContainText(/Último backup|Nenhum backup/);
    expect((await new AxeBuilder({ page }).include("#backup").analyze()).violations).toEqual([]);
    await page.locator("#backup").screenshot({ path: info.outputPath(`backup-${theme}.png`) });

    await page.goto("/dinheiro/contas");
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
    await page.getByRole("button", { name: `Editar Tema ${tag}` }).click();
    const edit = page.getByRole("dialog", { name: `Editar Tema ${tag}` });
    await edit.getByLabel("Data do saldo inicial").fill(`01/02/${year}`);
    expect((await new AxeBuilder({ page }).analyze()).violations, "folha de edição").toEqual([]);
    await edit.getByRole("button", { name: "Conferir o saldo do dia novo" }).click();
    const move = page.getByRole("dialog", { name: /Mover a abertura para/ });
    await expect(move.getByLabel(/Saldo em/)).toHaveValue("800,00");
    expect((await new AxeBuilder({ page }).analyze()).violations, "folha Mover a abertura").toEqual([]);
    await move.screenshot({ path: info.outputPath(`mover-${theme}.png`) });
  });
}

test("Contas: voltar da prévia mantém o rascunho; o foco volta ao Editar", async ({ page }, info) => {
  const name = `Rascunho ${tagOf(info)}`;
  const renamed = `${name} renomeada`;
  const account = await created(page, "/api/money/accounts", { name, kind: "corrente", institution: "Banco antigo", opening_balance_cents: 100000, opening_date: "2020-03-01" });
  await page.goto("/dinheiro/contas");
  const edit = page.getByRole("dialog", { name: `Editar ${name}` });
  const move = page.getByRole("dialog", { name: /Mover a abertura para/ });
  const continuar = edit.getByRole("button", { name: "Conferir o saldo do dia novo" });
  await page.getByRole("button", { name: `Editar ${name}` }).click();
  await edit.getByLabel("Nome").fill(renamed);
  await edit.getByLabel("Banco ou corretora").fill("Banco novo");
  await edit.getByLabel("Data do saldo inicial").fill("01/02/2020");
  // O saldo gravado vira texto: o campo não parece editável enquanto a data muda.
  await expect(edit.getByLabel("Saldo inicial", { exact: true })).toHaveCount(0);
  await expect(edit).toContainText(nb("Saldo inicial atual: R$ 1.000,00 em 01/03/2020"));

  const draftKept = async () => {
    await expect(move).toBeHidden();
    await expect(edit).toBeVisible();
    await expect(edit.getByLabel("Nome")).toHaveValue(renamed);
    await expect(edit.getByLabel("Banco ou corretora")).toHaveValue("Banco novo");
    await expect(edit.getByLabel("Data do saldo inicial")).toHaveValue("01/02/2020");
    await expect(continuar).toBeFocused();
  };
  await continuar.click();
  await expect(move.getByLabel(/Saldo em/)).toHaveValue("1.000,00");
  await page.keyboard.press("Escape");
  await draftKept();
  await continuar.click();
  await expect(move.getByLabel(/Saldo em/)).toHaveValue("1.000,00");
  await move.getByRole("button", { name: "Fechar", exact: true }).click();
  await draftKept();

  // Fechar a edição: nada foi salvo, e o foco volta ao botão que a abriu.
  await edit.getByRole("button", { name: "Fechar", exact: true }).click();
  await expect(edit).toBeHidden();
  await expect(page.getByRole("button", { name: `Editar ${name}` })).toBeFocused();
  const stored = ((await (await page.request.get("/api/money/accounts")).json()) as { id: number; name: string; opening_date: string }[]).find((item) => item.id === account.id)!;
  expect([stored.name, stored.opening_date]).toEqual([name, "2020-03-01"]);

  // Confirmar com o saldo corrigido: mostra o saldo resultante e fecha as duas folhas.
  await page.getByRole("button", { name: `Editar ${name}` }).click();
  await edit.getByLabel("Nome").fill(renamed);
  await edit.getByLabel("Data do saldo inicial").fill("01/02/2020");
  await continuar.click();
  await expect(move.getByText("Com o saldo sugerido, o saldo da conta não muda.")).toBeVisible();
  await move.getByLabel(/Saldo em/).fill("900,00");
  await expect(move).toContainText(nb("O saldo da conta passa a R$ 900,00."));
  await move.getByRole("button", { name: "Mover a abertura", exact: true }).click();
  await expect(move).toBeHidden();
  await expect(edit).toBeHidden();
  await expect(page.getByRole("status").filter({ hasText: "Abertura movida" })).toContainText(nb("com saldo de R$ 900,00 nesse dia."));
  await expect(page.getByRole("button", { name: `Editar ${renamed}` })).toBeFocused();
});

test("Contas: saldo resultante fora do limite não aparece arredondado", async ({ page }, info) => {
  const name = `Limite ${tagOf(info)}`;
  const account = await created(page, "/api/money/accounts", { name, kind: "corrente", opening_balance_cents: 100000, opening_date: "2020-03-01" });
  await created(page, "/api/money/transactions", { account_id: account.id, posted_on: "2020-04-01", kind: "receita", description: "Grande", amount_cents: 5_000_000_000_000_000 });
  await page.goto("/dinheiro/contas");
  await page.getByRole("button", { name: `Editar ${name}` }).click();
  const edit = page.getByRole("dialog", { name: `Editar ${name}` });
  await edit.getByLabel("Data do saldo inicial").fill("01/02/2020");
  await edit.getByRole("button", { name: "Conferir o saldo do dia novo" }).click();
  const move = page.getByRole("dialog", { name: /Mover a abertura para/ });
  await expect(move.getByLabel(/Saldo em/)).toHaveValue("1.000,00");
  // 5e15 + 9e15 passa de 2**53 − 1: a soma não pode ser mostrada com arredondamento.
  await move.getByLabel(/Saldo em/).fill("90.071.992.547.409,00");
  await expect(move).toContainText("grande demais para o TomorrowPath");
  await expect(move).not.toContainText("O saldo da conta passa a");
});

test("Contas: o saldo inicial atual respeita a moeda da conta", async ({ page }, info) => {
  const name = `Dólar ${tagOf(info)}`;
  await created(page, "/api/money/accounts", { name, kind: "investimento", currency: "USD", custodian: "DriveWealth", opening_balance_cents: 100000, opening_date: "2020-03-01" });
  await page.goto("/dinheiro/contas");
  await page.getByRole("button", { name: `Editar ${name}` }).click();
  const edit = page.getByRole("dialog", { name: `Editar ${name}` });
  await edit.getByLabel("Data do saldo inicial").fill("01/02/2020");
  await expect(edit).toContainText(nb("Saldo inicial atual: US$ 1.000,00 em 01/03/2020."));
  await edit.getByRole("button", { name: "Conferir o saldo do dia novo" }).click();
  await expect(page.getByRole("dialog", { name: /Mover a abertura para/ }).getByLabel(/Saldo em/)).toHaveValue("1.000,00");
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
  await edit.getByLabel("Data do saldo inicial").fill(`01/02/${year}`);
  await edit.getByRole("button", { name: "Conferir o saldo do dia novo" }).click();
  const move = page.getByRole("dialog", { name: /Mover a abertura para/ });
  await expect(move.getByLabel(/Saldo em/)).toHaveValue("800,00");
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await move.screenshot({ path: info.outputPath("contas-recuar.png") });
  await move.getByRole("button", { name: "Mover a abertura", exact: true }).click();
  await expect(move).toBeHidden();
  await expect(edit).toBeHidden();
  await expect(page.getByRole("button", { name: `Editar Abertura ${tag}` })).toBeFocused();
  await expect(page.getByRole("status").filter({ hasText: "Abertura movida" })).toContainText(nb(`com saldo de R$ 800,00 nesse dia.`));
  const after = await balance();
  expect(after.opening_date).toBe(`${year}-02-01`);
  expect(after.balance_cents).toBe(before);

  await page.getByRole("button", { name: `Editar Abertura ${tag}` }).click();
  const again = page.getByRole("dialog", { name: `Editar Abertura ${tag}` });
  await again.getByLabel("Data do saldo inicial").fill(`15/03/${year}`);
  await again.getByRole("button", { name: "Conferir o saldo do dia novo" }).click();
  await expect(move.getByLabel(/Saldo em/)).toHaveValue("950,00");
  await expect(move).toContainText(nb(`Os 2 lançamentos de 01/02/${year} a 14/03/${year} somam +R$ 150,00. Eles passam a contar dentro do saldo de 15/03/${year} e ficam só no histórico.`));
  expect((await balance()).opening_date).toBe(`${year}-02-01`);
  await move.screenshot({ path: info.outputPath("contas-avancar.png") });
  await move.getByRole("button", { name: "Mover a abertura", exact: true }).click();
  await expect(move).toBeHidden();
  expect((await balance()).opening_date).toBe(`${year}-03-15`);
  expect((await balance()).balance_cents).toBe(before);
});

test("Contas: reabrir a mesma data espera a prévia atual após editar o saldo", async ({ page }, info) => {
  const name = `Cache ${tagOf(info)}`;
  const account = await created(page, "/api/money/accounts", { name, kind: "corrente", opening_balance_cents: 100000, opening_date: "2020-03-01" });
  await page.goto("/dinheiro/contas");
  const edit = page.getByRole("dialog", { name: `Editar ${name}` });
  const open = async () => {
    await page.getByRole("button", { name: `Editar ${name}` }).click();
    await edit.getByLabel("Data do saldo inicial").fill("01/02/2020");
    await edit.getByRole("button", { name: "Conferir o saldo do dia novo" }).click();
  };
  const move = page.getByRole("dialog", { name: /Mover a abertura para/ });
  await open();
  await expect(move.getByLabel(/Saldo em/)).toHaveValue("1.000,00");
  await move.getByRole("button", { name: "Fechar", exact: true }).click();
  await expect(move).toBeHidden();
  // Fechar a prévia devolve a edição; fechar esta descarta o rascunho da data.
  await edit.getByRole("button", { name: "Fechar", exact: true }).click();
  await expect(edit).toBeHidden();
  await page.getByRole("button", { name: `Editar ${name}` }).click();
  await edit.getByLabel("Saldo inicial", { exact: true }).fill("2.000,00");
  await edit.getByRole("button", { name: "Salvar conta" }).click();
  await expect(edit).toBeHidden();
  await expect(page.getByRole("button", { name: `Editar ${name}` }).locator("..")).toContainText(/2\.000,00/);

  let release!: () => void;
  const pending = new Promise<void>((resolve) => { release = resolve; });
  await page.route(`**/api/money/accounts/${account.id}/opening-preview?*`, async (route) => {
    const response = await route.fetch();
    await pending;
    await route.fulfill({ response });
  });
  try {
    const requested = page.waitForRequest((req) => req.url().includes(`/${account.id}/opening-preview?`));
    await open();
    await requested;
    await expect(move.getByLabel(/Saldo em/)).toHaveCount(0);
    await expect(move.getByRole("button", { name: "Mover a abertura", exact: true })).toHaveCount(0);
  } finally { release(); }
  await expect(move.getByLabel(/Saldo em/)).toHaveValue("2.000,00");
  await move.getByRole("button", { name: "Mover a abertura", exact: true }).click();
  await expect(move).toBeHidden();
  const accounts = await (await page.request.get("/api/money/accounts")).json();
  expect(accounts.find((item: { id: number }) => item.id === account.id).balance_cents).toBe(200000);
});

// O 409 esperado do teste real de concorrência gera console.error no Chromium.
plain("Contas: lançamento entre prévia e confirmação exige nova prévia", async ({ page }, info) => {
  const name = `Corrida ${tagOf(info)}`;
  const account = await created(page, "/api/money/accounts", { name, kind: "corrente", opening_balance_cents: 100000, opening_date: "2020-03-01" });
  await page.goto("/dinheiro/contas");
  await page.getByRole("button", { name: `Editar ${name}` }).click();
  const edit = page.getByRole("dialog", { name: `Editar ${name}` });
  await edit.getByLabel("Data do saldo inicial").fill("01/02/2020");
  await edit.getByRole("button", { name: "Conferir o saldo do dia novo" }).click();
  const move = page.getByRole("dialog", { name: /Mover a abertura para/ });
  await expect(move.getByLabel(/Saldo em/)).toHaveValue("1.000,00");
  await created(page, "/api/money/transactions", { account_id: account.id, posted_on: "2020-02-10", kind: "receita", description: "Receita sintética", amount_cents: 20000 });
  const rejected = page.waitForResponse((response) => response.url().endsWith(`/api/money/accounts/${account.id}`) && response.request().method() === "PATCH");
  await move.getByRole("button", { name: "Mover a abertura", exact: true }).click();
  expect((await rejected).status()).toBe(409);
  await expect(move.getByRole("alert")).toContainText(/nova prévia/);
  await expect(move.getByRole("button", { name: "Mover a abertura", exact: true })).toHaveCount(0);
  await move.getByRole("button", { name: "Calcular nova prévia" }).click();
  await expect(move.getByLabel(/Saldo em/)).toHaveValue("800,00");
  await move.getByRole("button", { name: "Mover a abertura", exact: true }).click();
  await expect(move).toBeHidden();
  const accounts = await (await page.request.get("/api/money/accounts")).json();
  const saved = accounts.find((item: { id: number }) => item.id === account.id);
  expect(saved.opening_date).toBe("2020-02-01");
  expect(saved.balance_cents).toBe(100000);
});
