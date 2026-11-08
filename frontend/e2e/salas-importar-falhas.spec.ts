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

async function mockImport(page: import("@playwright/test").Page, fail: "import" | "undo" | "linked") {
  await page.route("**/api/settings", (route) => route.fulfill({ json: settings }));
  await page.route("**/api/rooms", (route) => route.fulfill({ json: [] }));
  await page.route("**/api/rooms/*/refresh*", (route) => route.fulfill({ json: empty("reading") }));
  await page.route("**/api/lists", (route) => route.fulfill({ json: [list] }));
  const reads = { count: 0 };
  await page.route("**/api/lists/51", (route) => {
    reads.count++;
    return route.fulfill({ json: { ...list, items: [], progress: { completed: 0, total: 0, abandoned: 0, percent: null } } });
  });
  await page.route("**/api/lists/51/import**", (route) => {
    const request = route.request();
    if (request.url().includes("/preview")) return route.fulfill({ json: { source: "letterboxd", new: 2, existing: 0, ignored: 0 } });
    if (request.method() === "DELETE") {
      return fail === "linked"
        ? route.fulfill({ status: 409, json: { code: "item_linked", message: "Remova o vínculo da meta antes de desfazer." } })
        : route.fulfill({ status: 500, json: { code: "internal_error", message: "Erro interno." } });
    }
    // Falha de rede depois do envio: o servidor pode ou não ter gravado.
    if (fail === "import") return route.abort("failed");
    return route.fulfill({ json: { source: "letterboxd", created: 2, existing: 0, ignored: 0, batch: "lote9" } });
  });
  return reads;
}
const watchlist = { name: "watchlist.csv", mimeType: "text/csv", buffer: Buffer.from("Date,Name,Year,Letterboxd URI" + String.fromCharCode(10)) };

test("importar CSV: falha sem resposta não diz que nada foi gravado e relê a lista", async ({ page }) => {
  const reads = await mockImport(page, "import");
  await page.goto("/listas/51");
  const section = page.getByRole("region", { name: "Importar de um arquivo" });
  await section.getByLabel("Arquivo CSV").setInputFiles(watchlist);
  await expect(section.getByRole("status")).toContainText("2 filmes novos do Letterboxd.");
  const before = reads.count;
  await section.getByRole("button", { name: "Importar" }).click();
  const alert = section.getByRole("alert");
  await expect(alert).toContainText("Não foi possível confirmar a importação. Ela pode já ter entrado, confira a lista.");
  await expect(alert).not.toContainText("Nada foi gravado");
  await expect.poll(() => reads.count).toBeGreaterThan(before);
});

test("desfazer importação: falha não diz que nada foi gravado", async ({ page }) => {
  const reads = await mockImport(page, "undo");
  await page.goto("/listas/51");
  const section = page.getByRole("region", { name: "Importar de um arquivo" });
  await section.getByLabel("Arquivo CSV").setInputFiles(watchlist);
  await section.getByRole("button", { name: "Importar" }).click();
  await expect(section.getByRole("status")).toContainText("2 filmes importados do Letterboxd.");
  const before = reads.count;
  await section.getByRole("button", { name: "Desfazer importação" }).click();
  const alert = section.getByRole("alert");
  await expect(alert).toContainText("Não foi possível confirmar se a importação foi desfeita. Confira a lista ou tente de novo.");
  await expect(alert).not.toContainText("Nada foi gravado");
  await expect(section.getByRole("button", { name: "Desfazer importação" })).toBeVisible();
  await expect.poll(() => reads.count).toBeGreaterThan(before);
});

test("desfazer importação: vínculo com meta é recusa certa, com o que fazer", async ({ page }) => {
  await mockImport(page, "linked");
  await page.goto("/listas/51");
  const section = page.getByRole("region", { name: "Importar de um arquivo" });
  await section.getByLabel("Arquivo CSV").setInputFiles(watchlist);
  await section.getByRole("button", { name: "Importar" }).click();
  await section.getByRole("button", { name: "Desfazer importação" }).click();
  const alert = section.getByRole("alert");
  await expect(alert).toContainText("Um item desta importação está ligado a uma meta. Remova o vínculo na meta e desfaça de novo. Os itens continuam na lista.");
  await expect(alert).not.toContainText("Não foi possível confirmar");
});
