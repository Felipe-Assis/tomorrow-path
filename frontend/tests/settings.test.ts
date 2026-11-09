import { createElement as h, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, expect, test, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import Ajustes from "../src/views/Ajustes";
import { settings } from "./settings-data";
import { date, lastRead } from "../src/views/Ajustes/Integracoes";
import AjustesSecao from "../src/views/Ajustes/Secao";
import { secoes } from "../src/views/Ajustes/secoes";

const secao = (slug: string) => h(AjustesSecao, { item: secoes.find(item => item.slug === slug)! });

afterEach(() => vi.useRealTimers());

function render(state: "loading" | "empty" | "error" | "stale", page: ReactElement = h(Ajustes)) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, retryOnMount: false } } });
  if (state === "empty" || state === "stale") client.setQueryData(["settings"], settings);
  if (state === "error" || state === "stale") {
    const query = client.getQueryCache().build(client, { queryKey: ["settings"] });
    query.setState({ status: "error", error: new Error("offline") });
  }
  return renderToStaticMarkup(h(MemoryRouter, null, h(QueryClientProvider, { client }, page)));
}

test("Ajustes distingue carregamento, erro, vazio e última leitura desatualizada", () => {
  expect(render("loading")).toContain("Carregando ajustes…");
  expect(render("error")).toContain("Não foi possível carregar os ajustes");
  expect(render("loading", secao("integracoes"))).toContain("Carregando ajustes…");
  expect(render("error", secao("horarios"))).toContain("Não foi possível carregar os ajustes");
  // No índice, o estado das fontes é a linha do cartão Integrações, não a manchete.
  expect(render("empty")).toContain('<span id="ajustes-integracoes-estado" class="ajustes-indice__estado">Nenhum arquivo importado</span>');
  expect(render("empty", secao("integracoes"))).toContain("Posição sem dado");
  expect(render("stale")).toContain("Os ajustes podem estar desatualizados");
  expect(render("stale", secao("aparencia"))).toContain("Os ajustes podem estar desatualizados");
  expect(render("stale", secao("aparencia"))).toContain("Aparência");
});

test("última leitura usa data e hora de São Paulo, inclusive na virada do dia", () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-10-26T12:00:00Z"));
  expect(lastRead("2026-10-24T02:38:00Z")).toBe("Última leitura em 23/10 às 23:38");
  expect(lastRead("2025-10-24T02:38:00Z")).toBe("Última leitura em 23/10/2025 às 23:38");
  expect(lastRead(null)).toBe("Nenhuma leitura registrada");
});

test("data omite só o ano atual de São Paulo, inclusive na virada do ano", () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2027-01-01T02:00:00Z"));
  expect(date("2026-10-20")).toBe("20/10");
  expect(date("2025-10-20")).toBe("20/10/2025");
  expect(date("2027-01-01T01:00:00Z")).toBe("31/12");
});

test("integrações usam palavras comuns e oferecem a conexão Google", () => {
  const html = render("empty", secao("integracoes"));
  expect(html).not.toMatch(/Chega na V1|Chega na fase/);
  expect(html).toContain('href="/ajustes/google" data-discover="true">Ver a conexão com o Google</a>');
  expect(html).not.toContain("Ainda não disponível");
  expect(html).toContain("Claude (MCP)");
});

test("valor alvo preserva o centavo no limite seguro do contrato", () => {
  const client = new QueryClient();
  client.setQueryData(["settings"], { ...settings, reserve_target_cents: 9007199254740991 });
  const html = renderToStaticMarkup(h(MemoryRouter, null, h(QueryClientProvider, { client }, secao("aparencia"))));
  expect(html).toContain('value="90.071.992.547.409,91"');
});
