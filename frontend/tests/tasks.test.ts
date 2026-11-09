import { afterEach, expect, test, vi } from "vitest";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { plannedDate } from "../src/components/QuickCapture";
import { patchTask } from "../src/views/Tempo/Tarefas/api";
import TasksView from "../src/views/Tempo/Tarefas";

afterEach(() => vi.unstubAllGlobals());

test.each([
  [null, "Não sei", ""],
  [0, "Não sei", "0 min"],
  [45, "45 min", "45 min"],
  [59, "59 min", "59 min"],
  [60, "1 h", "1 h"],
  [61, "1 h 01", "1 h 01"],
  [90, "1 h 30", "1 h 30"],
  [200, "3 h 20", "3 h 20"],
  [1080, "18 h", "18 h"],
])("lista formata %s minutos conforme a voz, inclusive o autorrelato", (minutes, estimate, actual) => {
  const client = new QueryClient();
  client.setQueryData(["time", "tasks", ""], { total: 1, limit: 50, offset: 0, items: [{
    id: 1, client_id: null, title: "Tarefa sintética", state: "aberta", planned_on: null, due_on: null,
    estimate_min: minutes === 0 ? null : minutes, actual_min: minutes, done_at: null,
    revision: 1, created_at: "2026-10-26T12:00:00Z", updated_at: "2026-10-26T12:00:00Z",
  }] });
  const html = renderToStaticMarkup(h(QueryClientProvider, { client }, h(MemoryRouter, null, h(TasksView))));
  expect(html).toContain(`<dt>Quanto tempo</dt><dd>${estimate}</dd>`);
  if (actual) expect(html).toContain(`<dt>Tempo realizado · autorrelato</dt><dd>${actual}</dd>`);
  else expect(html).not.toContain("Tempo realizado · autorrelato");
});

test("Hoje e Amanhã usam a data de São Paulo na virada de ano", () => {
  const instant = new Date("2027-01-01T02:59:59Z");
  expect(plannedDate("Hoje", instant)).toBe("2026-12-31");
  expect(plannedDate("Amanhã", instant)).toBe("2027-01-01");
  expect(plannedDate("Sem data", instant)).toBeNull();
  expect(plannedDate("Hoje", new Date("2027-01-01T03:00:00Z"))).toBe("2027-01-01");
});

test("PATCH passa pelo cliente comum com cabeçalho e revisão", async () => {
  const fetcher = vi.fn().mockResolvedValue(new Response(JSON.stringify({ id: 7, revision: 2 }), { status: 200 }));
  vi.stubGlobal("fetch", fetcher);
  await patchTask(7, { expected_revision: 1, state: "feita" });
  expect(fetcher).toHaveBeenCalledWith("/api/time/tasks/7", expect.objectContaining({
    method: "PATCH", headers: { "Content-Type": "application/json", "X-TomorrowPath": "1" },
    body: JSON.stringify({ expected_revision: 1, state: "feita" }),
  }));
});
