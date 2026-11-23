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
  for (const [permanent, expected] of [
    ["invalid_request", "Isso é um defeito do TomorrowPath"],
    ["not_found", "não está mais acessível"],
    ["forbidden", "não está mais acessível"],
    ["unauthorized", "O Google pediu para entrar de novo"],
  ]) {
    it.each([false, true])(`mostra ${permanent} junto de cota recente em qualquer ordem (%s)`, reverse => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date("2026-10-29T12:30:00Z"));
      try {
        const last = "2026-10-29T12:00:00Z";
        const issues = [
          { calendar_id: "a", name: "Principal", code: permanent, last_success_at: last },
          { calendar_id: "b", name: "Outra", code: "quota", last_success_at: last },
        ];
        if (reverse) issues.reverse();
        const html = renderToStaticMarkup(createElement(MemoryRouter, {}, createElement(GoogleFreshness, {
          status: "atrasada", last, code: issues[1].code, issues,
        })));
        expect(html).toContain(expected);
        expect(html).not.toContain("tenta de novo sozinho");
        expect(html).toContain("Última sincronização");
      } finally { vi.useRealTimers(); }
    });
  }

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

describe("data da leitura do Google (N-2)", () => {
  const render = (status: string, always?: boolean) => renderToStaticMarkup(createElement(MemoryRouter, {}, createElement(GoogleFreshness, {
    status, last: "2026-10-29T12:00:00+00:00", code: null, always,
  })));

  it("some quando está tudo em dia", () => {
    expect(render("ok")).toBe("");
  });

  it("aparece com atraso ou quando o Google pede para entrar", () => {
    expect(render("atrasada")).toContain("Última sincronização");
    expect(render("precisa_entrar")).toContain("Última sincronização");
  });

  it("continua em Ajustes mesmo em dia", () => {
    expect(render("ok", true)).toContain("Última sincronização");
  });

  it("deixa o ícone e o texto do aviso juntos", () => {
    expect(render("atrasada")).toMatch(/<p class="google__notice"><svg[^]*?<\/svg><span>A agenda está atrasada/);
  });
});
