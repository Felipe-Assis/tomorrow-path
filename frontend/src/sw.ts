/// <reference lib="webworker" />

import { projectToday } from "./offline/model";

const worker = globalThis as unknown as ServiceWorkerGlobalScope;
// Mude a versão ao trocar a casca para o navegador instalar o novo conjunto de assets.
const CACHE = "tomorrowpath-mobile-v4";
const PREVIOUS_CACHE = "tomorrowpath-mobile-v3";
const PREVIOUS_ASSETS = "tomorrowpath-static-v3";
const SHELL = "/m/hoje";
const SNAPSHOT = "/m/__today";
const ICONS = ["/icons/app-icon-192.png", "/icons/app-icon-512.png", "/icons/app-icon-maskable-512.png", "/ilustracoes/01-hoje-dia-livre.png"];
let snapshotRevision = 0;
let denialStatus = 403;
let snapshotWrites = Promise.resolve();

function writeSnapshot(write: () => Promise<unknown>) {
  const done = snapshotWrites.then(write);
  snapshotWrites = done.then(() => {}, () => {});
  return done;
}

function forgetSnapshot(status: number) {
  snapshotRevision++;
  denialStatus = status;
  return writeSnapshot(async () => (await caches.open(CACHE)).delete(SNAPSHOT));
}

function hashedAsset(path: string): boolean {
  return /^\/assets\/[A-Za-z0-9_-]+-[A-Za-z0-9_-]{8}\.(js|css)$/.test(path);
}

async function retainPreviousAssets() {
  const current = await caches.open(CACHE);
  const previous = await caches.open(PREVIOUS_CACHE);
  const retained = await caches.open(PREVIOUS_ASSETS);
  for (const request of await previous.keys()) {
    const { origin, pathname, search } = new URL(request.url);
    if (origin !== worker.location.origin || search || !hashedAsset(pathname)) continue;
    if (await current.match(request)) continue;
    const response = await previous.match(request);
    const type = response?.headers.get("content-type") ?? "";
    if (response?.ok && (pathname.endsWith(".js") ? type.includes("javascript") : type.includes("text/css"))) {
      await retained.put(request, response);
    }
  }
}

function staticPath(path: string): boolean {
  return path === "/preferencias.js" || /^\/assets\/[A-Za-z0-9_-]+\.(js|css)$/.test(path)
    || /^\/fonts\/[A-Za-z0-9_-]+\.woff2$/.test(path) || ICONS.includes(path);
}

async function storeStatic(cache: Cache, path: string): Promise<Response> {
  const response = await fetch(path, { cache: "no-store", redirect: "error" });
  const type = response.headers.get("content-type") ?? "";
  if (!response.ok || (path === SHELL ? !type.includes("text/html") : type.includes("text/html"))) throw new Error("Não foi possível preparar o app.");
  await cache.put(path, response.clone());
  return response;
}

worker.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    // Só o HTML estático do app, sem respostas de domínio ou dados embutidos.
    const html = await (await storeStatic(cache, SHELL)).text();
    const paths = new Set([...ICONS, "/preferencias.js"]);
    for (const match of html.matchAll(/(?:src|href)="([^"]+)"/g)) {
      const url = new URL(match[1], worker.location.origin);
      if (url.origin === worker.location.origin && !url.search && staticPath(url.pathname)) paths.add(url.pathname);
    }
    for (const path of paths) {
      const response = await storeStatic(cache, path);
      if (path.startsWith("/assets/") && path.endsWith(".js")) {
        // A escrita para as salas carrega à parte e precisa abrir sem o PC, mesmo depois de uma atualização.
        const parts = (await response.text()).matchAll(/\bRoomWriting-[A-Za-z0-9_-]+\.(?:js|css)\b/g);
        for (const part of new Set(Array.from(parts, match => match[0]))) await storeStatic(cache, `/assets/${part}`);
        continue;
      }
      if (!path.endsWith(".css")) continue;
      for (const match of (await response.text()).matchAll(/url\(["']?([^"')]+)["']?\)/g)) {
        const url = new URL(match[1], new URL(path, worker.location.origin));
        if (url.origin === worker.location.origin && staticPath(url.pathname)) await storeStatic(cache, url.pathname);
      }
    }
    await worker.skipWaiting();
  })());
});

worker.addEventListener("activate", event => {
  event.waitUntil((async () => {
    // Descarte as projeções antigas. O próximo Hoje autorizado refaz a projeção; a fila fica no IndexedDB.
    const names = await caches.keys();
    // Uma aba já aberta ainda pede os nomes do build anterior até recarregar.
    if (names.includes(PREVIOUS_CACHE)) await retainPreviousAssets();
    await Promise.all(names.filter(name => (name.startsWith("tomorrowpath-static-") || name.startsWith("tomorrowpath-mobile-")) && name !== CACHE && name !== PREVIOUS_ASSETS).map(name => caches.delete(name)));
    await worker.clients.claim();
  })());
});

worker.addEventListener("fetch", event => {
  const url = new URL(event.request.url);
  if (event.request.method !== "GET" || url.origin !== worker.location.origin) return;
  if (url.pathname === "/api/rituals/today" && !url.search) {
    event.respondWith((async () => {
      const revision = snapshotRevision;
      const client = await worker.clients.get(event.clientId);
      // O desktop conserva o contrato original e não recebe fallback móvel.
      if (!client || !/^\/m(?:\/|$)/.test(new URL(client.url).pathname)) return fetch(event.request);
      const cache = await caches.open(CACHE);
      let response: Response;
      try {
        response = await fetch(event.request, { cache: "no-store" });
      } catch {
        await snapshotWrites;
        const saved = await cache.match(SNAPSHOT);
        const projection = saved && await saved.json();
        return projection && revision === snapshotRevision ? Response.json({ ...projection, offline: true })
          : Response.json({ code: "offline", message: "Sem conexão com o PC." }, { status: 503 });
      }
      if (response.status === 401 || response.status === 403) {
        await forgetSnapshot(response.status);
        return response;
      }
      if (response.ok && revision === snapshotRevision) {
        try {
          const projection = projectToday(await response.clone().json(), new Date().toISOString());
          await writeSnapshot(async () => {
            if (revision === snapshotRevision) await cache.put(SNAPSHOT, Response.json(projection));
          });
        } catch { /* O Hoje online continua disponível se a cópia local falhar. */ }
      }
      if (response.ok && revision !== snapshotRevision) {
        return Response.json({ code: "not_owner", message: "Este endereço só abre para a conta do dono." }, {
          status: denialStatus, headers: { "Cache-Control": "no-store" },
        });
      }
      return response;
    })());
  } else if (event.request.mode === "navigate" && /^\/m(?:\/|$)/.test(url.pathname)) {
    event.respondWith((async () => {
      let response: Response;
      try { response = await fetch(event.request); }
      catch { return (await (await caches.open(CACHE)).match(SHELL)) ?? Response.error(); }
      if (response.status === 401 || response.status === 403) await forgetSnapshot(response.status);
      return response;
    })());
  } else if (!url.search && staticPath(url.pathname)) {
    event.respondWith((async () => {
      // O cache do SW existe para o /m abrir sem o PC. No desktop ele servia
      // assets de um build antigo depois de uma atualização; fora do /m, a rede
      // (e o cache do navegador) mandam.
      const client = await worker.clients.get(event.clientId);
      if (client && !/^\/m(?:\/|$)/.test(new URL(client.url).pathname)) return fetch(event.request);
      const cache = await caches.open(CACHE);
      const cached = await cache.match(event.request);
      if (cached) return cached;
      const retained = client && hashedAsset(url.pathname)
        ? await caches.match(event.request, { cacheName: PREVIOUS_ASSETS }) : undefined;
      return retained ?? storeStatic(cache, url.pathname);
    })());
  }
  // /api/money, /api/imports, uploads e qualquer outro caminho nunca são persistidos.
});
