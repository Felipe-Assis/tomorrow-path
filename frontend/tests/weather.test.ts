import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, expect, test, vi } from "vitest";

afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });

const state = {
  enabled: true, city: "Rio de Janeiro", provider: "open_meteo",
  attribution: "Dados do tempo: Open-Meteo.com (CC BY 4.0)",
  fetched_at: "2026-10-26T11:00:00Z", stale: false, data: null,
  integration: { name: "weather", status: "ok", last_success_at: "2026-10-26T11:00:00Z", last_error_code: null, detail: null },
};

async function render(kind: "loading" | "empty" | "error" | "stale" | "disabled" | "met") {
  const { default: Clima } = await import("../src/views/Ajustes/Clima");
  const { weatherKey } = await import("../src/views/Ajustes/Clima/api");
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, retryOnMount: false } } });
  if (!["loading", "error"].includes(kind)) client.setQueryData(weatherKey, {
    ...state, enabled: kind !== "disabled", stale: kind === "stale",
    provider: kind === "met" ? "met_norway" : "open_meteo",
    integration: { ...state.integration, status: kind === "disabled" ? "desligada" : kind === "stale" ? "atrasada" : kind === "empty" ? "erro" : "ok", last_success_at: kind === "empty" ? null : state.integration.last_success_at },
  });
  if (kind === "error") client.getQueryCache().build(client, { queryKey: weatherKey }).setState({ status: "error", error: new Error("offline") });
  const html = renderToStaticMarkup(h(QueryClientProvider, { client }, h(Clima)));
  client.clear();
  return html;
}

test("Clima mantém interruptor, estado, data e atribuição", async () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-10-26T12:00:00Z"));
  expect(await render("loading")).toContain("Carregando clima");
  expect(await render("error")).toContain("Não foi possível carregar");
  expect(await render("empty")).toContain("Nenhuma leitura registrada");
  expect(await render("stale")).toContain("Leitura atrasada");
  expect(await render("stale")).toContain("26/10 às 08:00");
  expect(await render("disabled")).toContain('aria-pressed="false"');
  expect(await render("disabled")).toContain("Mostrar o tempo no céu do Hoje");
  expect(await render("met")).toContain("MET Norway (CC BY 4.0)");
  expect((await render("empty")).replace(/<[^>]+>/g, "")).toContain("Dados do tempo: Open-Meteo.com (CC BY 4.0)");
});

test("abrir e consultar de novo antes de uma hora compartilha a atualização", async () => {
  const { refreshOptions } = await import("../src/views/Ajustes/Clima/api");
  const fetcher = vi.fn().mockImplementation(() => Promise.resolve(new Response(JSON.stringify(state))));
  vi.stubGlobal("fetch", fetcher);
  const client = new QueryClient();
  await client.fetchQuery(refreshOptions);
  await client.fetchQuery(refreshOptions);
  expect(fetcher).toHaveBeenCalledTimes(1);
  expect(fetcher).toHaveBeenCalledWith("/api/weather/refresh", expect.objectContaining({ method: "POST", headers: expect.objectContaining({ "X-TomorrowPath": "1" }) }));
  client.clear();
});

test("desligar envia só a escolha ao backend local", async () => {
  const { saveWeather } = await import("../src/views/Ajustes/Clima/api");
  const fetcher = vi.fn().mockResolvedValue(new Response(JSON.stringify({ ...state, enabled: false })));
  vi.stubGlobal("fetch", fetcher);
  expect((await saveWeather(false)).enabled).toBe(false);
  expect(fetcher).toHaveBeenCalledWith("/api/weather/settings", expect.objectContaining({ method: "PUT", body: '{"enabled":false}', headers: expect.objectContaining({ "X-TomorrowPath": "1" }) }));
});

test("falha de clima não pede importação de arquivo na manchete", async () => {
  const { default: Ajustes } = await import("../src/views/Ajustes");
  const { settings } = await import("./settings-data");
  const { MemoryRouter } = await import("react-router-dom");
  const client = new QueryClient();
  client.setQueryData(["settings"], { ...settings, integrations: [...settings.integrations,
    { ...state.integration, status: "erro", last_success_at: null },
  ] });
  const html = renderToStaticMarkup(h(QueryClientProvider, { client }, h(MemoryRouter, null, h(Ajustes))));
  expect(html).toContain("Nenhum arquivo importado.");
  expect(html).not.toContain("Clima ainda não foi lida.");
  client.clear();
});
