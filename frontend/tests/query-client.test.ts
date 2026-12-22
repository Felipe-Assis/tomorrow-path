import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { onlineManager, QueryClientProvider, QueryObserver } from "@tanstack/react-query";
import { afterEach, expect, test, vi } from "vitest";
import { accounts } from "../e2e/dinheiro-data";
import { createQueryClient } from "../src/app/queryClient";
import { refreshOptions, type Weather } from "../src/views/Ajustes/Clima/api";
import Importar from "../src/views/Dinheiro/Importar";
import Investimentos from "../src/views/Investimentos";

function clientAt(hostname: string) {
  vi.stubGlobal("window", { location: { hostname }, matchMedia: () => ({ matches: false }) });
  return createQueryClient();
}

afterEach(() => { onlineManager.setOnline(true); vi.unstubAllGlobals(); });

test.each(["127.0.0.1", "localhost"])("em %s, ficar sem internet não segura leitura nem escrita", async (hostname) => {
  const client = clientAt(hostname);
  client.mount();
  onlineManager.setOnline(false);
  const read = vi.fn(async () => "lido");
  const write = vi.fn(async () => "gravado");
  expect(await client.fetchQuery({ queryKey: ["hoje"], queryFn: read })).toBe("lido");
  expect(await client.getMutationCache().build(client, { mutationFn: write }).execute(undefined)).toBe("gravado");
  // Servidor parado: a falha aparece na hora, sem nova tentativa.
  const refused = vi.fn(async () => { throw new Error("sem servidor"); });
  await expect(client.getMutationCache().build(client, { mutationFn: refused }).execute(undefined)).rejects.toThrow("sem servidor");
  onlineManager.setOnline(true);
  await client.resumePausedMutations();
  expect(write).toHaveBeenCalledTimes(1);
  expect(refused).toHaveBeenCalledTimes(1);
  client.unmount();
  client.clear();
});

test("no PC, a volta da internet ainda relê o que está na tela", async () => {
  const client = clientAt("127.0.0.1");
  client.mount();
  const read = vi.fn(async () => "lido");
  const stop = new QueryObserver(client, { queryKey: ["clima"], queryFn: read }).subscribe(() => undefined);
  await vi.waitFor(() => expect(client.getQueryData(["clima"])).toBe("lido"));
  const before = read.mock.calls.length;
  onlineManager.setOnline(false);
  onlineManager.setOnline(true);
  await vi.waitFor(() => expect(read).toHaveBeenCalledTimes(before + 1));
  stop();
  client.unmount();
  client.clear();
});

test("no PC, a busca do clima espera a internet voltar", async () => {
  const client = clientAt("127.0.0.1");
  client.mount();
  onlineManager.setOnline(false);
  const read = vi.fn(async () => ({}) as Weather);
  const stop = new QueryObserver(client, { ...refreshOptions, queryFn: read }).subscribe(() => undefined);
  await new Promise((resolve) => setTimeout(resolve, 0));
  expect(read).not.toHaveBeenCalled();
  onlineManager.setOnline(true);
  await vi.waitFor(() => expect(read).toHaveBeenCalledTimes(1));
  stop();
  client.unmount();
  client.clear();
});

test("pelo Tailscale, a leitura e a escrita esperam a rede e seguem uma vez só", async () => {
  const client = clientAt("casa-01.exemplo.ts.net");
  client.mount();
  onlineManager.setOnline(false);
  const read = vi.fn(async () => "lido");
  const write = vi.fn(async () => "gravado");
  const reading = client.fetchQuery({ queryKey: ["hoje"], queryFn: read });
  const mutation = client.getMutationCache().build(client, { mutationFn: write });
  const writing = mutation.execute(undefined);
  await vi.waitFor(() => expect(mutation.state.isPaused).toBe(true));
  expect(client.getQueryState(["hoje"])?.fetchStatus).toBe("paused");
  expect(read).not.toHaveBeenCalled();
  expect(write).not.toHaveBeenCalled();
  onlineManager.setOnline(true);
  expect(await Promise.all([reading, writing])).toEqual(["lido", "gravado"]);
  expect(write).toHaveBeenCalledTimes(1);
  client.unmount();
  client.clear();
});

test("o texto da leitura pausada aparece fora do PC e não aparece no PC", () => {
  const render = (hostname: string) => {
    const client = clientAt(hostname);
    vi.stubGlobal("document", { activeElement: null });
    onlineManager.setOnline(false);
    client.setQueryData(["money", "accounts"], accounts);
    const screen = (view: typeof Importar) => renderToStaticMarkup(h(QueryClientProvider, { client }, h(MemoryRouter, null, h(view))));
    const html = [screen(Importar), screen(Investimentos)];
    client.clear();
    return html;
  };
  const [importing, investments] = render("casa-01.exemplo.ts.net");
  expect(importing).toContain("Sem rede, a leitura está pausada. Reconecte para ver a última importação.");
  expect(investments).toContain("Sem rede, a leitura está pausada. Reconecte para continuar.");
  for (const html of render("127.0.0.1")) expect(html).not.toContain("Sem rede");
});
