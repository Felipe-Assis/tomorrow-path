import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";

const headers = { "X-TomorrowPath": "1" };
const form = (page: Page) => page.locator("form.bank-import");
const history = (page: Page) => page.getByRole("region", { name: "Últimas importações" });

const CASES = [
  { code: "ofx_currency_unsupported", text: /não confirma a moeda em reais\. Peça ao banco um OFX em BRL\./ },
  { code: "ofx_status_error", text: /O status do extrato impede a leitura\. Exporte o OFX de novo no banco\./ },
  { code: "ofx_truncated", text: /O arquivo OFX parece incompleto\. Exporte o extrato de novo no banco\./ },
];
const GENERIC = "Não foi possível ler este arquivo como OFX do banco.";

function failed(id: number, accountId: number, code: string) {
  return {
    id, account_id: accountId, display_name: `extrato-${id}.ofx`, format: "ofx", state: "failed", error_code: code,
    row_count: 0, created_count: 0, revision: 1, can_undo: false, committed_at: null, card_statement: null,
    historical: false, cutoff_on: null,
  };
}

test("OFX que falha mostra o motivo certo ao abrir e no histórico", async ({ page }, info) => {
  const stamp = info.project.name === "desktop" ? 1 : 2;
  const created = await page.request.post("/api/money/accounts", { headers, data: {
    name: `Conta OFX sintética ${stamp}`, kind: "corrente", currency: "BRL", opening_date: "2012-01-01",
  } });
  expect(created.status(), await created.text()).toBe(201);
  const accountId = (await created.json()).id as number;

  const all = [...CASES.map((item) => item.code), "ofx_invalid"];
  const batches = all.map((code, index) => failed(9100 + index, accountId, code));
  let next = 0;
  await page.route("**/api/imports/preview?*", (route) => route.fulfill({ json: { batch_id: batches[next].id, job_id: null } }));
  await page.route("**/api/imports/91*", (route) => {
    const batch = batches.find((item) => route.request().url().includes(`/api/imports/${item.id}`))!;
    return route.fulfill({ json: { batch, rows: [], total: 0, limit: 200, offset: 0 } });
  });
  await page.route((url) => url.pathname === "/api/imports", (route) => route.fulfill({ json: batches }));

  await page.goto("/mes/2012-02/importacao");
  for (const [index, code] of all.entries()) {
    next = index;
    await form(page).getByLabel("Conta", { exact: true }).selectOption(String(accountId));
    await form(page).getByLabel("Arquivo do banco").setInputFiles({ name: `extrato-${index}.ofx`, mimeType: "application/x-ofx", buffer: Buffer.from("OFXHEADER:100") });
    await form(page).getByRole("button", { name: "Ver a prévia" }).click();
    const alert = page.locator("#import-error");
    await expect(alert).toContainText("Nada foi gravado.");
    const known = CASES.find((item) => item.code === code);
    if (known) {
      await expect(alert).toContainText(known.text);
      await expect(alert).not.toContainText(GENERIC);
    } else await expect(alert).toContainText(GENERIC);
    await expect(alert).not.toContainText(/extrato-\d|OFXHEADER/);
  }

  const list = history(page);
  for (const [index, code] of all.entries()) {
    const item = list.locator("li").filter({ hasText: `extrato-${9100 + index}.ofx` });
    await expect(item.getByText("Não foi lida")).toBeVisible();
    const known = CASES.find((entry) => entry.code === code);
    if (known) await expect(item).toContainText(known.text);
    else await expect(item.locator(".money-note").filter({ hasText: /em reais|BRL|status do extrato|incompleto|Exporte/ })).toHaveCount(0);
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
});
