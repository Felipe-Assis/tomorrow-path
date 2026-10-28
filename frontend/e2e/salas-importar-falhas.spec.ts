// Falhas de HTTP viram console.error no navegador; por isso fora do guard de salas.spec.ts.
import { test, expect } from "@playwright/test";
import { settings } from "../tests/settings-data";

const list = { id: 51, title: "Para ver", domain: "filme", description: null, archived: false, revision: 1 };
const empty = (room: string) => ({
  room, reader_id: null, year: 2026, state: "unknown", title: null, message: null, last_consultation: null,
  fetched_at: null, last_attempt_at: null, error_code: null, stale: true, payload: null,
});

test("importar CSV: arquivo recusado diz o que houve e o que fazer", async ({ page }) => {
  await page.route("**/api/settings", (route) => route.fulfill({ json: settings }));
  await page.route("**/api/rooms", (route) => route.fulfill({ json: [] }));
  await page.route("**/api/rooms/*/refresh*", (route) => route.fulfill({ json: empty("reading") }));
  await page.route("**/api/lists", (route) => route.fulfill({ json: [list] }));
  await page.route("**/api/lists/51", (route) => route.fulfill({ json: { ...list, items: [], progress: { completed: 0, total: 0, abandoned: 0, percent: null } } }));
  await page.route("**/api/lists/51/import/preview", (route) => route.fulfill({ status: 400, json: { code: "list_layout_unknown", message: "Não foi possível ler o arquivo da lista." } }));
  await page.goto("/listas/51");
  const section = page.getByRole("region", { name: "Importar de um arquivo" });
  await section.getByLabel("Arquivo CSV").setInputFiles({ name: "avaliacoes.csv", mimeType: "text/csv", buffer: Buffer.from("Nome,Ano") });
  const alert = section.getByRole("alert");
  await expect(alert).toContainText("Esse arquivo não parece um export do Letterboxd, do IMDb ou do Trakt. Use o CSV da watchlist, do diário ou das avaliações.");
  await expect(alert.locator("svg")).toHaveCount(1);
  await expect(section.getByRole("button", { name: "Importar" })).toHaveCount(0);
});
