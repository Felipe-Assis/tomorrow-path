// Possíveis repetidos, com servidor real: a mesma compra lançada à mão e trazida pelo OFX.
import { readFileSync } from "node:fs";
import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import type { components } from "../src/api/types";
import { expect, test } from "./fixtures";

type S = components["schemas"];
const headers = { "X-TomorrowPath": "1" };
const shots = process.env.TOMORROW_PATH_E2E_SHOTS;

async function post<T>(page: Page, path: string, data: unknown): Promise<T> {
  const result = await page.request.post(path, { headers, data });
  expect(result.ok(), await result.text()).toBe(true);
  return result.json();
}

test("compara o par, anula o repetido, desfaz e guarda que são diferentes", async ({ page }, info) => {
  // A contagem é do banco inteiro: um projeto só, com as duas larguras no mesmo teste.
  test.skip(info.project.name !== "desktop");
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 1280, height: 900 });
  const account = await post<S["AccountOut"]>(page, "/api/money/accounts", { name: "Conta Exemplo", kind: "corrente", opening_date: "2020-01-01" });
  const category = await post<S["CategoryOut"]>(page, "/api/money/categories", { name: "Padaria e café", type: "despesa" });
  await post(page, "/api/money/transactions", {
    account_id: account.id, posted_on: "2026-12-10", description: "Padaria Exemplo", amount_cents: -7341, kind: "despesa", category_id: category.id,
  });
  // Só a primeira linha do arquivo: as outras, de setembro, entrariam nos totais que mes.spec confere.
  const ofx = readFileSync(new URL("../../tests/fixtures/ofx/conta-xml-utf8.ofx", import.meta.url), "utf8")
    .replace(/(<\/STMTTRN>)\s*<STMTTRN>[\s\S]*<\/STMTTRN>/, "$1")
    .replace("20260901120000", "20261211120000").replace("-10.00", "-73.41").replace("AÇAÍ", "PAG*PADARIA EXEMPLO SAO PAULO");
  const preview = await page.request.post(`/api/imports/preview?account_id=${account.id}&format=ofx&filename=repetidos.ofx`, { headers, data: Buffer.from(ofx) });
  expect(preview.status(), await preview.text()).toBe(202);
  const { batch_id, job_id } = await preview.json();
  if (job_id !== null) await expect.poll(async () => (await (await page.request.get(`/api/jobs/${job_id}`)).json()).status).toBe("succeeded");
  const { batch } = await (await page.request.get(`/api/imports/${batch_id}`)).json() as S["BatchPreview"];
  await post(page, `/api/imports/${batch_id}/commit`, { expected_revision: batch.revision });
  const ids = async () => (await (await page.request.get(`/api/money/transactions?month=2026-12&account_id=${account.id}`)).json() as S["TransactionPage"]).total;

  await page.goto("/dinheiro/lancamentos?mes=2026-12");
  const opener = page.getByRole("button", { name: /^Possíveis repetidos/ });
  await expect(opener).toBeVisible();
  if (shots) await page.screenshot({ path: `${shots}/aviso-1280-claro.png` });
  await opener.focus();
  await page.keyboard.press("Enter");
  const sheet = page.getByRole("dialog", { name: "Possíveis repetidos" });
  await expect(sheet.getByText("Mesmo valor, um dia de diferença, nomes parecidos.")).toBeVisible();
  await expect(sheet.getByText("Provável", { exact: true })).toBeVisible();
  // O lançado à mão tem categoria, então é ele que o app sugere manter.
  await expect(sheet.getByRole("radio", { name: "Fica este", checked: true })).toHaveAccessibleDescription(/Padaria Exemplo.*Padaria e café/);
  // Antes do clique, a tela diz qual sai e o efeito nos totais.
  await expect(sheet.getByRole("button", { name: "É o mesmo" })).toHaveAccessibleDescription(/PAG\*PADARIA EXEMPLO SAO PAULO, de 11\/12, será anulado e sairá dos totais\./);
  for (const [name, width, theme] of [["1280-claro", 1280, "light"], ["1280-escuro", 1280, "dark"], ["390-escuro", 390, "dark"], ["390-claro", 390, "light"]] as const) {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
    await page.evaluate((value) => document.documentElement.setAttribute("data-theme", value), theme);
    expect(await sheet.evaluate((node) => node.scrollWidth <= node.clientWidth)).toBe(true);
    expect((await new AxeBuilder({ page }).include("dialog").analyze()).violations).toEqual([]);
    if (shots) await page.screenshot({ path: `${shots}/comparacao-${name}.png` });
  }

  await sheet.getByRole("button", { name: "É o mesmo" }).click();
  await expect(sheet.getByRole("status")).toHaveText("PAG*PADARIA EXEMPLO SAO PAULO anulado.");
  expect(await ids()).toBe(1);
  if (shots) await page.screenshot({ path: `${shots}/depois-390-claro.png` });
  await sheet.getByRole("button", { name: "Desfazer", exact: true }).click();
  await expect(sheet.getByRole("status")).toHaveText("Decisão desfeita.");
  expect(await ids()).toBe(2);

  await sheet.getByRole("button", { name: "São diferentes" }).click();
  await expect(sheet.getByRole("status")).toHaveText("Os dois ficam.");
  expect(await ids()).toBe(2);
  await page.reload();
  await page.getByRole("button", { name: /repetidos/i }).click();
  await expect(sheet.getByText("Mesmo valor, um dia de diferença, nomes parecidos.")).toHaveCount(0);
  await sheet.getByText("Decididos", { exact: true }).click();
  await expect(sheet.getByText(/São diferentes$/)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: /repetidos/i })).toBeFocused();
});
