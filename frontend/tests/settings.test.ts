import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { expect, test } from "vitest";
import Ajustes from "../src/views/Ajustes";
import { settings } from "./settings-data";
import { lastRead } from "../src/views/Ajustes/Integracoes";

function render(state: "loading" | "empty" | "error" | "stale") {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, retryOnMount: false } } });
  if (state === "empty" || state === "stale") client.setQueryData(["settings"], settings);
  if (state === "error" || state === "stale") {
    const query = client.getQueryCache().build(client, { queryKey: ["settings"] });
    query.setState({ status: "error", error: new Error("offline") });
  }
  return renderToStaticMarkup(h(QueryClientProvider, { client }, h(Ajustes)));
}

test("Ajustes distingue carregamento, erro, vazio e última leitura desatualizada", () => {
  expect(render("loading")).toContain("Carregando ajustes…");
  expect(render("error")).toContain("Não foi possível carregar os ajustes");
  expect(render("empty")).toContain("Nenhuma integração conectada");
  expect(render("empty")).toContain("Posição sem dado");
  expect(render("stale")).toContain("Os ajustes podem estar desatualizados");
  expect(render("stale")).toContain("Aparência");
});

test("última leitura usa data e hora de São Paulo, inclusive na virada do dia", () => {
  expect(lastRead("2026-10-24T02:38:00Z")).toBe("Última leitura em 23/10/2026 às 23:38");
  expect(lastRead(null)).toBe("Nenhuma leitura registrada");
});

test("valor alvo preserva o centavo no limite seguro do contrato", () => {
  const client = new QueryClient();
  client.setQueryData(["settings"], { ...settings, reserve_target_cents: 9007199254740991 });
  const html = renderToStaticMarkup(h(QueryClientProvider, { client }, h(Ajustes)));
  expect(html).toContain('value="90.071.992.547.409,91"');
});
