import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { expect, test } from "vitest";

type Status = { enabled: boolean; username: string | null; status: string | null; error_code: string | null; last_success_at: string | null };
const off: Status = { enabled: false, username: null, status: null, error_code: null, last_success_at: null };
const on: Status = { enabled: true, username: "usuario-teste", status: "ok", error_code: null, last_success_at: `${new Date().getFullYear()}-10-24T14:40:00Z` };

async function section(state: Status) {
  const { default: LastFm } = await import("../src/views/Ajustes/LastFm");
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, retryOnMount: false } } });
  client.setQueryData(["lastfm"], state);
  const html = renderToStaticMarkup(h(QueryClientProvider, { client }, h(LastFm)));
  client.clear();
  return html;
}

async function block(data: object) {
  const { default: Bloco } = await import("../src/views/Ajustes/LastFm/Bloco");
  return renderToStaticMarkup(h(Bloco, { year: 2026, block: { key: "lastfm", data } as never }));
}

const summary = (scrobbles: number, plays = 120) => ({
  scrobbles, fetched_at: "2026-10-20T15:00:00+00:00", stale: false,
  artists: scrobbles ? [{ name: "Artista Um", plays }] : [],
  tracks: scrobbles ? [{ name: "Faixa A", artist: "Artista Um", plays: 1 }] : [],
});

test("o bloco do Ano usa o cabeçalho de apoio, com a data na nota", async () => {
  const html = await block(summary(4321));
  expect(html).toContain('class="ano-section-head"');
  expect(html).toMatch(/<h2 id="ano-lastfm-title">Música em 2026<\/h2>/);
  expect(html).toContain('<span class="ano-section-head__note">Atualizado em 20/10</span>');
  expect(await block({ ...summary(4321), stale: true })).toContain("Sem atualização desde 20/10");
});

test("o bloco concorda o plural e diz a unidade de cada número", async () => {
  expect(await block(summary(1))).toContain("1 execução no Last.fm");
  expect(await block(summary(4321))).toContain("4.321 execuções no Last.fm");
  const html = await block(summary(4321));
  expect(html).toContain("· 120 execuções");
  expect(html).toContain("· 1 execução<");
});

test("um ano sem música vira uma linha só", async () => {
  const html = await block(summary(0));
  expect(html).toContain("Nenhuma música registrada no Last.fm em 2026.");
  expect(html).not.toContain("<ol");
  expect(html).not.toContain("Artistas mais ouvidos");
});

test("Ajustes mostra data e hora da última leitura, no padrão da OKX", async () => {
  const html = await section(on);
  expect(html).toContain("Conectado como usuario-teste");
  expect(html).toContain("Última leitura em 24/10 às 11:40");
  const late = await section({ ...on, status: "atrasada", error_code: "unavailable" });
  expect(late).toContain("Sem atualização desde 24/10 às 11:40.");
  expect(late).toContain("O último resumo continua guardado.");
});

test("a primeira leitura que falha não promete um resumo guardado", async () => {
  const html = await section({ ...on, status: "atrasada", error_code: "unavailable", last_success_at: null });
  expect(html).toContain("Não foi possível fazer a primeira leitura. Tente de novo mais tarde.");
  expect(html).not.toContain("O último resumo continua guardado.");
  expect(html).not.toContain("Nenhuma leitura registrada.");
});

test("com a chave recusada, a ação principal é desconectar", async () => {
  const html = await section({ ...on, status: "precisa_entrar", error_code: "unauthorized" });
  expect(html).not.toContain("Atualizar agora");
  expect(html).toMatch(/button--primary[^>]*>Desconectar o Last\.fm/);
});

test("o formulário diz onde pegar a chave e explica o formato do usuário", async () => {
  const html = await section(off);
  expect(html).toContain("last.fm/api/account/create");
  expect(html).toContain('id="lastfm-username-hint"');
  expect(html).toContain("letras, números, _ ou -");
  expect(html).not.toContain("pattern=");
});
