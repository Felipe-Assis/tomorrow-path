import { describe, expect, it } from "vitest";
import { projectToday, normalizeOperation } from "../src/offline/model";

describe("limites da persistência móvel", () => {
  it("projeta cada campo e descarta dinheiro até dentro das coleções", () => {
    const view = projectToday({
      date: "2026-10-29", invoices: [{ total_cents: 999, account_name: "Privado" }],
      upload_destinations: [{ id: 1, name: "Privado" }], night: { asleep_min: 500 }, capacity: { saldo_min: 60 },
      events: [{ title: "Caminhar", start: "2026-10-29T10:00:00-03:00", end: null, transparent: false, amount_cents: 999 }],
      tasks: [{ id: 1, title: "Ler", state: "aberta", estimate_min: 15, planned_on: "2026-10-29", due_on: null, account: "Privado" }],
      habits: [{ id: 1, name: "Água", result: null, paused: false, minimum: null, balance: 999 }],
    }, "2026-10-29T10:40:00Z");
    expect(view.read_at).toBe("2026-10-29T10:40:00Z");
    expect(Object.keys(view).sort()).toEqual(["date", "events", "habits", "read_at", "tasks"]);
    expect(JSON.stringify(view)).not.toMatch(/Privado|999|invoices|capacity|night|balance|account/);
    expect(view.habits[0].name).toBe("Água");
  });

  it("guarda se o evento é de dia inteiro; snapshot antigo sem o campo vale como horário", () => {
    const view = projectToday({
      date: "2026-10-29", tasks: [], habits: [],
      events: [
        { title: "Feriado", start: "2026-10-29T00:00:00-03:00", end: null, transparent: true, all_day: true },
        { title: "Caminhar", start: "2026-10-29T10:00:00-03:00", end: null, transparent: false },
      ],
    }, "2026-10-29T10:40:00Z");
    expect(view.events.map(e => e.all_day)).toEqual([true, false]);
  });

  it("recusa resposta que não seja Hoje e não inventa data de leitura", () => {
    expect(() => projectToday({ code: "not_owner" }, "2026-10-29T10:40:00Z")).toThrow();
  });

  it("a fila admite apenas captura e marca com UUID e campos conhecidos", () => {
    const client_id = "00000000-0000-4000-8000-000000000001";
    expect(normalizeOperation({ kind: "task", client_id, title: "  Ler  ", planned_on: null, estimate_min: null })).toEqual({
      kind: "task", client_id, title: "Ler", planned_on: null, estimate_min: null,
    });
    // Sem prazo, o corpo é o mesmo de antes; assim a fila já gravada compara igual.
    const planned = { kind: "task", client_id, title: "Ler", planned_on: "2026-10-28", estimate_min: null };
    expect(normalizeOperation({ ...planned, due_on: null })).toEqual(planned);
    expect(normalizeOperation({ ...planned, due_on: "2026-10-30" })).toEqual({ ...planned, due_on: "2026-10-30" });
    for (const item of [
      { ...planned, due_on: "30/10/2026" },
      { kind: "money", client_id, amount: 12 },
      { kind: "task", client_id, title: "Ler", account: "Privado" },
      { kind: "task", client_id: "bad", title: "Ler" },
      { kind: "habit", client_id, habit_id: 1, day: "2026-10-29", result: "falta" },
    ]) expect(() => normalizeOperation(item)).toThrow();
  });
});
