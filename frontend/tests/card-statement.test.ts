import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import FaturaResumo from "../src/views/Mes/Importacao/FaturaResumo";
import { pdfFailure, statementReady, type CardStatement } from "../src/views/Mes/Importacao/cardStatement";

const statement: CardStatement = {
  bank: "inter", competence_month: null, closes_on: null, due_on: "2026-11-10",
  informed_total_cents: 12500, parsed_total_cents: 12500, difference_cents: 0,
  previous_payments: [{ posted_on: "2026-10-10", amount_cents: 8300 }],
  invoice_id: null, confirmed: false, invoice_revision: null,
};
const dates = { competence_month: "2026-10", closes_on: "2026-10-31" };
const confirmed = { ...statement, ...dates, confirmed: true };
const render = (data = statement, busy = false) => renderToStaticMarkup(h(MemoryRouter, null, h(FaturaResumo, {
  statement: data, dates: { competence_month: data.competence_month ?? "", closes_on: data.closes_on ?? "" },
  busy, newAmount: 10000, onChange: () => {}, onConfirm: () => {},
})));

describe("conferência da fatura Inter", () => {
  it("exige datas persistidas e confirmadas, mesmo com total correto", () => {
    expect(statementReady(statement, dates)).toBe(false);
    expect(statementReady({ ...statement, ...dates }, dates)).toBe(false);
    expect(statementReady(confirmed, dates)).toBe(true);
    expect(statementReady({ ...confirmed, closes_on: null }, dates)).toBe(false);
  });
  it("bloqueia total divergente e edição posterior à confirmação", () => {
    expect(statementReady({ ...confirmed, difference_cents: 1 }, dates)).toBe(false);
    expect(statementReady(confirmed, { ...dates, competence_month: "2026-09" })).toBe(false);
    expect(statementReady(confirmed, { ...dates, closes_on: "2026-10-30" })).toBe(false);
  });
  it("não deduz as datas pelo vencimento e separa pagamento anterior e valor novo", () => {
    const html = render();
    expect(html).toContain('type="month"');
    expect(html).toContain('value=""');
    expect(html).toContain("Aguardando confirmação das datas");
    expect(html).toContain("Total do PDF");
    expect(html).toContain("Total interpretado");
    expect(html).toContain("Diferença");
    expect(html).toContain("Montante novo a importar");
    expect(html).toContain("125,00");
    expect(html).toContain("100,00");
    expect(html).toContain("83,00");
    expect(html).toContain("não cria receita nem transferência");
    expect(html).not.toContain("Fatura conciliada");
  });
  it("retoma confirmação e vínculo persistidos e impede reconfirmar enquanto ocupado", () => {
    const html = render({ ...confirmed, invoice_id: 42, invoice_revision: 2 }, true);
    expect(html).toContain('value="2026-10"');
    expect(html).toContain('value="2026-10-31"');
    expect(html).toContain("Datas confirmadas");
    expect(html).toContain('/dinheiro/faturas/42');
    expect(html).toContain('disabled=""');
  });
  it("divergência não apresenta o PDF como conferido", () => {
    const html = render({ ...statement, difference_cents: -100 });
    expect(html).toContain("Não foi possível conferir esta fatura");
    expect(html).not.toContain("Total do PDF confere");
    expect(html).toContain('disabled=""');
  });
  it("não mostra link quando o campo opcional da fatura está ausente", () => {
    const html = render({ ...statement, invoice_id: undefined });
    expect(html).not.toContain("/dinheiro/faturas/");
  });
});

describe("falhas do PDF", () => {
  it.each(["pdf_invalid", "pdf_password_required", "pdf_no_text", "pdf_layout_unknown", "total_divergente"])("explica %s sem sugerir CSV ou afirmar ausência de temporários", (code) => {
    const message = pdfFailure(code);
    expect(message).toContain("Nenhum lançamento foi importado");
    expect(message).not.toMatch(/CSV|Nada foi gravado|temporário/i);
  });
});
