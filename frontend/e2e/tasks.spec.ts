import AxeBuilder from "@axe-core/playwright";
import type { APIRequestContext, Locator, Page, TestInfo } from "@playwright/test";
import { test, expect } from "./fixtures";

test("captura em até três toques, persiste e mantém datas distintas", async ({ page }, info) => {
  await page.goto("/hoje");
  const trigger = page.getByRole("button", { name: "Anotar", exact: true });
  let taps = 0;
  const open = info.project.name === "celular" ? () => trigger.tap() : () => trigger.click();
  await open(); taps++;
  const dialog = page.getByRole("dialog", { name: "Anotar tarefa" });
  await expect(dialog.getByLabel("Tarefa", { exact: true })).toBeFocused();
  const title = `Livros para doar ${info.project.name}`;
  await page.keyboard.insertText(title);
  const save = dialog.getByRole("button", { name: "Guardar tarefa" });
  if (info.project.name === "celular") await save.tap(); else await save.click();
  taps++;
  expect(taps).toBeLessThanOrEqual(3);
  await expect(dialog).not.toBeVisible();
  await expect(trigger).toBeFocused();
  await page.goto("/tempo/tarefas");
  const row = page.getByRole("listitem").filter({ has: page.getByRole("heading", { name: title, exact: true }) });
  await expect(row).toContainText("Não sei");
  await row.getByRole("button", { name: "Editar tarefa" }).click();
  const editor = page.getByRole("dialog", { name: "Editar tarefa" });
  await editor.getByLabel("Para quando").fill("2026-11-02");
  await editor.getByLabel("Prazo").fill("2026-11-06");
  await editor.getByLabel("Quanto tempo (min)", { exact: true }).fill("25");
  await editor.getByRole("button", { name: "Guardar tarefa" }).click();
  await expect(editor).not.toBeVisible();
  await expect(row).toContainText("02/11/2026");
  await expect(row).toContainText("06/11/2026");
  await row.getByRole("button", { name: "Marcar como feita" }).click();
  await expect(row).toContainText("Feita");
  await expect(row).toBeFocused();
  await row.getByRole("button", { name: "Reabrir tarefa" }).click();
  await expect(row).toContainText("Aberta");
  await row.getByRole("button", { name: "Deixar de lado" }).click();
  await expect(row).toContainText("Deixada de lado");
  await expect(page.getByRole("status").filter({ hasText: "Tarefa deixada de lado." })).toBeVisible();
  await page.getByLabel("Estado", { exact: true }).selectOption({ label: "Deixada de lado" });
  await expect(page).toHaveURL(/state=largada/);
  await page.reload();
  await expect(row).toContainText("Deixada de lado");
});

test("N abre a captura fora de campos e Escape restaura o foco", async ({ page }) => {
  await page.goto("/semana");
  const trigger = page.getByRole("button", { name: "Anotar", exact: true });
  await trigger.focus();
  await page.keyboard.press("n");
  const dialog = page.getByRole("dialog", { name: "Anotar tarefa" });
  await expect(dialog).toBeVisible();
  await page.keyboard.type("n23");
  await expect(dialog.getByLabel("Tarefa", { exact: true })).toHaveValue("n23");
  await expect(page).toHaveURL(/\/semana$/);
  await page.keyboard.press("Escape");
  await expect(trigger).toBeFocused();
  await page.evaluate(() => { document.documentElement.dataset.keys = "off"; });
  await page.keyboard.press("n");
  await expect(dialog).not.toBeVisible();
  await trigger.click();
  await expect(dialog).toBeVisible();
});

test("resposta perdida preserva rascunho e repete o mesmo id sem duplicar", async ({ page }) => {
  await page.goto("/hoje");
  const ids: string[] = [];
  let first = true;
  await page.route("**/api/time/tasks", async (route) => {
    if (route.request().method() !== "POST") return route.continue();
    ids.push(route.request().postDataJSON().client_id);
    if (first) {
      first = false;
      await route.fetch();
      return route.fulfill({ status: 200, contentType: "application/json", body: "null" });
    }
    await route.continue();
  });
  await page.getByRole("button", { name: "Anotar", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Tarefa", { exact: true }).fill("Tarefa com resposta perdida");
  await dialog.getByRole("button", { name: "Guardar tarefa" }).click();
  await expect(dialog.getByRole("alert")).toBeVisible();
  await expect(dialog.getByLabel("Tarefa", { exact: true })).toHaveValue("Tarefa com resposta perdida");
  await dialog.getByRole("button", { name: "Guardar tarefa" }).click();
  await expect(dialog).not.toBeVisible();
  expect(ids).toHaveLength(2);
  expect(ids[0]).toBe(ids[1]);
});

for (const status of [403, 409, 422]) {
  test(`captura libera correção após ${status} e permite outra tarefa sem recarregar`, async ({ page }, info) => {
    // Resposta HTTP no limite de fetch, sem gerar console.error de recurso no Chromium.
    await page.addInitScript((status) => {
      const fetch = window.fetch.bind(window);
      let first = true;
      window.fetch = async (input, init) => {
        if (first && input === "/api/time/tasks" && init?.method === "POST") {
          first = false;
          return new Response(JSON.stringify({ code: "rejected", message: "Confira os dados e tente de novo." }), { status });
        }
        return fetch(input, init);
      };
    }, status);
    await page.goto("/hoje");
    const trigger = page.getByRole("button", { name: "Anotar", exact: true });
    await trigger.click();
    const dialog = page.getByRole("dialog", { name: "Anotar tarefa" });
    const title = dialog.getByLabel("Tarefa", { exact: true });
    await title.fill("Primeira ideia");
    await dialog.getByRole("button", { name: "Guardar tarefa" }).click();
    await expect(title).toBeEnabled();
    await expect(dialog.getByRole("alert")).toHaveText("Confira os dados e tente de novo.");
    await title.fill("Ideia corrigida");
    await dialog.getByRole("button", { name: "Fechar sem guardar" }).click();
    await trigger.click();
    await expect(title).toBeEnabled();
    await expect(title).toHaveValue("");
    await expect(dialog.getByRole("alert")).not.toBeVisible();
    const saved = `Outra tarefa ${status} ${info.project.name}`;
    await title.fill(saved);
    await dialog.getByRole("button", { name: "Guardar tarefa" }).click();
    await expect(dialog).not.toBeVisible();
    await page.goto("/tempo/tarefas");
    await expect(page.getByRole("heading", { name: saved, exact: true })).toBeVisible();
  });
}

test("captura mantém tentativa após 503 e permite descartá-la explicitamente", async ({ page }, info) => {
  await page.addInitScript(() => {
    const fetch = window.fetch.bind(window);
    let first = true;
    window.fetch = async (input, init) => {
      if (first && input === "/api/time/tasks" && init?.method === "POST") {
        first = false;
        return new Response(JSON.stringify({ code: "unavailable", message: "Servidor indisponível." }), { status: 503 });
      }
      return fetch(input, init);
    };
  });
  await page.goto("/hoje");
  const trigger = page.getByRole("button", { name: "Anotar", exact: true });
  await trigger.click();
  const dialog = page.getByRole("dialog", { name: "Anotar tarefa" });
  const title = dialog.getByLabel("Tarefa", { exact: true });
  await title.fill("Tentativa incerta");
  await dialog.getByRole("button", { name: "Guardar tarefa" }).click();
  await expect(dialog.getByRole("alert")).toContainText("Não foi possível confirmar");
  await expect(title).toBeDisabled();
  await expect(dialog.getByRole("button", { name: "Fechar sem guardar" })).not.toBeVisible();
  await dialog.getByRole("button", { name: "Fechar", exact: true }).click();
  await trigger.click();
  await expect(title).toHaveValue("Tentativa incerta");
  await expect(title).toBeDisabled();
  await dialog.getByRole("button", { name: "Descartar esta tarefa" }).click();
  await expect(dialog).not.toBeVisible();
  await expect(trigger).toBeFocused();
  await trigger.click();
  await expect(title).toHaveValue("");
  await expect(title).toBeEnabled();
  await expect(dialog.getByRole("alert")).not.toBeVisible();
  await title.fill(`Depois de descartar ${info.project.name}`);
  await dialog.getByRole("button", { name: "Guardar tarefa" }).click();
  await expect(dialog).not.toBeVisible();
});

for (const theme of ["light", "dark"]) {
  test(`lista e captura acessíveis, sem rolagem lateral (${theme})`, async ({ page }, info) => {
    await page.addInitScript((value) => localStorage.setItem("tp.theme", value), theme);
    await page.goto("/tempo/tarefas");
    await expect(page.getByRole("heading", { level: 1, name: "Tarefas" })).toBeVisible();
    for (const open of [false, true]) {
      if (open) await page.getByRole("button", { name: "Anotar", exact: true }).click();
      const result = await new AxeBuilder({ page }).analyze();
      expect(result.violations.filter((v) => ["serious", "critical"].includes(v.impact!))).toEqual([]);
      const sizes = await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth]);
      expect(sizes[0]).toBeLessThanOrEqual(sizes[1]);
      if (info.project.name !== "celular") continue;
      const small = await page.locator(open ? "dialog" : "main").evaluate((root) =>
        [...root.querySelectorAll<HTMLElement>("button, input, select, a[href]")]
          .filter((element) => element.checkVisibility())
          .map((element) => ({ text: element.textContent, box: element.getBoundingClientRect() }))
          .filter(({ box }) => box.width < 44 || box.height < 44).map(({ text }) => text),
      );
      expect(small).toEqual([]);
    }
    await page.screenshot({ path: info.outputPath(`2.2-capture-${theme}.png`) });
  });
}

test("filtro fica na URL e desfazer devolve a tarefa retirada", async ({ page }, info) => {
  const title = `Filtro e desfazer ${info.project.name}`;
  await page.goto("/tempo/tarefas?state=aberta&planned_on=2026-12-01");
  await page.getByRole("button", { name: "Anotar", exact: true }).click();
  await page.getByRole("dialog").getByLabel("Tarefa", { exact: true }).fill(title);
  await page.getByRole("button", { name: "Guardar tarefa" }).click();
  await expect(page.getByRole("dialog")).not.toBeVisible();
  await page.getByRole("button", { name: "Limpar filtros" }).click();
  const row = page.getByRole("listitem").filter({ has: page.getByRole("heading", { name: title, exact: true }) });
  await row.getByRole("button", { name: "Editar tarefa" }).click();
  await page.getByRole("dialog").getByLabel("Para quando").fill("2026-12-01");
  await page.getByRole("dialog").getByRole("button", { name: "Guardar tarefa" }).click();
  await expect(page.getByRole("dialog")).not.toBeVisible();
  await page.getByLabel("Estado", { exact: true }).selectOption("aberta");
  await page.locator(".tasks__filters").getByLabel("Para quando", { exact: true }).fill("2026-12-01");
  await expect(page).toHaveURL(/state=aberta&planned_on=2026-12-01/);
  await page.reload();
  await expect(row).toBeVisible();
  await row.getByRole("button", { name: "Marcar como feita" }).click();
  await expect(row).not.toBeVisible();
  await expect(page.getByRole("button", { name: "Desfazer", exact: true })).toBeFocused();
  await page.keyboard.press("Control+z");
  await expect(row).toBeVisible();
  await expect(row).toBeFocused();
  await expect(page.getByRole("button", { name: "Desfazer", exact: true })).not.toBeVisible();
});

test("desfazer a reabertura preserva o instante de conclusão", async ({ page, request }, info) => {
  const title = `Desfazer reabertura ${info.project.name}`;
  const data = { title, planned_on: "2026-12-04" };
  const task = await (await request.post("/api/time/tasks", { headers: LOCAL, data })).json();
  const path = `/api/time/tasks/${task.id}`;
  const done = await (await request.patch(path, {
    headers: LOCAL, data: { state: "feita", expected_revision: task.revision },
  })).json();
  expect(done.done_at).toBeTruthy();
  await page.goto(`/tempo/tarefas?planned_on=${data.planned_on}`);
  const row = page.getByRole("listitem").filter({ hasText: title });
  await row.getByRole("button", { name: "Reabrir tarefa" }).click();
  await expect(row).toContainText("Aberta");
  const restored = page.waitForResponse(response =>
    response.url().endsWith(path) && response.request().method() === "PATCH");
  await page.getByRole("button", { name: "Desfazer", exact: true }).click();
  expect((await (await restored).json()).done_at).toBe(done.done_at);
  await expect(row).toContainText("Feita");
});

test("carregamento, erro inicial e dados desatualizados preservam a lista", async ({ page }) => {
  let release!: () => void;
  let mode: "waiting" | "error" | "success" = "waiting";
  const waiting = new Promise<void>((resolve) => { release = resolve; });
  await page.route("**/api/time/tasks?*", async (route) => {
    if (mode === "waiting") await waiting;
    if (mode === "error") return route.fulfill({ status: 200, contentType: "application/json", body: "null" });
    return route.fulfill({ json: { total: 1, limit: 50, offset: 0, items: [{
      id: 9876, client_id: "00000000-0000-4000-8000-000000000001", title: "Tarefa sintética em cache", state: "aberta",
      planned_on: null, due_on: null, estimate_min: null, actual_min: null, done_at: null,
      revision: 1, created_at: "2026-10-26T12:00:00Z", updated_at: "2026-10-26T12:00:00Z",
    }] } });
  });
  await page.goto("/tempo/tarefas");
  await expect(page.getByRole("status").filter({ hasText: "Carregando tarefas…" })).toBeVisible();
  mode = "error"; release();
  await expect(page.getByRole("alert")).toContainText("Não foi possível carregar as tarefas");
  mode = "success";
  await page.getByRole("button", { name: "Tentar de novo" }).click();
  await expect(page.getByRole("heading", { name: "Tarefa sintética em cache" })).toBeVisible();
  mode = "error";
  await page.evaluate(() => { window.dispatchEvent(new Event("offline")); window.dispatchEvent(new Event("online")); });
  await expect(page.getByRole("alert")).toContainText("Os dados podem estar desatualizados");
  await expect(page.getByRole("heading", { name: "Tarefa sintética em cache" })).toBeVisible();
});

const LOCAL = { "X-TomorrowPath": "1" };

function civil(offset: number) {
  const day = new Date(`${new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date())}T12:00:00Z`);
  day.setUTCDate(day.getUTCDate() + offset);
  return day.toISOString().slice(0, 10);
}

test("Amanhã, Sem data e Quanto tempo chegam ao servidor (C-1)", async ({ page }, info) => {
  const sent: Record<string, unknown>[] = [];
  await page.route("**/api/time/tasks", (route) => {
    if (route.request().method() === "POST") sent.push(route.request().postDataJSON());
    return route.continue();
  });
  await page.goto("/tempo/tarefas");
  const dialog = page.getByRole("dialog", { name: "Anotar tarefa" });
  for (const [when, time] of [["Amanhã", "30 min"], ["Sem data", "1 h"]]) {
    await page.getByRole("button", { name: "Anotar", exact: true }).click();
    await dialog.getByLabel("Tarefa", { exact: true }).fill(`${when} ${info.project.name} C-1`);
    await dialog.getByRole("button", { name: when, exact: true }).click();
    await dialog.getByRole("button", { name: time, exact: true }).click();
    await dialog.getByRole("button", { name: "Guardar tarefa" }).click();
    await expect(dialog).not.toBeVisible();
  }
  expect(sent.map(({ planned_on, estimate_min }) => [planned_on, estimate_min])).toEqual([[civil(1), 30], [null, 60]]);
  const row = page.getByRole("listitem").filter({ has: page.getByRole("heading", { name: `Amanhã ${info.project.name} C-1`, exact: true }) });
  await expect(row).toContainText("30 min");
});

test("Esc, clique fora e Fechar sem guardar limpam a captura, inclusive a área (C-1)", async ({ page }) => {
  await page.route("**/api/goals/areas", (route) => route.fulfill({ json: [
    { id: 1, name: "Casa", position: 0, archived: false, revision: 1 },
    { id: 2, name: "Antiga", position: 1, archived: true, revision: 1 },
  ] }));
  await page.goto("/semana");
  const dialog = page.getByRole("dialog", { name: "Anotar tarefa" });
  const leaves = [
    () => page.keyboard.press("Escape"),
    () => page.mouse.click(5, 5),
    () => dialog.getByRole("button", { name: "Fechar sem guardar" }).click(),
  ];
  for (const leave of leaves) {
    await page.getByRole("button", { name: "Anotar", exact: true }).click();
    await dialog.getByLabel("Tarefa", { exact: true }).fill("Rascunho sintético");
    await dialog.getByRole("button", { name: "Amanhã", exact: true }).click();
    await dialog.getByRole("button", { name: "15 min", exact: true }).click();
    await expect(dialog.getByLabel("Área da vida").locator("option")).toHaveText(["Sem área", "Casa"]);
    await dialog.getByLabel("Área da vida").selectOption({ label: "Casa" });
    await leave();
    await expect(dialog).not.toBeVisible();
    await page.getByRole("button", { name: "Anotar", exact: true }).click();
    await expect(dialog.getByLabel("Tarefa", { exact: true })).toHaveValue("");
    await expect(dialog.getByLabel("Área da vida")).toHaveValue("");
    await expect(dialog.getByRole("button", { name: "Hoje", exact: true })).toHaveAttribute("aria-pressed", "true");
    await expect(dialog.getByRole("button", { name: "Não sei", exact: true })).toHaveAttribute("aria-pressed", "true");
    await page.keyboard.press("Escape");
    await expect(dialog).not.toBeVisible();
  }
});

test("áreas que não carregam deixam a captura com Sem área (C-1)", async ({ page }) => {
  await page.route("**/api/goals/areas", (route) => route.fulfill({ status: 200, contentType: "application/json", body: "null" }));
  await page.goto("/semana");
  await page.getByRole("button", { name: "Anotar", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Anotar tarefa" });
  await expect(dialog.getByText("Não deu para carregar as áreas.")).toBeVisible();
  await expect(dialog.getByLabel("Área da vida")).toHaveValue("");
});

/** Captura com uma área sintética e a sugestão de tarefas parecidas presa até `release()`. */
async function heldSuggestion(page: Page, request: APIRequestContext, info: TestInfo, body: (parts: {
  dialog: Locator; select: Locator; line: Locator; name: string; release: () => void;
}) => Promise<void>) {
  const name = `Área N-2 ${info.project.name} ${Date.now()}`;
  const area = await (await request.post("/api/goals/areas", { headers: LOCAL, data: { name } })).json();
  let release!: () => void;
  const held = new Promise<void>((resolve) => { release = resolve; });
  await page.route("**/api/time/tasks/suggest?**", async (route) => {
    await held;
    await route.fulfill({ json: { based_on: 3, estimate_min: 30, area_id: area.id } });
  });
  try {
    await page.goto("/semana");
    await page.getByRole("button", { name: "Anotar", exact: true }).click();
    const dialog = page.getByRole("dialog", { name: "Anotar tarefa" });
    const select = dialog.getByLabel("Área da vida");
    await expect(select.locator("option", { hasText: name })).toHaveCount(1);
    const asked = page.waitForRequest("**/api/time/tasks/suggest?**");
    await dialog.getByLabel("Tarefa", { exact: true }).fill("Regar as plantas");
    await asked;
    await body({ dialog, select, line: dialog.locator(".quick-capture__suggest"), name, release });
  } finally {
    release();
    const current = (await (await request.get("/api/goals/areas")).json()).find((a: { id: number }) => a.id === area.id);
    await request.patch(`/api/goals/areas/${area.id}`, { headers: LOCAL, data: { expected_revision: current.revision, archived: true } });
  }
}

test("tempo e área das parecidas só entram com um toque (N-2)", async ({ page, request }, info) => {
  await heldSuggestion(page, request, info, async ({ dialog, select, line, name, release }) => {
    release();
    await expect(line).toContainText(`Como nas últimas 3: 30 min, ${name}`);
    await expect(select).toHaveValue("");
    await expect(dialog.getByRole("button", { name: "Não sei", exact: true })).toHaveAttribute("aria-pressed", "true");
    await dialog.getByText("De onde veio", { exact: true }).click();
    await expect(dialog.getByText(/pelo menos metade das palavras em comum/)).toBeVisible();
    await line.getByRole("button", { name: "Usar", exact: true }).click();
    await expect(select.locator("option:checked")).toHaveText(name);
    await expect(dialog.getByRole("button", { name: "30 min", exact: true })).toHaveAttribute("aria-pressed", "true");
    await expect(dialog.getByLabel("Tarefa", { exact: true })).toBeFocused();
    await expect(line).toBeEmpty();
  });
});

test("a sugestão que chega depois não mexe no que já foi escolhido (N-2)", async ({ page, request }, info) => {
  await heldSuggestion(page, request, info, async ({ dialog, line, name, release }) => {
    await dialog.getByRole("button", { name: "1 h", exact: true }).click();
    release();
    await expect(line).toContainText(`Como nas últimas 3: ${name}`);
    await expect(line).not.toContainText("30 min");
    await expect(dialog.getByRole("button", { name: "1 h", exact: true })).toHaveAttribute("aria-pressed", "true");
  });
});

test("editar a área em Tarefas mostra o nome na lista e marca a arquivada (C-1)", async ({ page, request }, info) => {
  const name = `Área C-1 ${info.project.name} ${Date.now()}`;
  const area = await (await request.post("/api/goals/areas", { headers: LOCAL, data: { name } })).json();
  const old = await (await request.post("/api/goals/areas", { headers: LOCAL, data: { name: `${name} velha` } })).json();
  const title = `Tarefa com área ${info.project.name} ${Date.now()}`;
  const created = await request.post("/api/time/tasks", { headers: LOCAL, data: { title, area_id: old.id } });
  expect(created.status()).toBe(201);
  expect((await request.patch(`/api/goals/areas/${old.id}`, { headers: LOCAL, data: { expected_revision: old.revision, archived: true } })).status()).toBe(200);
  try {
    await page.goto("/tempo/tarefas");
    const row = page.getByRole("listitem").filter({ has: page.getByRole("heading", { name: title, exact: true }) });
    await expect(row).toContainText(`${name} velha`);
    await row.getByRole("button", { name: "Editar tarefa" }).click();
    const editor = page.getByRole("dialog", { name: "Editar tarefa" });
    const select = editor.getByLabel("Área da vida");
    await expect(select.locator("option:checked")).toHaveText(`${name} velha (arquivada)`);
    await select.selectOption({ label: name });
    await editor.getByRole("button", { name: "Guardar tarefa" }).click();
    await expect(editor).not.toBeVisible();
    await expect(row.getByText(name, { exact: true })).toBeVisible();
  } finally {
    // O banco e2e é compartilhado: a área sintética não fica ativa para os outros testes.
    const current = (await (await request.get("/api/goals/areas")).json()).find((a: { id: number }) => a.id === area.id);
    await request.patch(`/api/goals/areas/${area.id}`, { headers: LOCAL, data: { expected_revision: current.revision, archived: true } });
  }
});

test("o evento tp:tarefas-mudaram atualiza a lista (C-1)", async ({ page, request }, info) => {
  await page.goto("/tempo/tarefas");
  await expect(page.getByRole("heading", { level: 1, name: "Tarefas" })).toBeVisible();
  await expect(page.getByRole("status").filter({ hasText: "Carregando tarefas…" })).not.toBeVisible();
  const title = `Do app desktop ${info.project.name} ${Date.now()}`;
  expect((await request.post("/api/time/tasks", { headers: LOCAL, data: { title } })).status()).toBe(201);
  await page.evaluate(() => window.dispatchEvent(new Event("tp:tarefas-mudaram")));
  await expect(page.getByRole("heading", { name: title, exact: true })).toBeVisible();
});

test("estado vazio de Tarefas abre a captura (C-1)", async ({ page }) => {
  await page.route("**/api/time/tasks?*", (route) => route.fulfill({ json: { items: [], total: 0, limit: 50, offset: 0 } }));
  await page.goto("/tempo/tarefas");
  await page.getByRole("button", { name: "Anotar tarefa", exact: true }).click();
  await expect(page.getByRole("dialog", { name: "Anotar tarefa" })).toBeVisible();
});

// Colar dispara o evento de verdade, com a área de transferência sintética (C-3).
async function paste(field: import("@playwright/test").Locator, text: string) {
  await field.focus();
  await field.evaluate((element, value) => {
    const data = new DataTransfer();
    data.setData("text/plain", value);
    element.dispatchEvent(new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true }));
  }, text);
}

async function created(request: import("@playwright/test").APIRequestContext, tag: string) {
  // O banco do e2e é compartilhado: percorre todas as páginas.
  const items: { title: string; planned_on: string | null; estimate_min: number | null }[] = [];
  for (let offset = 0; ; offset += 100) {
    const page = await (await request.get(`/api/time/tasks?limit=100&offset=${offset}`)).json();
    items.push(...page.items);
    if (offset + 100 >= page.total) break;
  }
  return items.filter((task) => task.title.endsWith(tag));
}

test("colar várias linhas vira lista editável e cria uma tarefa por linha, sem marcador (C-3)", async ({ page, request }, info) => {
  const tag = `C3 ${info.project.name}`;
  await page.goto("/hoje");
  await page.getByRole("button", { name: "Anotar", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Anotar tarefa" });
  await paste(dialog.getByLabel("Tarefa", { exact: true }), [`- Pão ${tag}`, `* Luz ${tag}`, "", `• Escola ${tag}`, `[ ] Livro ${tag}`, `1. Banco ${tag}`, `2) Farmácia ${tag}`].join("\r\n"));
  await expect(dialog.getByText("6 tarefas", { exact: true })).toBeVisible();
  await expect(dialog.getByLabel("Tarefa 1", { exact: true })).toBeFocused();
  await expect(dialog.getByLabel("Tarefa 1", { exact: true })).toHaveValue(`Pão ${tag}`);
  await dialog.getByLabel("Tarefa 2", { exact: true }).fill(`Conta de luz ${tag}`);
  await dialog.getByRole("button", { name: "Tirar tarefa 4 da lista" }).click();
  await expect(dialog.getByText("5 tarefas", { exact: true })).toBeVisible();
  await expect(dialog.getByLabel("Tarefa 4", { exact: true })).toBeFocused();
  // Os campos comuns valem para todas.
  await dialog.getByRole("button", { name: "Amanhã" }).click();
  await dialog.getByRole("button", { name: "30 min" }).click();
  await dialog.getByRole("button", { name: "Guardar 5 tarefas" }).click();
  await expect(dialog).not.toBeVisible();
  await expect(page.getByText("5 tarefas guardadas.", { exact: true })).toBeAttached();
  const tasks = await created(request, tag);
  expect(tasks.map((t) => t.title).sort()).toEqual([`Banco ${tag}`, `Conta de luz ${tag}`, `Escola ${tag}`, `Farmácia ${tag}`, `Pão ${tag}`]);
  expect(new Set(tasks.map((t) => t.planned_on)).size).toBe(1);
  expect(tasks[0].planned_on).not.toBeNull();
  expect(tasks.every((t) => t.estimate_min === 30)).toBe(true);
});

test("uma linha só segue como hoje e Esc volta da lista ao campo único (C-3)", async ({ page }) => {
  await page.goto("/hoje");
  await page.getByRole("button", { name: "Anotar", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Anotar tarefa" });
  const field = dialog.getByLabel("Tarefa", { exact: true });
  await paste(field, "Uma\nDuas");
  await expect(dialog.getByText("2 tarefas", { exact: true })).toBeVisible();
  await expect(dialog.getByText("Cada linha vira uma tarefa. Esc volta para uma tarefa só.", { exact: true })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeVisible();
  await expect(field).toBeFocused();
  await expect(field).toHaveValue("");
  await expect(dialog.getByRole("button", { name: "Guardar tarefa", exact: true })).toBeVisible();
  await page.keyboard.insertText("Só uma linha");
  await paste(field, "- outra coisa\n\n");
  await expect(dialog.getByRole("list")).toHaveCount(0);
  await expect(dialog.getByRole("button", { name: "Guardar tarefa", exact: true })).toBeVisible();
});

test("linha com 501 caracteres fica de fora e as outras entram (C-3)", async ({ page, request }, info) => {
  const tag = `C3 longa ${info.project.name}`;
  const long = `${"x".repeat(501 - tag.length - 1)} ${tag}`;
  expect(long).toHaveLength(501);
  await page.goto("/hoje");
  await page.getByRole("button", { name: "Anotar", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Anotar tarefa" });
  await paste(dialog.getByLabel("Tarefa", { exact: true }), `Primeira ${tag}\n${long}\nTerceira ${tag}`);
  // O título conta todas as linhas e diz quantas ficam de fora; o botão conta só as que vão (C-3 B6).
  await expect(dialog.getByText("3 tarefas, 1 fica de fora", { exact: true })).toBeVisible();
  await expect(dialog.getByLabel("Tarefa 2", { exact: true })).toHaveAttribute("aria-invalid", "true");
  await expect(dialog.getByText("Passa de 500 caracteres e não vai ser guardada.", { exact: true })).toBeVisible();
  await dialog.getByRole("button", { name: "Guardar 2 tarefas" }).click();
  await expect(dialog).not.toBeVisible();
  expect((await created(request, tag)).map((t) => t.title).sort()).toEqual([`Primeira ${tag}`, `Terceira ${tag}`]);
});

test("falha de rede no meio: diz quantas entraram e o reenvio usa os mesmos ids sem duplicar (C-3)", async ({ page, request }, info) => {
  const tag = `C3 rede ${info.project.name}`;
  // A terceira chega ao servidor, mas a resposta se perde como numa queda de rede.
  await page.addInitScript(() => {
    const fetch = window.fetch.bind(window);
    const ids: string[] = [];
    (window as unknown as { __ids: string[] }).__ids = ids;
    window.fetch = async (input, init) => {
      if (input === "/api/time/tasks" && init?.method === "POST") {
        ids.push(JSON.parse(String(init.body)).client_id);
        if (ids.length === 3) { await fetch(input, init); throw new TypeError("Failed to fetch"); }
      }
      return fetch(input, init);
    };
  });
  await page.goto("/hoje");
  await page.getByRole("button", { name: "Anotar", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Anotar tarefa" });
  await paste(dialog.getByLabel("Tarefa", { exact: true }), [1, 2, 3, 4, 5].map((n) => `- Item ${n} ${tag}`).join("\n"));
  await dialog.getByRole("button", { name: "Guardar 5 tarefas" }).click();
  await expect(dialog.getByRole("alert")).toHaveText("2 tarefas entraram. Não foi possível confirmar se a próxima foi guardada. Tente guardar de novo.");
  // O botão ficou desabilitado no envio: o foco vai para o aviso, não para o <body> (C-3 B1).
  await expect(dialog.getByRole("alert")).toBeFocused();
  // Com a lista travada, o Esc fecha a folha: a dica do Esc some (C-3 B2).
  await expect(dialog.getByText("Cada linha vira uma tarefa.", { exact: true })).toBeVisible();
  await expect(dialog.getByText(/Esc volta/)).toHaveCount(0);
  await expect(dialog.getByText("3 tarefas", { exact: true })).toBeVisible();
  await expect(dialog.getByLabel("Tarefa 1", { exact: true })).toHaveValue(`Item 3 ${tag}`);
  await expect(dialog.getByLabel("Tarefa 1", { exact: true })).toBeDisabled();
  await expect(dialog.getByRole("button", { name: "Descartar estas tarefas" })).toBeVisible();
  await dialog.getByRole("button", { name: "Guardar 3 tarefas" }).click();
  await expect(dialog).not.toBeVisible();
  await expect(page.getByText("3 tarefas guardadas.", { exact: true })).toBeAttached();
  const ids = await page.evaluate(() => (window as unknown as { __ids: string[] }).__ids);
  expect(ids).toHaveLength(6);
  expect(ids[3]).toBe(ids[2]);
  expect(new Set(ids).size).toBe(5);
  expect((await created(request, tag)).map((t) => t.title).sort()).toEqual([1, 2, 3, 4, 5].map((n) => `Item ${n} ${tag}`));
});

test("lista travada por resposta perdida sobrevive a Fechar e Reabrir e reenvia sem duplicar (FX-2)", async ({ page, request }, info) => {
  const tag = `FX2 reabrir ${info.project.name}`;
  await page.addInitScript(() => {
    const fetch = window.fetch.bind(window);
    let posts = 0;
    window.fetch = async (input, init) => {
      if (input === "/api/time/tasks" && init?.method === "POST" && ++posts === 2) { await fetch(input, init); throw new TypeError("Failed to fetch"); }
      return fetch(input, init);
    };
  });
  await page.goto("/hoje");
  await page.getByRole("button", { name: "Anotar", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Anotar tarefa" });
  await paste(dialog.getByLabel("Tarefa", { exact: true }), [1, 2, 3].map((n) => `Item ${n} ${tag}`).join("\n"));
  await dialog.getByRole("button", { name: "Guardar 3 tarefas" }).click();
  await expect(dialog.getByRole("alert")).toHaveText("1 tarefa entrou. Não foi possível confirmar se a próxima foi guardada. Tente guardar de novo.");
  await dialog.getByRole("button", { name: "Fechar", exact: true }).click();
  await expect(dialog).not.toBeVisible();
  await page.getByRole("button", { name: "Anotar", exact: true }).click();
  await expect(dialog.getByText("2 tarefas", { exact: true })).toBeVisible();
  await expect(dialog.getByLabel("Tarefa 1", { exact: true })).toHaveValue(`Item 2 ${tag}`);
  await expect(dialog.getByLabel("Tarefa 1", { exact: true })).toBeDisabled();
  await dialog.getByRole("button", { name: "Guardar 2 tarefas" }).click();
  await expect(dialog).not.toBeVisible();
  expect((await created(request, tag)).map((t) => t.title).sort()).toEqual([1, 2, 3].map((n) => `Item ${n} ${tag}`));
});

test("recusa no meio para, mantém as que faltam e libera a edição (C-3)", async ({ page, request }, info) => {
  const tag = `C3 recusa ${info.project.name}`;
  await page.addInitScript(() => {
    const fetch = window.fetch.bind(window);
    let posts = 0;
    window.fetch = async (input, init) => {
      if (input === "/api/time/tasks" && init?.method === "POST" && ++posts === 2)
        return new Response(JSON.stringify({ code: "rejected", message: "Confira os dados e tente de novo." }), { status: 422 });
      return fetch(input, init);
    };
  });
  await page.goto("/hoje");
  await page.getByRole("button", { name: "Anotar", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Anotar tarefa" });
  await paste(dialog.getByLabel("Tarefa", { exact: true }), `A ${tag}\nB ${tag}\nC ${tag}`);
  await dialog.getByRole("button", { name: "Guardar 3 tarefas" }).click();
  await expect(dialog.getByRole("alert")).toHaveText("1 tarefa entrou. Confira os dados e tente de novo.");
  await expect(dialog.getByRole("alert")).toBeFocused();
  await expect(dialog.getByText("2 tarefas", { exact: true })).toBeVisible();
  await expect(dialog.getByLabel("Tarefa 1", { exact: true })).toBeEnabled();
  await dialog.getByLabel("Tarefa 1", { exact: true }).fill(`B corrigida ${tag}`);
  await dialog.getByRole("button", { name: "Guardar 2 tarefas" }).click();
  await expect(dialog).not.toBeVisible();
  expect((await created(request, tag)).map((t) => t.title).sort()).toEqual([`A ${tag}`, `B corrigida ${tag}`, `C ${tag}`]);
});

test("lista longa: Guardar fica visível, só a lista rola e as contagens batem (C-3 B6)", async ({ page }, info) => {
  if (info.project.name !== "celular") await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/hoje");
  await page.getByRole("button", { name: "Anotar", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Anotar tarefa" });
  const lines = Array.from({ length: 14 }, (_, n) => `- Item ${n + 1} da lista longa`);
  lines.splice(5, 0, `- ${"y".repeat(501)}`);
  await paste(dialog.getByLabel("Tarefa", { exact: true }), lines.join("\n"));
  await expect(dialog.getByText("15 tarefas, 1 fica de fora", { exact: true })).toBeVisible();
  const save = dialog.getByRole("button", { name: "Guardar 14 tarefas" });
  const boxes = await dialog.evaluate((root) => {
    const list = root.querySelector(".quick-capture__lines")!;
    const button = [...root.querySelectorAll("button")].find((item) => item.textContent === "Guardar 14 tarefas")!.getBoundingClientRect();
    const sheet = root.getBoundingClientRect();
    return { sheetScrolls: root.scrollHeight > root.clientHeight + 1, listScrolls: list.scrollHeight > list.clientHeight,
      buttonInside: button.top >= sheet.top && button.bottom <= sheet.bottom && sheet.bottom <= innerHeight + 1 };
  });
  expect(boxes).toEqual({ sheetScrolls: false, listScrolls: true, buttonInside: true });
  await expect(save).toBeInViewport();
  await page.screenshot({ path: info.outputPath("c3-lista-longa.png") });
  // Todas fora: o botão não promete "0 tarefas".
  for (let n = 15; n >= 1; n -= 1) if (n !== 6) await dialog.getByRole("button", { name: `Tirar tarefa ${n} da lista` }).click();
  await expect(dialog.getByText("1 tarefa, 1 fica de fora", { exact: true })).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Nenhuma tarefa para guardar" })).toBeDisabled();
});

for (const theme of ["light", "dark"]) {
  test(`lista colada acessível, sem rolagem lateral (${theme}) (C-3)`, async ({ page }, info) => {
    await page.goto("/hoje");
    await page.getByRole("button", { name: "Anotar", exact: true }).click();
    const dialog = page.getByRole("dialog", { name: "Anotar tarefa" });
    await paste(dialog.getByLabel("Tarefa", { exact: true }), `- Pão\n- ${"z".repeat(501)}\n- Ligar para a escola`);
    await expect(dialog.getByText("3 tarefas, 1 fica de fora", { exact: true })).toBeVisible();
    // A preferência do banco reaplica o tema ao carregar; por isso ele entra depois, direto no documento.
    await page.evaluate((value) => { document.documentElement.dataset.theme = value; }, theme);
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
    const result = await new AxeBuilder({ page }).analyze();
    expect(result.violations.filter((v) => ["serious", "critical"].includes(v.impact!))).toEqual([]);
    const sizes = await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth]);
    expect(sizes[0]).toBeLessThanOrEqual(sizes[1]);
    if (info.project.name === "celular") {
      const small = await dialog.evaluate((root) =>
        [...root.querySelectorAll<HTMLElement>("button, input, select")]
          .filter((element) => element.checkVisibility())
          .map((element) => ({ text: element.getAttribute("aria-label") ?? element.textContent, box: element.getBoundingClientRect() }))
          .filter(({ box }) => box.width < 44 || box.height < 44).map(({ text }) => text));
      expect(small).toEqual([]);
    }
    await page.screenshot({ path: info.outputPath(`c3-lista-${theme}.png`) });
  });
}

test("filtro sem resultado diz que há filtro e limpa de volta ao Estado", async ({ page }, info) => {
  // Lista simulada: com filtro vem vazia, sem filtro vem uma tarefa. O banco do e2e é compartilhado.
  const task = { id: 901, title: "Comprar pilhas", state: "aberta", planned_on: null, due_on: null, estimate_min: null, actual_min: null, area_id: null, source: "manual", revision: 1 };
  await page.route(/\/api\/time\/tasks\?/, (route) => {
    const filtered = new URL(route.request().url()).searchParams.has("state");
    return route.fulfill({ json: { items: filtered ? [] : [task], total: filtered ? 0 : 1, limit: 50, offset: 0 } });
  });
  await page.goto("/tempo/tarefas?state=largada");
  const empty = page.locator(".empty-state");
  await expect(empty.getByRole("heading", { name: "Nenhuma tarefa com esses filtros" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Nenhuma tarefa ainda" })).toHaveCount(0);
  expect((await new AxeBuilder({ page }).analyze()).violations.filter((item) => ["serious", "critical"].includes(item.impact ?? ""))).toEqual([]);
  await page.screenshot({ path: info.outputPath("tarefas-filtro-vazio.png"), fullPage: true });
  await empty.getByRole("button", { name: "Ver todas as tarefas" }).click();
  await expect(page).toHaveURL(/\/tempo\/tarefas$/);
  await expect(page.getByRole("heading", { name: "Comprar pilhas" })).toBeVisible();
  await expect(page.getByLabel("Estado", { exact: true })).toBeFocused();
});

for (const theme of ["light", "dark"] as const) {
  test(`página depois do fim não fala em filtro e volta à primeira (${theme})`, async ({ page }, info) => {
    const response = await page.request.get("/api/settings");
    await expect(response).toBeOK();
    const settings = { ...(await response.json()), theme };
    await page.route("**/api/settings", (route) => {
      if (route.request().method() !== "GET") return route.continue();
      return route.fulfill({ json: settings });
    });
    // Lista simulada com 3 tarefas: offset além do fim vem vazio, como a API responde.
    const task = { id: 902, title: "Trocar a lâmpada", state: "aberta", planned_on: null, due_on: null, estimate_min: null, actual_min: null, area_id: null, source: "manual", revision: 1 };
    await page.route(/\/api\/time\/tasks\?/, (route) => {
      const offset = Number(new URL(route.request().url()).searchParams.get("offset") ?? 0);
      return route.fulfill({ json: { items: offset ? [] : [task], total: 3, limit: 50, offset } });
    });
    await page.goto("/tempo/tarefas?offset=50");
    const empty = page.locator(".empty-state");
    await expect(empty.getByRole("heading", { name: "Esta página fica depois do fim da lista" })).toBeVisible();
    await expect(empty).toContainText("As 3 tarefas estão nas páginas anteriores.");
    await expect(page.getByRole("heading", { name: /Nenhuma tarefa/ })).toHaveCount(0);
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
    expect((await new AxeBuilder({ page }).analyze()).violations.filter((item) => ["serious", "critical"].includes(item.impact ?? ""))).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
    await page.screenshot({ path: info.outputPath(`tarefas-pagina-alem-${theme}.png`), fullPage: true });
    await empty.getByRole("button", { name: "Ir para a primeira página" }).click();
    await expect(page).toHaveURL(/\/tempo\/tarefas$/);
    await expect(page.getByRole("heading", { name: "Trocar a lâmpada" })).toBeVisible();
    await expect(page.getByLabel("Estado", { exact: true })).toBeFocused();
    // Com filtro de verdade e página além do fim, o filtro fica e a frase diz isso.
    await page.goto("/tempo/tarefas?state=aberta&offset=50");
    await expect(empty).toContainText("As 3 tarefas com esses filtros estão nas páginas anteriores.");
    await empty.getByRole("button", { name: "Ir para a primeira página" }).click();
    await expect(page).toHaveURL(/\/tempo\/tarefas\?state=aberta$/);
  });
}
