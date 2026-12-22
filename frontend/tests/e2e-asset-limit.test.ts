import { EventEmitter } from "node:events";
import type { BrowserContext, Route } from "@playwright/test";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { limitAssets } from "../e2e/asset-limit";

const settle = () => vi.advanceTimersByTimeAsync(0);

function scenario() {
  const context = new EventEmitter();
  const limit = limitAssets(context as unknown as BrowserContext);
  const sent: string[] = [];
  const send = (path: string, { page = "a", method = "GET", worker = false, error }: { page?: string; method?: string; worker?: boolean; error?: Error } = {}) => {
    const request = {
      url: () => `http://127.0.0.1:1${path}`, method: () => method, serviceWorker: () => worker ? {} : null,
      frame: () => { if (worker) throw new Error("Service worker não tem frame."); return { page: () => page }; },
    };
    const done = limit.send({ request: () => request, continue: async () => { sent.push(path); if (error) throw error; } } as unknown as Route);
    return { request, done };
  };
  return { context, limit, sent, send };
}

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

test("dois arquivos saem por vez e a vaga só abre no fim do mesmo pedido", async () => {
  const { context, limit, sent, send } = scenario();
  const [first, second, third, fourth] = ["/assets/1.js", "/assets/2.js", "/assets/3.js", "/assets/4.css"].map((path) => send(path));
  await settle();
  expect(sent).toEqual(["/assets/1.js", "/assets/2.js"]);
  // Outro pedido com o mesmo endereço não devolve a vaga.
  context.emit("requestfinished", { ...first.request });
  await settle();
  expect(sent).toHaveLength(2);
  context.emit("requestfinished", second.request);
  await settle();
  expect(sent).toEqual(["/assets/1.js", "/assets/2.js", "/assets/3.js"]);
  context.emit("requestfailed", first.request);
  await settle();
  expect(sent).toEqual(["/assets/1.js", "/assets/2.js", "/assets/3.js", "/assets/4.css"]);
  context.emit("requestfinished", third.request);
  context.emit("requestfinished", fourth.request);
  await vi.advanceTimersByTimeAsync(10_000);
  expect(limit.summary()).toBe("4 pedidos, 0 liberados pelo prazo");
});

test("API, escrita, outros caminhos e service worker não esperam vaga", async () => {
  const { limit, sent, send } = scenario();
  send("/assets/1.js"); send("/assets/2.js"); send("/assets/fila.js");
  send("/api/goals"); send("/metas"); send("/preferencias.js");
  send("/assets/envio", { method: "POST" });
  send("/assets/precache.js", { worker: true });
  await settle();
  expect([...sent].sort()).toEqual(["/api/goals", "/assets/1.js", "/assets/2.js", "/assets/envio", "/assets/precache.js", "/metas", "/preferencias.js"]);
  expect(limit.summary()).toBe("3 pedidos, 0 liberados pelo prazo");
});

test("fechar uma página devolve as vagas e solta a fila dela", async () => {
  const { context, sent, send } = scenario();
  send("/assets/a1.js"); send("/assets/a2.js");
  const queued = send("/assets/a3.js");
  send("/assets/b1.js", { page: "b" }); send("/assets/b2.js", { page: "b" }); send("/assets/b3.js", { page: "b" });
  await settle();
  expect(sent).toEqual(["/assets/a1.js", "/assets/a2.js"]);
  context.emit("pageclose", "a");
  await queued.done;
  await settle();
  expect(sent.filter((path) => path.startsWith("/assets/b"))).toEqual(["/assets/b1.js", "/assets/b2.js"]);
});

test("pedido cancelado na fila não ocupa vaga", async () => {
  const { context, sent, send } = scenario();
  const first = send("/assets/1.js");
  send("/assets/2.js");
  const cancelled = send("/assets/3.js");
  send("/assets/4.js");
  context.emit("requestfailed", cancelled.request);
  await cancelled.done;
  expect(sent).not.toContain("/assets/4.js");
  context.emit("requestfinished", first.request);
  await settle();
  expect(sent).toContain("/assets/4.js");
});

test("sem evento de fim, o prazo de 10 s libera e fica anotado", async () => {
  const { limit, sent, send } = scenario();
  send("/assets/1.js"); send("/assets/2.js"); send("/assets/3.js");
  await vi.advanceTimersByTimeAsync(9_999);
  expect(sent).toHaveLength(2);
  await vi.advanceTimersByTimeAsync(1);
  expect(sent).toHaveLength(3);
  expect(limit.summary()).toBe("3 pedidos, 3 liberados pelo prazo");
  expect(vi.getTimerCount()).toBe(0);
});

test("falha ao continuar devolve a vaga e segue visível", async () => {
  const { sent, send } = scenario();
  const failure = new Error("Falha ao continuar.");
  const failed = expect(send("/assets/1.js", { error: failure }).done).rejects.toBe(failure);
  send("/assets/2.js"); send("/assets/3.js");
  await failed;
  await settle();
  expect(sent).toEqual(["/assets/1.js", "/assets/2.js", "/assets/3.js"]);
});
