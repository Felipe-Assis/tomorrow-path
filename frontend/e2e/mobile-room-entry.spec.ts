import { expect, test } from "@playwright/test";
import { content, Pc, stored } from "./escrita-salas-pc";

const today = {
  date: "2026-10-26", read_at: "2026-10-26T12:00:00Z", events: [], habits: [], upload_destinations: [],
  tasks: Array.from({ length: 30 }, (_, i) => ({ id: i + 1, title: `Tarefa sintética ${i + 1}`, state: "aberta" })),
};

for (const width of [320, 390]) {
  test(`abre a escrita uma vez, pelo topo do Hoje de ${width} px`, async ({ page }, info) => {
    test.skip(info.project.name !== "celular");
    await page.setViewportSize({ width, height: 740 });
    const pc = new Pc();
    await pc.attach(page);
    await page.route("**/api/rituals/today", route => route.fulfill({ json: today }));
    const editorFiles: string[] = [];
    page.on("request", request => {
      if (/\/assets\/RoomWriting-/.test(request.url())) editorFiles.push(request.url());
    });

    await page.goto("/m");
    await expect(page.getByText("Tarefa sintética 30 · Aberta")).toBeAttached();
    const capture = page.getByRole("button", { name: "Anotar", exact: true });
    const shortcut = page.getByRole("button", { name: "Escrever nas salas", exact: true });
    await expect(shortcut).toBeInViewport({ ratio: 1 });
    await expect(shortcut).toHaveAttribute("aria-expanded", "false");
    expect((await shortcut.boundingBox())?.height).toBe(44);
    expect((await capture.boundingBox())?.height).toBe(44);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    expect(editorFiles).toEqual([]);
    expect(pc.asks).toBe(0);
    await expect.poll(() => stored(page)).toEqual({ owner: null, rows: null });
    await page.screenshot({ path: info.outputPath(`hoje-${width}.png`) });

    await capture.focus();
    await page.keyboard.press("Tab");
    await expect(shortcut).toBeFocused();
    await page.keyboard.press("Enter");
    const writing = page.getByRole("region", { name: "Escrever para as salas", exact: true });
    await expect(writing.getByRole("heading", { level: 2 })).toBeFocused();
    await expect(writing.getByText("Nenhuma sala liberou a escrita pelo celular.")).toBeVisible();
    await writing.getByRole("button", { name: "Fechar", exact: true }).tap();
    await expect(shortcut).toBeFocused();
    await expect(shortcut).toBeInViewport({ ratio: 1 });

    await shortcut.tap();
    await expect(writing).toBeInViewport();
    await expect(writing.getByText("Nenhuma sala liberou a escrita pelo celular.")).toBeVisible();
  });

  test(`reencontra o cartão em ${width} px sem envio automático para a sala`, async ({ page }, info) => {
    test.skip(info.project.name !== "celular");
    await page.setViewportSize({ width, height: 740 });
    const pc = new Pc(content());
    await pc.attach(page);
    let offline = false;
    await page.route("**/api/rituals/today", route => route.fulfill({ json: { ...today, offline } }));

    const shortcut = page.getByRole("button", { name: "Escrever nas salas", exact: true });
    const writing = page.getByRole("region", { name: "Escrever para as salas", exact: true });
    await page.goto("/m/hoje");
    await shortcut.tap();
    await writing.getByRole("button", { name: /^Pauta/ }).tap();
    await writing.getByRole("button", { name: "Guardar neste celular", exact: true }).tap();
    await writing.getByLabel("Título").fill("Pauta sintética");
    await writing.getByRole("button", { name: "Guardar pauta", exact: true }).tap();
    await expect(writing.getByText("Ainda não enviada", { exact: true })).toBeVisible();
    const checks = pc.asks;
    const editorFiles: string[] = [];
    page.on("request", request => {
      if (/\/assets\/RoomWriting-/.test(request.url())) editorFiles.push(request.url());
    });

    offline = true;
    await page.reload();
    await expect(page.getByText(/^Sem conexão com o PC\. Mostrando o Hoje/)).toBeVisible();
    await expect(page.getByText("Tarefa sintética 30 · Aberta")).toBeAttached();
    await expect(shortcut).toBeInViewport({ ratio: 1 });
    await expect(writing).toHaveCount(0);
    expect(editorFiles).toEqual([]);
    expect(pc.asks).toBe(checks);
    await shortcut.tap();
    const row = writing.getByRole("button", { name: /^Pauta/ });
    await expect(row).toBeVisible();
    await page.keyboard.press("Tab");
    await expect(writing.getByRole("button", { name: "Voltar ao Hoje" })).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(shortcut).toBeFocused();
    await expect(shortcut).toBeInViewport({ ratio: 1 });
    await page.keyboard.press("Enter");
    await expect(writing.getByRole("heading", { level: 2 })).toBeFocused();
    await page.keyboard.press("Tab");
    await page.keyboard.press("Tab");
    await expect(row).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(writing.getByText("Pauta sintética", { exact: true })).toBeVisible();
    await expect(writing.getByText("Ainda não enviada", { exact: true })).toBeVisible();
    expect(pc.asks).toBe(checks);
    await writing.screenshot({ path: info.outputPath(`pauta-offline-${width}.png`) });

    const refresh = page.getByRole("button", { name: "Atualizar e enviar pendentes", exact: true });
    await expect(refresh).toHaveAccessibleDescription("Tarefas e hábitos são enviados automaticamente quando o PC responde. Textos das salas só vão quando você toca em Enviar.");
    offline = false;
    await refresh.tap();
    await expect.poll(() => pc.asks).toBeGreaterThan(checks);
    expect(pc.saves).toHaveLength(0);
    await writing.getByRole("button", { name: "Enviar pauta", exact: true }).tap();
    await expect(writing.getByText("Recebida", { exact: true })).toBeVisible();
    expect(pc.saves).toHaveLength(1);
  });
}

test.describe("app instalado", () => {
  test.use({ serviceWorkers: "allow" });

  test.beforeEach(async ({ page }, info) => {
    test.skip(info.project.name !== "celular");
    // Uma página da mesma origem, antes de o app registrar o worker.
    await page.route("**/m/instalacao-sintetica", route => route.fulfill({ contentType: "text/html", body: "<title>Instalação</title>" }));
    await page.goto("/m/instalacao-sintetica");
  });

  test("atualiza a casca v3 e permite a primeira escrita sem rede depois do aceite", async ({ page, context }) => {
    const oldTitle = "Hoje sintético da versão antiga";
    const oldChunk = "/assets/RoomWriting-DQQLbhrK.js";
    const pending = "Tarefa sintética da fila anterior";
    const oldShell = `<title>${oldTitle}</title><button>Abrir editor v3</button><output></output>`;
    await page.route("**/m/hoje", route => route.fulfill({ contentType: "text/html", body: oldShell }), { times: 1 });
    await page.goto("/m/hoje");
    await page.evaluate(async ({ oldTitle, oldShell, oldChunk, pending, today }) => {
      const previous = await caches.open("tomorrowpath-mobile-v3");
      await previous.put("/m/hoje", new Response(oldShell, { headers: { "Content-Type": "text/html" } }));
      await previous.put("/m/__today", Response.json({ ...today, tasks: [{ id: 1, title: oldTitle, state: "aberta" }] }));
      await previous.put(oldChunk, new Response('export default "Editor v3 pronto"', { headers: { "Content-Type": "text/javascript" } }));
      await previous.put("/api/money/accounts", Response.json({ private: "Dado sintético" }));
      document.querySelector("button")!.addEventListener("click", async () => {
        const output = document.querySelector("output")!;
        try { output.value = (await import(oldChunk)).default; }
        catch { output.value = "Editor v3 indisponível"; }
      });
      await new Promise<void>((resolve, reject) => {
        const open = indexedDB.open("tomorrowpath-mobile", 1);
        open.onupgradeneeded = () => open.result.createObjectStore("queue", { keyPath: "client_id" });
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const db = open.result;
          const tx = db.transaction("queue", "readwrite");
          tx.objectStore("queue").add({ kind: "task", client_id: crypto.randomUUID(), title: pending });
          tx.oncomplete = () => { db.close(); resolve(); };
          tx.onabort = () => { db.close(); reject(tx.error); };
        };
      });
    }, { oldTitle, oldShell, oldChunk, pending, today });

    const pc = new Pc(content());
    await pc.attach(context);
    let pcOnline = false;
    await context.route("**/api/rituals/today", route => pcOnline ? route.fulfill({ json: today }) : route.abort());
    await context.route("**/api/mobile/sync", route => route.abort());
    await page.evaluate(async () => {
      await navigator.serviceWorker.register("/sw.js", { type: "module", scope: "/", updateViaCache: "none" });
      await navigator.serviceWorker.ready;
    });
    await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
    expect(await page.evaluate(() => caches.has("tomorrowpath-mobile-v3"))).toBe(false);
    expect(await page.evaluate(async () => !!await caches.match("/m/__today"))).toBe(false);
    expect(await page.evaluate(async () => !!await caches.match("/api/money/accounts"))).toBe(false);

    const shortcut = page.getByRole("button", { name: "Escrever nas salas", exact: true });
    await context.setOffline(true);
    await page.getByRole("button", { name: "Abrir editor v3" }).tap();
    await expect(page.locator("output")).toHaveText("Editor v3 pronto");
    expect((await page.reload())?.fromServiceWorker()).toBe(true);
    await expect(shortcut).toBeInViewport({ ratio: 1 });
    await expect(page.getByText(pending, { exact: true })).toBeVisible();
    await expect(page.getByText(oldTitle, { exact: true })).toHaveCount(0);
    const chunk = page.waitForResponse(response => /\/assets\/RoomWriting-.*\.js$/.test(response.url()));
    const style = page.waitForResponse(response => /\/assets\/RoomWriting-.*\.css$/.test(response.url()));
    await shortcut.tap();
    const writing = page.getByRole("region", { name: "Escrever para as salas", exact: true });
    await expect(writing.getByText(/Na primeira vez, o celular precisa falar com ele/)).toBeVisible();
    expect((await chunk).fromServiceWorker()).toBe(true);
    expect((await style).fromServiceWorker()).toBe(true);
    expect(pc.asks).toBe(0);
    expect(await stored(page)).toEqual({ owner: null, rows: null });

    pcOnline = true;
    await context.setOffline(false);
    await writing.getByRole("button", { name: /^Pauta/ }).tap();
    await writing.getByRole("button", { name: "Guardar neste celular", exact: true }).tap();
    const title = writing.getByLabel("Título");
    await expect(title).toBeVisible();
    pcOnline = false;
    await context.setOffline(true);
    await title.fill("Primeira pauta guardada sem rede");
    await writing.getByRole("button", { name: "Guardar pauta", exact: true }).tap();
    await expect(writing.getByText("Ainda não enviada", { exact: true })).toBeVisible();
    await page.reload();
    await shortcut.tap();
    await writing.getByRole("button", { name: /^Pauta/ }).tap();
    await expect(writing.getByText("Primeira pauta guardada sem rede", { exact: true })).toBeVisible();
    expect(pc.saves).toHaveLength(0);
  });

  for (const denied of [401, 403]) {
    test(`recusa ${denied} apaga o Hoje mesmo com uma resposta anterior em trânsito`, async ({ page, context }) => {
      await page.evaluate(async () => {
        await navigator.serviceWorker.register("/sw.js", { type: "module", scope: "/", updateViaCache: "none" });
        await navigator.serviceWorker.ready;
      });
      await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);

      let mode: "online" | "denied" | "offline" = "online";
      let received!: () => void, release!: () => void;
      const inFlight = new Promise<void>(resolve => { received = resolve; });
      const hold = new Promise<void>(resolve => { release = resolve; });
      await context.route("**/api/rituals/today", async route => {
        if (route.request().headers()["x-teste-atrasar"]) {
          received();
          await hold;
          await route.fulfill({ json: today });
        } else if (mode === "offline") await route.abort("internetdisconnected");
        else if (mode === "denied") await route.fulfill({ status: denied, json: { code: "not_owner" } });
        else await route.fulfill({ json: today });
      });
      const read = (delayed = false) => page.evaluate(async delayed => {
        const response = await fetch("/api/rituals/today", { headers: delayed ? { "X-Teste-Atrasar": "1" } : undefined });
        return { status: response.status, body: await response.json() };
      }, delayed);
      const hasSnapshot = () => page.evaluate(async () => !!await caches.match("/m/__today"));
      expect((await read()).status).toBe(200);
      expect(await hasSnapshot()).toBe(true);

      const late = read(true);
      try {
        await inFlight;
        mode = "denied";
        expect((await read()).status).toBe(denied);
        expect(await hasSnapshot()).toBe(false);
      } finally {
        release();
      }
      const stale = await late;
      expect(stale.status).toBe(denied);
      expect(stale.body).toEqual(expect.objectContaining({ code: "not_owner" }));
      expect(await hasSnapshot()).toBe(false);
      mode = "offline";
      expect(await read()).toMatchObject({ status: 503, body: { code: "offline" } });

      mode = "online";
      expect((await read()).status).toBe(200);
      expect(await hasSnapshot()).toBe(true);
      await context.route("**/m/hoje", route => route.request().serviceWorker()
        ? route.fulfill({ status: denied, contentType: "text/html", body: "Acesso recusado" })
        : route.fallback());
      expect((await page.goto("/m/hoje"))?.status()).toBe(denied);
      expect(await hasSnapshot()).toBe(false);
    });
  }

  test("a recusa espera a gravação já iniciada e apaga o Hoje antes de responder", async ({ page, context }) => {
    await page.evaluate(async () => {
      await navigator.serviceWorker.register("/sw.js", { type: "module" });
      await navigator.serviceWorker.ready;
    });
    await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
    const sw = context.serviceWorkers()[0]!;
    const gate = await sw.evaluateHandle(() => {
      let putting!: () => void, release!: () => void, sawDenial!: () => void;
      const putStarted = new Promise<void>(resolve => { putting = resolve; });
      const hold = new Promise<void>(resolve => { release = resolve; });
      const denialSeen = new Promise<void>(resolve => { sawDenial = resolve; });
      const operations: string[] = [];
      const put = Cache.prototype.put, remove = Cache.prototype.delete, network = globalThis.fetch;
      Cache.prototype.put = async function (request, response) {
        if (request !== "/m/__today") return put.call(this, request, response);
        putting();
        await hold;
        await put.call(this, request, response);
        operations.push("gravou");
      };
      Cache.prototype.delete = function (request, options) {
        if (request === "/m/__today") operations.push("apagou");
        return remove.call(this, request, options);
      };
      globalThis.fetch = async (...args) => {
        const response = await network(...args);
        // A próxima tarefa roda depois que o handler do fetch viu a recusa.
        if (response.status === 403) setTimeout(sawDenial, 0);
        return response;
      };
      return { putStarted, denialSeen, release, operations };
    });

    let allowed = true;
    await context.route("**/api/rituals/today", route => allowed ? route.fulfill({ json: today })
      : route.fulfill({ status: 403, json: { code: "not_owner", message: "Acesso recusado" } }));
    const status = () => page.evaluate(async () => (await fetch("/api/rituals/today")).status);
    const pendingWrite = status();
    let pendingDenial: Promise<number>;
    try {
      await gate.evaluate(state => state.putStarted);
      allowed = false;
      pendingDenial = status();
      await gate.evaluate(state => state.denialSeen);
    } finally {
      await gate.evaluate(state => state.release());
    }
    expect(await pendingDenial!).toBe(403);
    expect(await gate.evaluate(state => state.operations)).toEqual(["gravou", "apagou"]);
    expect(await page.evaluate(async () => !!await caches.match("/m/__today"))).toBe(false);
    expect(await pendingWrite).toBe(403);
  });
});
