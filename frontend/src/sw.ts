/// <reference lib="webworker" />

export {};

const worker = globalThis as unknown as ServiceWorkerGlobalScope;
const CACHE = "tomorrowpath-static-v1";
const ICONS = ["/icons/app-icon-192.png", "/icons/app-icon-512.png", "/icons/app-icon-maskable-512.png"];

// Só a marca é persistida nesta base. Hoje e fila offline pertencem ao WP 2.6.
worker.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    for (const path of ICONS) {
      const response = await fetch(path, { cache: "no-store", redirect: "error" });
      if (!response.ok || response.headers.get("content-type")?.split(";")[0] !== "image/png") {
        throw new Error("Não foi possível preparar os ícones do app.");
      }
      await cache.put(path, response);
    }
  })());
});

worker.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter(name => name.startsWith("tomorrowpath-static-") && name !== CACHE).map(name => caches.delete(name)));
    await worker.clients.claim();
  })());
});

worker.addEventListener("fetch", event => {
  const url = new URL(event.request.url);
  if (event.request.method !== "GET" || url.origin !== worker.location.origin || url.search || !ICONS.includes(url.pathname)) return;
  // APIs, HTML, uploads e respostas de erro seguem pela rede, sem cópia nem fallback.
  event.respondWith((async () => {
    const cached = await (await caches.open(CACHE)).match(event.request);
    return cached ?? fetch(event.request);
  })());
});
