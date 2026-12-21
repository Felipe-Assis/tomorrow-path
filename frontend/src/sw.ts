/// <reference lib="webworker" />

import { projectToday } from "./offline/model";

const worker = globalThis as unknown as ServiceWorkerGlobalScope;
const CACHE = "tomorrowpath-mobile-v3";
const SHELL = "/m/hoje";
const SNAPSHOT = "/m/__today";
const ICONS = ["/icons/app-icon-192.png", "/icons/app-icon-512.png", "/icons/app-icon-maskable-512.png", "/ilustracoes/01-hoje-dia-livre.png"];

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
    const names = await caches.keys();
    await Promise.all(names.filter(name => (name.startsWith("tomorrowpath-static-") || name.startsWith("tomorrowpath-mobile-")) && name !== CACHE).map(name => caches.delete(name)));
    await worker.clients.claim();
  })());
});

worker.addEventListener("fetch", event => {
  const url = new URL(event.request.url);
  if (event.request.method !== "GET" || url.origin !== worker.location.origin) return;
  if (url.pathname === "/api/rituals/today" && !url.search) {
    event.respondWith((async () => {
      const client = await worker.clients.get(event.clientId);
      // O desktop conserva o contrato original e não recebe fallback móvel.
      if (!client || !/^\/m(?:\/|$)/.test(new URL(client.url).pathname)) return fetch(event.request);
      const cache = await caches.open(CACHE);
      try {
        const response = await fetch(event.request, { cache: "no-store" });
        if (response.status === 401 || response.status === 403) {
          await cache.delete(SNAPSHOT);
          return response;
        }
        if (!response.ok) return response;
        const projection = projectToday(await response.clone().json(), new Date().toISOString());
        await cache.put(SNAPSHOT, Response.json(projection));
        return response;
      } catch {
        const saved = await cache.match(SNAPSHOT);
        return saved ? Response.json({ ...await saved.json(), offline: true })
          : Response.json({ code: "offline", message: "Sem conexão com o PC." }, { status: 503 });
      }
    })());
  } else if (event.request.mode === "navigate" && /^\/m(?:\/|$)/.test(url.pathname)) {
    event.respondWith((async () => {
      try { return await fetch(event.request); }
      catch { return (await (await caches.open(CACHE)).match(SHELL)) ?? Response.error(); }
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
      return cached ?? storeStatic(cache, url.pathname);
    })());
  }
  // /api/money, /api/imports, uploads e qualquer outro caminho nunca são persistidos.
});
