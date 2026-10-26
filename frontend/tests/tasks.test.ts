import { afterEach, expect, test, vi } from "vitest";
import { plannedDate } from "../src/components/QuickCapture";
import { patchTask } from "../src/views/Tempo/Tarefas/api";

afterEach(() => vi.unstubAllGlobals());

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
