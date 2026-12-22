import type { BrowserContext, Page, Request, Route } from "@playwright/test";

const SLOTS = 2;
const DEADLINE_MS = 10_000;

// Experimento para o ERR_NO_BUFFER_SPACE do Chromium no Windows, ligado por
// TOMORROW_PATH_E2E_LIMIT_ASSETS=1. Só muda quando cada arquivo de /assets/ sai para o servidor.
export function limitAssets(context: BrowserContext) {
  // Em ordem de chegada: os primeiros SLOTS ocupam as vagas e os demais esperam.
  const open = new Map<Request, { page: Page; start: () => void; watchdog: NodeJS.Timeout }>();
  let limited = 0;
  let expired = 0;

  const startFirst = () => { for (const { start } of [...open.values()].slice(0, SLOTS)) start(); };
  const leave = (request: Request) => {
    const entry = open.get(request);
    if (!entry) return;
    clearTimeout(entry.watchdog);
    open.delete(request);
    // Quem sai ainda na fila também precisa soltar o handler da rota.
    entry.start();
    startFirst();
  };

  context.on("requestfinished", leave);
  context.on("requestfailed", leave);
  context.on("pageclose", (page) => { for (const [request, entry] of open) if (entry.page === page) leave(request); });

  return {
    async send(route: Route) {
      const request = route.request();
      // Pedidos do service worker ficam de fora para não mudar a instalação do PWA.
      if (request.serviceWorker() || request.method() !== "GET" || !new URL(request.url()).pathname.startsWith("/assets/")) {
        await route.continue();
        return;
      }
      limited++;
      await new Promise<void>((start) => {
        const watchdog = setTimeout(() => { expired++; leave(request); }, DEADLINE_MS);
        open.set(request, { page: request.frame().page(), start, watchdog });
        startFirst();
      });
      try {
        await route.continue();
      } catch (error) {
        leave(request);
        throw error;
      }
    },
    summary: () => `${limited} pedidos, ${expired} liberados pelo prazo`,
  };
}
