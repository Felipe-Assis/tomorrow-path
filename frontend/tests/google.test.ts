import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { GoogleFreshness } from "../src/views/Ajustes/Google";

function notice(code: string | null, last = "2026-10-29T12:00:00+00:00") {
  return renderToStaticMarkup(createElement(MemoryRouter, {}, createElement(GoogleFreshness, {
    status: "atrasada", last, code,
    issues: code === "not_found" ? [{ calendar_id: "primary", name: "Principal", code, last_success_at: last }] : [],
  })));
}

describe("causa da atualização atrasada do Google", () => {
  it.each([
    ["unavailable", "Sem conexão com o Google"],
    ["quota", "O TomorrowPath tenta de novo sozinho"],
    ["not_found", "não está mais acessível"],
    ["invalid_request", "Isso é um defeito do TomorrowPath"],
    [null, "A agenda está atrasada"],
  ])("mostra a causa %s e mantém a data", (code, expected) => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-10-29T14:00:00Z"));
    try {
      const html = notice(code);
      expect(html).toContain(expected);
      expect(html).toContain("29/10/2026");
      if (code !== "unavailable") expect(html).not.toContain("Sem conexão com o Google");
      if (code === "not_found") {
        expect(html).toContain("Principal");
        expect(html).toContain("Tirar da lista");
      }
    } finally { vi.useRealTimers(); }
  });

  it("não anuncia atraso por cota antes de uma hora", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-10-29T12:30:00Z"));
    try {
      const html = notice("quota");
      expect(html).not.toContain("Sem conexão");
      expect(html).not.toContain("Agenda atrasada");
      expect(html).toContain("Última sincronização");
    } finally { vi.useRealTimers(); }
  });
});
