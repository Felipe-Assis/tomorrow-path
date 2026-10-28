import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { expect, test } from "vitest";

async function render(kind: "loading" | "empty" | "error" | "stale" | "connected") {
  const { default: Pluggy } = await import("../src/views/Ajustes/Pluggy");
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, retryOnMount: false } } });
  if (!["loading", "error"].includes(kind)) client.setQueryData(["pluggy"], {
    enabled: kind !== "empty", revision: 1, client_id: "fake-client", missing: [], batch_ids: [],
    pending_count: 0,
    items: kind === "empty" ? [] : [{
      item_id: "fake-item", label: "Banco do Brasil", status: "precisa_entrar",
      last_success_at: "2026-10-26T12:00:00Z", bank_updated_at: "2026-10-20T12:00:00Z",
      consent_expires_at: null, error_code: null, accounts: [],
    }],
  });
  if (["error", "stale"].includes(kind)) client.getQueryCache().build(client, { queryKey: ["pluggy"] }).setState({ status: "error", error: new Error("offline") });
  const html = renderToStaticMarkup(h(MemoryRouter, null, h(QueryClientProvider, { client }, h(Pluggy))));
  client.clear();
  return html;
}

test("Meu Pluggy mostra carregamento, erro, vazio e dados anteriores", async () => {
  expect(await render("loading")).toContain("Carregando Meu Pluggy…");
  expect(await render("error")).toContain("Não foi possível carregar o Meu Pluggy");
  expect(await render("empty")).toContain("Fonte opcional. Os arquivos continuam disponíveis.");
  expect(await render("empty")).toContain("Configure até 5 bancos nos primeiros 15 dias.");
  expect(await render("stale")).toContain("Os dados do Meu Pluggy podem estar desatualizados.");
  expect(await render("connected")).toContain("Reconectar o Banco do Brasil no Meu Pluggy");
  expect(await render("connected")).toContain("Sem atualizar desde");
  expect(await render("empty")).toContain('type="password"');
  expect(await render("empty")).not.toContain("client_secret");
});
