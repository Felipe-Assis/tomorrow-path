import { afterEach, expect, test, vi } from "vitest";
import { ApiError, postJson, request } from "../src/api/client";

afterEach(() => vi.unstubAllGlobals());

test("mutação envia o cabeçalho local e JSON", async () => {
  const fetcher = vi.fn(async () => new Response('{"id":1}'));
  vi.stubGlobal("fetch", fetcher);
  expect(await postJson("/api/teste", { value: 3 })).toEqual({ id: 1 });
  const [path, init] = fetcher.mock.calls[0] as unknown as [string, RequestInit];
  expect(path).toBe("/api/teste");
  expect(new Headers(init.headers).get("X-TomorrowPath")).toBe("1");
  expect(init.body).toBe('{"value":3}');
});

test("erro plano mantém código e mensagem do servidor", async () => {
  vi.stubGlobal("fetch", async () => new Response('{"code":"conflict","message":"Registro alterado."}', { status: 409 }));
  await expect(request("/api/teste")).rejects.toMatchObject({ status: 409, code: "conflict", message: "Registro alterado." });
});

test("falha de transporte não ecoa URL ou payload", async () => {
  vi.stubGlobal("fetch", async () => { throw new Error("payload-sintetico-confidencial"); });
  await expect(request("/api/teste")).rejects.toBeInstanceOf(ApiError);
  await expect(request("/api/teste")).rejects.toMatchObject({ code: "network" });
});

test("cliente não permite destino externo", async () => {
  const fetcher = vi.fn();
  vi.stubGlobal("fetch", fetcher);
  await expect(request("https://example.com/api")).rejects.toMatchObject({ code: "invalid_path" });
  expect(fetcher).not.toHaveBeenCalled();
});
