import { expect, test } from "@playwright/test";

test("Contas mostra como corrigir uma troca de moeda recusada", async ({ page }, info) => {
  const name = `Corretora sintética ${info.project.name}`;
  const headers = { "X-TomorrowPath": "1" };
  const accounts = "/api/money/accounts";
  const created = await page.request.post(accounts, {
    headers, data: { name, kind: "investimento", currency: "BRL", opening_date: "2021-01-01" },
  });
  expect(created.status()).toBe(201);
  const { id } = await created.json();
  const entry = await page.request.post("/api/money/transactions", {
    headers, data: {
      account_id: id, posted_on: "2021-10-10", description: "Lançamento sintético",
      kind: "despesa", amount_cents: -2000,
    },
  });
  expect(entry.status()).toBe(201);

  await page.goto("/dinheiro/contas");
  await page.getByRole("button", { name: `Editar ${name}` }).click();
  const edit = page.getByRole("dialog", { name: `Editar ${name}` });
  await edit.getByLabel("Moeda").selectOption("USD");
  const rejected = page.waitForResponse(response =>
    response.url().endsWith(`${accounts}/${id}`) && response.request().method() === "PATCH");
  await edit.getByRole("button", { name: "Salvar conta" }).click();
  expect((await rejected).status()).toBe(422);
  await expect(edit.getByRole("alert")).toContainText("crie outra conta na moeda desejada");

  await edit.getByLabel("Moeda").selectOption("BRL");
  await edit.getByRole("button", { name: "Salvar conta" }).click();
  await expect(edit).toBeHidden();
});
