import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import type { components } from "../src/api/types";

type S = components["schemas"];
const headers = { "X-TomorrowPath": "1" };
async function post<T>(page: Page, path: string, data: unknown): Promise<T> {
  const result = await page.request.post(path, { headers, data });
  expect(result.status(), await result.text()).toBe(201);
  return result.json();
}

test("lote real revisa a seleção, preserva outros meses/revisados e regra só vale na próxima importação", async ({ page }, info) => {
  const year = info.project.name === "celular" ? 2016 : 2015;
  const month = `${year}-10`;
  const tag = `${info.project.name}-${Date.now().toString(36)}`;
  const merchant = `LOJA FUTURA ${tag}`.toUpperCase();
  const account = await post<S["AccountOut"]>(page, "/api/money/accounts", { name: `Conta lote ${tag}`, kind: "corrente", opening_date: `${year}-01-01` });
  const category = await post<S["CategoryOut"]>(page, "/api/money/categories", { name: `Compras lote ${tag}`, type: "despesa" });
  const create = async (date: string, description: string, category_id?: number) => (await post<S["TransactionCreated"]>(page, "/api/money/transactions", {
    account_id: account.id, posted_on: date, description, amount_cents: -1000, kind: "despesa", category_id,
  })).transaction;
  const first = await create(`${month}-10`, `${merchant} (Parcela 01 de 03)`);
  const second = await create(`${month}-11`, `${merchant} (Parcela 02 de 03)`);
  const priorMonth = await create(`${year}-09-11`, merchant);
  const reviewed = await create(`${month}-12`, merchant, category.id);
  const patch = await page.request.patch(`/api/money/transactions/${reviewed.id}`, { headers, data: { expected_revision: reviewed.revision, review_state: "revisado" } });
  expect(patch.ok(), await patch.text()).toBe(true);
  const protectedItem = await patch.json();
  await page.goto(`/dinheiro/lancamentos?mes=${month}&conta=${account.id}&resolver=rapido`);
  const resolver = page.locator(".quick-resolver");
  const group = resolver.getByRole("group", { name: merchant, exact: true });
  await group.getByRole("checkbox", { name: "Selecionar grupo" }).check();
  await group.getByLabel(`Categoria de ${merchant}`, { exact: true }).selectOption(String(category.id));
  await group.getByRole("checkbox", { name: "Salvar regra para próximas importações" }).check();
  await resolver.getByRole("button", { name: "Categorizar e revisar 2", exact: true }).click();
  await expect(resolver.getByRole("status")).toContainText("2 lançamentos categorizados e revisados. 1 regra salva");
  const current = await (await page.request.get(`/api/money/transactions?account_id=${account.id}&limit=500`)).json() as S["TransactionPage"];
  expect(current.items.find(item => item.id === reviewed.id)).toMatchObject(protectedItem);
  expect(current.items.find(item => item.id === priorMonth.id)).toMatchObject({ review_state: "pendente", category_id: null, revision: priorMonth.revision });
  for (const id of [first.id, second.id]) expect(current.items.find(item => item.id === id)).toMatchObject({ review_state: "revisado", category_id: category.id });
  const source = readFileSync(new URL("../../tests/fixtures/ofx/conta-xml-utf8.ofx", import.meta.url), "utf8");
  const ofx = source
    .replace(/(<(?:DTSTART|DTEND|DTPOSTED|DTASOF)>)2026/g, (_, field: string) => `${field}${year}`)
    .replace(/<MEMO>[^<]*<\/MEMO>/, `<MEMO>${merchant}</MEMO>`);
  const preview = await page.request.post(`/api/imports/preview?account_id=${account.id}&format=ofx&filename=lote-${tag}.ofx`, { headers, data: Buffer.from(ofx) });
  expect(preview.status(), await preview.text()).toBe(202);
  const { batch_id, job_id } = await preview.json();
  if (job_id !== null) await expect.poll(async () => (await (await page.request.get(`/api/jobs/${job_id}`)).json()).status).toBe("succeeded");
  let batch: S["BatchPreview"];
  await expect.poll(async () => {
    batch = await (await page.request.get(`/api/imports/${batch_id}`)).json();
    return batch.batch.state;
  }).toBe("preview");
  expect(batch!.rows.find(row => row.description_original === merchant)).toMatchObject({ category_id: category.id, category_source: "regra" });
  const commit = await page.request.post(`/api/imports/${batch_id}/commit`, { headers, data: { expected_revision: batch!.batch.revision } });
  expect(commit.ok(), await commit.text()).toBe(true);
  const afterImport = await (await page.request.get(`/api/money/transactions?account_id=${account.id}&limit=500`)).json() as S["TransactionPage"];
  expect(afterImport.items.find(item => item.fitid === "X1")).toMatchObject({ category_id: category.id, category_source: "regra", review_state: "pendente" });
  expect(afterImport.items.find(item => item.id === reviewed.id)).toMatchObject(protectedItem);
});
