import { test, expect } from "./fixtures";
import AxeBuilder from "@axe-core/playwright";
import path from "node:path";
import { generateDriveWealthPdf } from "./python";

test.use({ serviceWorkers: "allow" });
const day = "2026-10-26";
test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date(`${day}T12:00:00Z`));
});

function storedToday(page: import("@playwright/test").Page) {
  return page.evaluate(async () => (await caches.match("/m/__today"))?.json());
}

test("Hoje offline sobrevive à recarga e envia tarefa e hábito uma vez", async ({ page, context, request }, testInfo) => {
  test.skip(testInfo.project.name !== "celular");
  const habit = await request.post("/api/time/habits", { headers: { "X-TomorrowPath": "1" }, data: { name: "Hábito offline sintético", start_date: day } });
  expect(habit.status()).toBe(201);
  const id = (await habit.json()).id;
  try {
    await page.goto("/m/hoje");
    await expect(page.getByRole("heading", { level: 1 })).not.toHaveText("Página não encontrada");
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.reload();
    await expect(page.getByRole("button", { name: "Marcar feito · Hábito offline sintético", exact: true })).toBeVisible();
    await expect.poll(async () => (await storedToday(page))?.read_at).toEqual(expect.any(String));
    const readAt = (await storedToday(page)).read_at;
    await context.setOffline(true);
    await page.getByRole("button", { name: "Anotar", exact: true }).click();
    await page.getByLabel("Tarefa", { exact: true }).fill("Captura offline sintética");
    await page.getByRole("button", { name: "Guardar tarefa", exact: true }).click();
    await page.getByRole("button", { name: "Marcar feito · Hábito offline sintético", exact: true }).click();
    const pending = page.getByRole("region", { name: "1 pendente de envio", exact: true });
    const task = page.getByRole("region", { name: "Tarefas de hoje", exact: true }).getByRole("listitem").filter({ hasText: "Captura offline sintética" });
    await expect(pending.getByRole("listitem")).toHaveCount(1);
    await expect(task.getByText("◷ Pendente de envio", { exact: true })).toBeVisible();
    await page.reload();
    await expect(page.getByText(/Sem conexão com o PC. Mostrando o Hoje das/)).toBeVisible();
    await expect(pending.getByRole("listitem")).toHaveCount(1);
    await expect(task.getByText("◷ Pendente de envio", { exact: true })).toBeVisible();
    expect((await storedToday(page)).read_at).toBe(readAt);
    await page.getByRole("button", { name: "Enviar arquivo", exact: true }).click();
    await expect(page.getByText("Sem conexão com o PC.", { exact: true })).toBeVisible();
    await page.screenshot({ path: testInfo.outputPath("offline-390.png"), fullPage: true });
    await context.setOffline(false);
    await expect(page.getByText("2 itens do celular entraram.", { exact: true })).toBeVisible();
    const tasks = await (await request.get("/api/time/tasks")).json();
    expect(tasks.items.filter((t: { title: string }) => t.title === "Captura offline sintética")).toHaveLength(1);
    const habits = await (await request.get("/api/time/habits")).json();
    expect(habits.habits.find((h: { id: number }) => h.id === id).days.at(-1).result).toBe("feito");
  } finally {
    // O banco e2e é compartilhado: o teste de estado vazio não pode herdar este hábito.
    const remaining = await (await request.get("/api/time/habits")).json();
    const created = remaining.habits.find((h: { id: number }) => h.id === id);
    if (created) {
      const archived = await request.patch(`/api/time/habits/${id}`, {
        headers: { "X-TomorrowPath": "1" }, data: { expected_revision: created.revision, archived: true },
      });
      expect(archived.status()).toBe(200);
    }
  }
});

test("upload só online e nenhum dado financeiro nos caches ou na fila", async ({ page, request }, testInfo) => {
  const accountName = `Destino privado sintético ${testInfo.project.name}`;
  const account = await request.post("/api/money/accounts", { headers: { "X-TomorrowPath": "1" }, data: { name: accountName, kind: "corrente", currency: "BRL", opening_date: "2025-01-01" } });
  expect(account.status()).toBe(201);
  await page.goto("/m/hoje");
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await page.getByRole("button", { name: "Enviar arquivo", exact: true }).click();
  await page.getByRole("combobox", { name: "Conta", exact: true }).selectOption(String((await account.json()).id));
  await page.getByLabel("Arquivo", { exact: true }).setInputFiles(path.resolve(import.meta.dirname, "../../tests/fixtures/ofx/conta-xml-utf8.ofx"));
  const uploaded = page.waitForResponse(r => new URL(r.url()).pathname === "/api/imports/preview");
  await page.getByRole("button", { name: "Ver a prévia", exact: true }).click();
  expect((await uploaded).status()).toBe(202);
  await expect(page.getByText("Arquivo recebido. Confira a prévia e confirme no PC.", { exact: true })).toBeVisible();
  const storage = await page.evaluate(async () => {
    const cachesFound = [];
    for (const name of await caches.keys()) {
      const cache = await caches.open(name);
      for (const req of await cache.keys()) cachesFound.push({ path: new URL(req.url).pathname, text: await (await cache.match(req))!.text() });
    }
    const databases = [];
    for (const item of await indexedDB.databases()) {
      const db = await new Promise<IDBDatabase>((resolve, reject) => { const req = indexedDB.open(item.name!); req.onsuccess = () => resolve(req.result); req.onerror = reject; });
      const stores = [];
      for (const name of Array.from(db.objectStoreNames)) {
        const values = await new Promise((resolve, reject) => { const req = db.transaction(name).objectStore(name).getAll(); req.onsuccess = () => resolve(req.result); req.onerror = reject; });
        stores.push({ name, values });
      }
      databases.push({ name: db.name, stores }); db.close();
    }
    return { cachesFound, databases, local: { ...localStorage } };
  });
  expect(storage.cachesFound.some(c => c.path.startsWith("/api/"))).toBe(false);
  const snapshot = JSON.parse(storage.cachesFound.find(c => c.path === "/m/__today")!.text);
  expect(Object.keys(snapshot).sort()).toEqual(["date", "events", "habits", "read_at", "tasks"]);
  expect(JSON.stringify(storage)).not.toContain(accountName);
  expect(storage.databases.map(d => d.name)).toEqual(["tomorrowpath-mobile"]);
  expect(storage.databases[0].stores.map(s => s.name)).toEqual(["queue"]);
  await page.screenshot({ path: testInfo.outputPath("upload-390.png"), fullPage: true });
});

test("tela móvel usa só rotas permitidas e mantém alvos e contraste", async ({ page }, testInfo) => {
  const calls: string[] = [];
  page.on("request", req => { const p = new URL(req.url()).pathname; if (p.startsWith("/api/")) calls.push(p); });
  await page.goto("/m/hoje");
  await expect(page.getByRole("button", { name: "Anotar", exact: true })).toBeVisible();
  for (const theme of ["light", "dark"]) {
    await page.evaluate(theme => { document.documentElement.dataset.theme = theme; }, theme);
    expect((await new AxeBuilder({ page }).analyze()).violations.filter(v => ["serious", "critical"].includes(v.impact ?? ""))).toEqual([]);
    await page.getByRole("button", { name: "Anotar", exact: true }).click();
    await expect(page.getByLabel("Tarefa", { exact: true })).toBeFocused();
    expect((await new AxeBuilder({ page }).analyze()).violations.filter(v => ["serious", "critical"].includes(v.impact ?? ""))).toEqual([]);
    await page.keyboard.press("Escape");
    await expect(page.getByRole("button", { name: "Anotar", exact: true })).toBeFocused();
  }
  expect(calls.every(p => ["/api/rituals/today", "/api/mobile/sync"].includes(p))).toBe(true);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  if (testInfo.project.name === "celular") {
    for (const button of await page.locator("button:visible, a:visible, summary:visible").all()) {
      const box = await button.boundingBox();
      expect(box!.height).toBeGreaterThanOrEqual(44);
      expect(box!.width).toBeGreaterThanOrEqual(44);
    }
  }
  await page.screenshot({ path: testInfo.outputPath("mobile-hoje.png"), fullPage: true });
});

test("PDF sintético também chega pela tela móvel sem ação de confirmação", async ({ page, request }, testInfo) => {
  const pdf = testInfo.outputPath("mobile-sintetico.pdf");
  generateDriveWealthPdf(pdf);
  const response = await request.post("/api/money/accounts", { headers: { "X-TomorrowPath": "1" }, data: { name: `PDF celular ${testInfo.project.name}`, kind: "investimento", custodian: "DriveWealth", currency: "USD", opening_date: "2025-01-01" } });
  expect(response.status()).toBe(201);
  const account = await response.json();
  await page.goto("/m/hoje");
  await page.getByRole("button", { name: "Enviar arquivo", exact: true }).click();
  await page.getByRole("combobox", { name: "Conta", exact: true }).selectOption(String(account.id));
  await page.getByRole("combobox", { name: "Formato", exact: true }).selectOption("drivewealth");
  await page.getByLabel("Arquivo", { exact: true }).setInputFiles(pdf);
  const preview = page.waitForResponse(r => new URL(r.url()).pathname === "/api/investments/imports/drivewealth/preview");
  await page.getByRole("button", { name: "Ver a prévia", exact: true }).click();
  expect((await preview).status()).toBe(200);
  await expect(page.getByText("Prévia pronta. Confira e confirme a importação no PC.", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: /Confirmar/ })).toHaveCount(0);
});

test("celular confirma a tarefa guardada e Fechar sem guardar limpa o rascunho (C-1)", async ({ page, context }, testInfo) => {
  test.skip(testInfo.project.name !== "celular");
  await page.goto("/m/hoje");
  await expect(page.getByRole("heading", { level: 1 })).not.toHaveText("Página não encontrada");
  // Sem conexão a tarefa fica na fila: o retorno não depende do PC responder.
  await context.setOffline(true);
  const dialog = page.getByRole("dialog", { name: "Anotar tarefa" });
  await page.getByRole("button", { name: "Anotar", exact: true }).click();
  await dialog.getByLabel("Tarefa", { exact: true }).fill("Rascunho do celular");
  await dialog.getByRole("button", { name: "Amanhã", exact: true }).click();
  await dialog.getByRole("button", { name: "30 min", exact: true }).click();
  await dialog.getByRole("button", { name: "Fechar sem guardar" }).click();
  await expect(dialog).not.toBeVisible();
  await page.getByRole("button", { name: "Anotar", exact: true }).click();
  await expect(dialog.getByLabel("Tarefa", { exact: true })).toHaveValue("");
  await expect(dialog.getByRole("button", { name: "Hoje", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(dialog.getByRole("button", { name: "Não sei", exact: true })).toHaveAttribute("aria-pressed", "true");
  await dialog.getByLabel("Tarefa", { exact: true }).fill("Guardada no celular C-1");
  await dialog.getByRole("button", { name: "Guardar tarefa" }).click();
  await expect(dialog).not.toBeVisible();
  const saved = page.getByText("Tarefa guardada.", { exact: true });
  await expect(saved).toBeVisible();
  await expect(saved).toHaveAttribute("aria-live", "polite");
  await expect(page.getByText("Guardada no celular C-1")).toBeVisible();
  await context.setOffline(false);
  await expect(page.getByText("1 item do celular entrou.", { exact: true })).toBeVisible();
});

test("celular offline: colar 5 linhas enfileira 5 tarefas e sincroniza cada uma uma vez (C-3)", async ({ page, context, request }, testInfo) => {
  test.skip(testInfo.project.name !== "celular");
  const tag = "C3 fila sintética";
  const syncs: number[] = [];
  page.on("requestfinished", req => { if (new URL(req.url()).pathname === "/api/mobile/sync") syncs.push((req.postDataJSON().items as unknown[]).length); });
  await page.goto("/m/hoje");
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await expect.poll(async () => (await storedToday(page))?.read_at).toEqual(expect.any(String));
  await context.setOffline(true);
  await page.getByRole("button", { name: "Anotar", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Anotar tarefa" });
  const field = dialog.getByLabel("Tarefa", { exact: true });
  await field.focus();
  await field.evaluate((element, value) => {
    const data = new DataTransfer();
    data.setData("text/plain", value);
    element.dispatchEvent(new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true }));
  }, [1, 2, 3, 4, 5].map(n => `${n}. Linha ${n} ${tag}`).join("\n"));
  await expect(dialog.getByText("5 tarefas", { exact: true })).toBeVisible();
  await expect(dialog.getByLabel("Tarefa 1", { exact: true })).toBeFocused();
  await dialog.getByRole("button", { name: "Guardar 5 tarefas", exact: true }).click();
  await expect(dialog).not.toBeVisible();
  await expect(page.getByText("5 tarefas guardadas.", { exact: true })).toBeVisible();
  const today = page.getByRole("region", { name: "Tarefas de hoje", exact: true }).getByRole("listitem").filter({ hasText: tag });
  await expect(today).toHaveCount(5);
  await expect(today.filter({ hasText: "◷ Pendente de envio" })).toHaveCount(5);
  await page.screenshot({ path: testInfo.outputPath("c3-fila-390.png"), fullPage: true });
  await context.setOffline(false);
  await expect(page.getByText("5 itens do celular entraram.", { exact: true })).toBeVisible();
  const tasks = (await (await request.get(`/api/time/tasks?limit=100&state=aberta&planned_on=${day}`)).json()).items.filter((t: { title: string }) => t.title.endsWith(tag));
  expect(tasks.map((t: { title: string }) => t.title).sort()).toEqual([1, 2, 3, 4, 5].map(n => `Linha ${n} ${tag}`));
  expect(syncs.filter(n => n > 0)).toEqual([5]);
});

async function pasteLines(page: import("@playwright/test").Page, lines: string[]) {
  await page.getByRole("button", { name: "Anotar", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Anotar tarefa" });
  const field = dialog.getByLabel("Tarefa", { exact: true });
  await field.focus();
  await field.evaluate((element, value) => {
    const data = new DataTransfer();
    data.setData("text/plain", value);
    element.dispatchEvent(new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true }));
  }, lines.join("\n"));
  return dialog;
}

async function titlesWith(request: import("@playwright/test").APIRequestContext, tag: string) {
  const body = await (await request.get(`/api/time/tasks?limit=100&state=aberta&planned_on=${day}`)).json();
  return (body.items as { title: string }[]).map(t => t.title).filter(t => t.endsWith(tag)).sort();
}

test("celular online: o que entra na fila durante um envio não espera o ciclo de 15 s (FX-2)", async ({ page, request }, testInfo) => {
  test.skip(testInfo.project.name !== "celular");
  const tag = "FX2 online sintética";
  const lines = [1, 2, 3, 4, 5].map(n => `Linha ${n} ${tag}`);
  const sent: string[] = [];
  page.on("request", req => {
    if (new URL(req.url()).pathname === "/api/mobile/sync") for (const item of req.postDataJSON().items as { title: string }[]) sent.push(item.title);
  });
  // Envio lento: o primeiro ainda está no ar quando as outras linhas entram na fila.
  await page.route("**/api/mobile/sync", async route => { await new Promise(resolve => setTimeout(resolve, 1500)); await route.continue(); });
  await page.goto("/m/hoje");
  await expect(page.getByRole("button", { name: "Anotar", exact: true })).toBeVisible();
  const dialog = page.getByRole("dialog", { name: "Anotar tarefa" });
  await page.getByRole("button", { name: "Anotar", exact: true }).click();
  await dialog.getByLabel("Tarefa", { exact: true }).fill(lines[0]);
  const firstSync = page.waitForRequest(req => new URL(req.url()).pathname === "/api/mobile/sync");
  await dialog.getByRole("button", { name: "Guardar tarefa", exact: true }).click();
  await firstSync;
  const rest = await pasteLines(page, lines.slice(1));
  await rest.getByRole("button", { name: "Guardar 4 tarefas", exact: true }).click();
  await expect(rest).not.toBeVisible();
  // O ciclo automático é de 15 s: antes disso as cinco já têm de estar no PC.
  await expect.poll(() => titlesWith(request, tag), { timeout: 8000 }).toEqual(lines);
  expect([...sent].sort()).toEqual(lines);
  await expect(page.getByRole("region", { name: "Tarefas de hoje", exact: true }).getByText("◷ Pendente de envio")).toHaveCount(0);
});

test("celular: item que entrou na fila antes de um erro não trava o reenvio da lista (FX-2)", async ({ page, context, request }, testInfo) => {
  test.skip(testInfo.project.name !== "celular");
  const tag = "FX2 reenvio sintética";
  const lines = [1, 2, 3].map(n => `Linha ${n} ${tag}`);
  await page.goto("/m/hoje");
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await expect(page.getByRole("button", { name: "Anotar", exact: true })).toBeVisible();
  await context.setOffline(true);
  const dialog = await pasteLines(page, lines);
  // A gravação da primeira confirma e a leitura da fila logo depois falha: a linha fica na lista.
  await page.evaluate(() => {
    const original = IDBObjectStore.prototype.getAll;
    let failed = false;
    IDBObjectStore.prototype.getAll = function (this: IDBObjectStore, ...args: Parameters<typeof original>) {
      if (!failed) { failed = true; throw new Error("leitura sintética falhou"); }
      return original.apply(this, args);
    };
  });
  await dialog.getByRole("button", { name: "Guardar 3 tarefas", exact: true }).click();
  await expect(dialog.getByRole("alert")).toHaveText("Não foi possível guardar neste celular. Tente de novo.");
  await expect(dialog.getByText("3 tarefas", { exact: true })).toBeVisible();
  await dialog.getByRole("button", { name: "Guardar 3 tarefas", exact: true }).click();
  await expect(dialog).not.toBeVisible();
  await expect(page.getByText("3 tarefas guardadas.", { exact: true })).toBeVisible();
  await context.setOffline(false);
  await expect(page.getByText("3 itens do celular entraram.", { exact: true })).toBeVisible();
  expect(await titlesWith(request, tag)).toEqual(lines);
});

// Estado do achado da revisão: a gravação da primeira linha confirmou, a leitura da fila falhou e a lista continua aberta.
async function listStuckAfterFailedRead(page: import("@playwright/test").Page, context: import("@playwright/test").BrowserContext, lines: string[]) {
  await page.goto("/m/hoje");
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await expect(page.getByRole("button", { name: "Anotar", exact: true })).toBeVisible();
  await context.setOffline(true);
  const dialog = await pasteLines(page, lines);
  await page.evaluate(() => {
    const original = IDBObjectStore.prototype.getAll;
    let failed = false;
    IDBObjectStore.prototype.getAll = function (this: IDBObjectStore, ...args: Parameters<typeof original>) {
      if (!failed) { failed = true; throw new Error("leitura sintética falhou"); }
      return original.apply(this, args);
    };
  });
  const submit = dialog.getByRole("button", { name: `Guardar ${lines.length} tarefas`, exact: true });
  await submit.click();
  await expect(dialog.getByRole("alert")).toHaveText("Não foi possível guardar neste celular. Tente de novo.");
  return { dialog, submit };
}

async function storedQueue(page: import("@playwright/test").Page) {
  return page.evaluate(() => new Promise<{ title: string; rejection?: string }[]>((resolve, reject) => {
    const open = indexedDB.open("tomorrowpath-mobile");
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const req = open.result.transaction("queue").objectStore("queue").getAll();
      req.onsuccess = () => { open.result.close(); resolve(req.result); };
      req.onerror = () => reject(req.error);
    };
  }));
}

test("celular: reenviar a linha com outro título não diz que guardou a versão nova (FX-2 revisão)", async ({ page, context }, testInfo) => {
  test.skip(testInfo.project.name !== "celular");
  const { dialog, submit } = await listStuckAfterFailedRead(page, context, ["Linha 1 FX2 conflito", "Linha 2 FX2 conflito"]);
  await dialog.getByLabel("Tarefa 1", { exact: true }).fill("Linha 1 FX2 conflito editada");
  await submit.click();
  await expect(dialog.getByRole("alert")).toHaveText("Não foi possível guardar neste celular. Tente de novo.");
  await expect(page.getByText(/tarefas? guardadas?\./)).toHaveCount(0);
  expect((await storedQueue(page)).map(item => item.title)).toEqual(["Linha 1 FX2 conflito"]);
});

test("celular: item já recusado na fila não vira 'guardada' no reenvio (FX-2 revisão)", async ({ page, context }, testInfo) => {
  test.skip(testInfo.project.name !== "celular");
  const { dialog, submit } = await listStuckAfterFailedRead(page, context, ["Linha 1 FX2 recusada", "Linha 2 FX2 recusada"]);
  await page.evaluate(() => new Promise<void>((resolve, reject) => {
    const open = indexedDB.open("tomorrowpath-mobile");
    open.onsuccess = () => {
      const tx = open.result.transaction("queue", "readwrite");
      const store = tx.objectStore("queue");
      store.getAll().onsuccess = event => { for (const value of (event.target as IDBRequest).result) store.put({ ...value, rejection: "not_accepted" }); };
      tx.oncomplete = () => { open.result.close(); resolve(); };
      tx.onerror = () => reject(tx.error);
    };
  }));
  await submit.click();
  await expect(dialog.getByRole("alert")).toHaveText("Não foi possível guardar neste celular. Tente de novo.");
  await expect(page.getByText(/tarefas? guardadas?\./)).toHaveCount(0);
  expect((await storedQueue(page)).map(item => item.rejection)).toEqual(["not_accepted"]);
});

test("celular: erro do IndexedDB ao conferir o item existente aparece na captura (FX-2 revisão)", async ({ page, context }, testInfo) => {
  test.skip(testInfo.project.name !== "celular");
  const { dialog, submit } = await listStuckAfterFailedRead(page, context, ["Linha 1 FX2 leitura", "Linha 2 FX2 leitura"]);
  await page.evaluate(() => {
    const original = IDBObjectStore.prototype.get;
    let failed = false;
    IDBObjectStore.prototype.get = function (this: IDBObjectStore, ...args: Parameters<typeof original>) {
      if (!failed) { failed = true; throw new Error("conferência sintética falhou"); }
      return original.apply(this, args);
    };
  });
  await submit.click();
  await expect(dialog.getByRole("alert")).toHaveText("Não foi possível guardar neste celular. Tente de novo.");
  await expect(page.getByText(/tarefas? guardadas?\./)).toHaveCount(0);
});

test("celular: falha ao guardar a lista diz o que ficou neste celular e leva o foco ao aviso (C-3 B1, B2, B7)", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "celular");
  const tag = "C3 falha fila sintética";
  // A terceira gravação na fila falha, como um IndexedDB cheio.
  await page.addInitScript(() => {
    const add = IDBObjectStore.prototype.add;
    let calls = 0;
    IDBObjectStore.prototype.add = function (...args: Parameters<IDBObjectStore["add"]>) {
      if (++calls === 3) throw new DOMException("Cheio.", "QuotaExceededError");
      return add.apply(this, args);
    };
  });
  await page.goto("/m/hoje");
  await page.getByRole("button", { name: "Anotar", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Anotar tarefa" });
  const field = dialog.getByLabel("Tarefa", { exact: true });
  await field.focus();
  await field.evaluate((element, value) => {
    const data = new DataTransfer();
    data.setData("text/plain", value);
    element.dispatchEvent(new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true }));
  }, [1, 2, 3].map(n => `${n}. Linha ${n} ${tag}`).join("\n"));
  // No celular não há tecla Esc: a dica não fala dela.
  await expect(dialog.getByText("Cada linha vira uma tarefa.", { exact: true })).toBeVisible();
  await dialog.getByRole("button", { name: "Guardar 3 tarefas", exact: true }).click();
  const alert = dialog.getByRole("alert");
  await expect(alert).toHaveText("2 tarefas ficaram guardadas neste celular. Não foi possível guardar a outra. Tente de novo.");
  await expect(alert).toBeFocused();
  await expect(dialog.getByText("1 tarefa", { exact: true })).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath("c3-celular-falha.png") });
});

test("PC sem internet: Hoje, Anotar e hábito continuam falando com o servidor local", async ({ page, request }, testInfo) => {
  const name = `sem internet ${testInfo.project.name}`;
  const created = await request.post("/api/time/habits", { headers: { "X-TomorrowPath": "1" }, data: { name: `Hábito ${name}`, start_date: day } });
  expect(created.status()).toBe(201);
  const id = (await created.json()).id;
  const readHabit = async () => (await (await request.get("/api/time/habits")).json()).habits.find((h: { id: number }) => h.id === id);
  const sent: string[] = [];
  page.on("request", req => { if (req.method() !== "GET") sent.push(`${req.method()} ${new URL(req.url()).pathname}`); });
  try {
    await page.goto("/hoje");
    const habit = page.getByRole("button", { name: new RegExp(`^Hábito ${name}`) });
    await expect(habit).toHaveAttribute("aria-pressed", "false");
    // Só a internet cai: o navegador avisa, e o endereço 127.0.0.1 segue respondendo (setOffline cortaria os dois).
    await page.evaluate(() => {
      Object.defineProperty(navigator, "onLine", { configurable: true, get: () => false });
      window.dispatchEvent(new Event("offline"));
    });

    await habit.click();
    await expect(habit).toHaveAttribute("aria-pressed", "true");
    await expect.poll(async () => (await readHabit()).days.at(-1).result).toBe("feito");

    await page.getByRole("button", { name: "Anotar", exact: true }).click();
    const dialog = page.getByRole("dialog", { name: "Anotar tarefa" });
    await dialog.getByLabel("Tarefa", { exact: true }).fill(`Tarefa ${name}`);
    await dialog.getByRole("button", { name: "Guardar tarefa", exact: true }).click();
    await expect(dialog).not.toBeVisible();
    await expect(page.getByText("Tarefa guardada.", { exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: new RegExp(`Tarefa ${name}`) })).toBeVisible();

    // Uma tela ainda sem dados também abre.
    await page.goto("about:blank");
    await page.addInitScript(() => Object.defineProperty(navigator, "onLine", { configurable: true, get: () => false }));
    await page.goto("/hoje");
    await page.evaluate(() => window.dispatchEvent(new Event("offline")));
    await page.evaluate(() => { history.pushState(null, "", "/tempo/tarefas"); window.dispatchEvent(new PopStateEvent("popstate")); });
    await expect(page.getByRole("heading", { name: `Tarefa ${name}`, exact: true })).toBeVisible();

    // A volta da internet não reenvia o que já entrou.
    await page.evaluate(() => window.dispatchEvent(new Event("online")));
    await expect.poll(async () => titlesWith(request, `Tarefa ${name}`)).toEqual([`Tarefa ${name}`]);
    expect(sent.filter(item => item === "POST /api/time/tasks")).toHaveLength(1);
    expect(sent.filter(item => item.startsWith(`PUT /api/time/habits/${id}/`))).toHaveLength(1);
  } finally {
    const current = await readHabit();
    const archived = await request.patch(`/api/time/habits/${id}`, {
      headers: { "X-TomorrowPath": "1" }, data: { expected_revision: current.revision, archived: true },
    });
    expect(archived.status()).toBe(200);
  }
});
