import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { expect, test } from "vitest";
import { MemoryRouter } from "react-router-dom";
import Sono from "../src/views/Tempo/Sono";
import Horarios from "../src/views/Ajustes/Horarios";
import { settings } from "./settings-data";

function render(kind: "loading" | "error" | "empty" | "stale" | "disabled") {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, retryOnMount: false } } });
  if (["empty", "stale"].includes(kind)) {
    client.setQueryData(["sleep-today"], { date: "2026-10-24", window: null, sleep_enabled: true, night: null, margin_pct: 30, margin_offer: false, capacity: null, calendar_coverage: false });
    client.setQueryData(["sleep", "2026-10-24"], kind === "empty" ? [] : [{ bed_at: "2026-10-24T00:30:00-03:00", wake_at: "2026-10-24T07:30:00-03:00", source: "manual" }]);
  }
  if (kind === "error") client.getQueryCache().build(client, { queryKey: ["sleep-today"] }).setState({ status: "error", error: new Error("offline") });
  if (kind === "stale") client.getQueryCache().find({ queryKey: ["sleep", "2026-10-24"] })!.setState({ status: "error", error: new Error("offline") });
  const html = renderToStaticMarkup(h(MemoryRouter, null, h(QueryClientProvider, { client }, kind === "disabled" ? h(Horarios, { settings }) : h(Sono))));
  client.clear();
  return html;
}

test("sono distingue carregando, vazio, erro e registro desatualizado", () => {
  expect(render("loading")).toContain("Carregando horários");
  expect(render("error")).toContain("Não foi possível carregar os horários de hoje");
  expect(render("empty")).toContain("Nenhuma noite registrada neste dia");
  const stale = render("stale");
  expect(stale).toContain("O registro pode estar desatualizado");
  expect(stale).toContain('value="07:30"');
  expect(stale).toContain('aria-disabled="true"');
  expect(render("disabled")).not.toContain("Registrar noite");
});
