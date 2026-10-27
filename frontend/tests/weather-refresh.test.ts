// Follow-up da 2.9 (execucao.md; revisão 2.9 M1): com a aba aberta e o clima desligado, ligar em
// outro aparelho precisa retomar a busca horária desta aba. O backend não chama o provedor
// enquanto está desligado, então a busca local de hora em hora segue mesmo desligada.
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider, QueryObserver, environmentManager, type QueryObserverOptions } from "@tanstack/react-query";
import { afterEach, expect, test, vi } from "vitest";

let captured: QueryObserverOptions | null = null;
vi.mock("@tanstack/react-query", async (original) => {
  const real = await original<typeof import("@tanstack/react-query")>();
  return { ...real, useQuery: (options: QueryObserverOptions) => { captured = options; return { data: undefined, dataUpdatedAt: 0 }; } };
});

afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); environmentManager.setIsServer(() => typeof window === "undefined"); });

test("ligar em outro aparelho retoma a busca horária da aba que viu o clima desligado", async () => {
  const { default: WeatherRefresh } = await import("../src/views/Ajustes/Clima/WeatherRefresh");
  const { weatherRefreshInterval } = await import("../src/views/Ajustes/Clima/api");
  vi.useFakeTimers();
  environmentManager.setIsServer(() => false);
  let enabled = false;
  const fetch = vi.fn(async () => new Response(JSON.stringify({ enabled, data: null }), { status: 200, headers: { "Content-Type": "application/json" } }));
  vi.stubGlobal("fetch", fetch);
  const client = new QueryClient({ defaultOptions: { queries: { gcTime: Infinity } } });
  renderToStaticMarkup(h(QueryClientProvider, { client }, h(WeatherRefresh)));
  const observer = new QueryObserver(client, captured!);
  const stop = observer.subscribe(() => undefined);
  await vi.advanceTimersByTimeAsync(10);
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(observer.getCurrentResult().data).toMatchObject({ enabled: false });
  enabled = true; // outro aparelho ligou o clima
  await vi.advanceTimersByTimeAsync(weatherRefreshInterval);
  expect(fetch).toHaveBeenCalledTimes(2);
  expect(observer.getCurrentResult().data).toMatchObject({ enabled: true });
  await vi.advanceTimersByTimeAsync(weatherRefreshInterval);
  expect(fetch).toHaveBeenCalledTimes(3);
  stop();
  client.clear();
});
