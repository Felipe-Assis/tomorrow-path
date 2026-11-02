import { describe, expect, it } from "vitest";
import {
  installmentLabel, invoiceDifference, invoiceHeadline, invoiceOwner, iofNote, linkCandidates, linkEffect, purchaseChanges,
  reconciledOn, type Invoice, type Installment, type Purchase,
} from "../src/views/Dinheiro/Fatura/model";
import { accounts, transactions, type Transaction } from "../e2e/dinheiro-data";

const nb = (text: string) => text.replaceAll("R$ ", "R$ ");

function invoice(extra: Partial<Invoice> = {}): Invoice {
  return {
    id: 7, account_id: 1, competence_month: "2026-10", closes_on: "2026-10-24", due_on: "2026-11-01",
    informed_total_cents: 431280, previous_balance_cents: null, informed_adjustments_cents: null, statement_status: "fechada",
    reconciled_at: null, revision: 3, paid_cents: 0, remaining_cents: 431280, payment_status: "em_aberto",
    items_total_cents: 431280, old_installments_cents: 0, new_purchases_cents: 431280, other_items_cents: 0, items: [], payments: [],
    ...extra,
  };
}

const purchase = (id: number, extra: Partial<Purchase> = {}): Purchase => ({
  id, account_id: 1, description: "AMAZON MARKETPLACE", purchased_on: "2026-08-12", total_count: 10, total_cents: 157900,
  quality: "informado", first_month: "2026-09", cancelled_at: null, revision: 2, ...extra,
});

const installment = (id: number, extra: Partial<Installment> = {}): Installment => ({
  id, purchase_id: 1, number: 2, expected_month: "2026-10", expected_amount_cents: 15790, quality: "informado", state: "lancada",
  transaction_id: 14, obligation_cents: 15790, committed_cents: 0, source: "realizado", ...extra,
});

describe("fatura", () => {
  it("diferença é a mesma conta do backend: total impresso menos lançamentos, saldo anterior e ajustes", () => {
    expect(invoiceDifference(invoice())).toBe(0);
    expect(invoiceDifference(invoice({ items_total_cents: 421280 }))).toBe(10000);
    expect(invoiceDifference(invoice({ items_total_cents: 400000, previous_balance_cents: 31280, informed_adjustments_cents: 0 }))).toBe(0);
    expect(invoiceDifference(invoice({ items_total_cents: 441280 }))).toBe(-10000);
    expect(invoiceDifference(invoice({ informed_total_cents: null }))).toBeNull();
  });

  it("conciliada mostra o dia em São Paulo", () => {
    expect(reconciledOn(invoice({ reconciled_at: "2026-10-09T12:00:00+00:00" }))).toBe("09/10");
    // 01:30 UTC de 10/10 ainda é 09/10 no Rio.
    expect(reconciledOn(invoice({ reconciled_at: "2026-10-10T01:30:00+00:00" }))).toBe("09/10");
    expect(reconciledOn(invoice())).toBeNull();
  });

  it("dono da fatura: o banco do cartão, ou o nome da conta", () => {
    expect(invoiceOwner(invoice(), accounts)).toBe("Nubank");
    expect(invoiceOwner(invoice({ account_id: 99 }), accounts)).toBeNull();
    expect(invoiceOwner(invoice({ account_id: 7 }), accounts)).toBe("Carteira antiga");
  });

  it("manchete diz o estado e o que falta", () => {
    expect(invoiceHeadline(invoice({ reconciled_at: "2026-10-09T12:00:00+00:00" }), 0)).toBe("Fatura de outubro conciliada em 09/10.");
    expect(invoiceHeadline(invoice(), 1)).toBe("Falta 1 lançamento para revisar na fatura de outubro.");
    expect(invoiceHeadline(invoice(), 3)).toBe("Faltam 3 lançamentos para revisar na fatura de outubro.");
    expect(invoiceHeadline(invoice({ informed_total_cents: null }), 0)).toBe("Fatura de outubro sem o total impresso.");
    expect(invoiceHeadline(invoice(), 0)).toBe("A fatura de outubro bate com o total impresso.");
    expect(invoiceHeadline(invoice({ items_total_cents: 421280 }), 0)).toBe(nb("A fatura de outubro tem diferença de R$ 100,00."));
  });

  it("parcela n de N pela identidade explícita da compra", () => {
    const tx = transactions().find((item) => item.id === 14)!;
    expect(installmentLabel(tx, [installment(3)], [purchase(1)])).toBe("Parcela 2 de 10");
    expect(installmentLabel(tx, [installment(3)], [])).toBe("Parcela 2");
    expect(installmentLabel(transactions()[0], [installment(3)], [purchase(1)])).toBeNull();
  });

  it("IOF da compra: à parte ou incluído", () => {
    const steam = transactions().find((item) => item.id === 15)!;
    expect(iofNote(steam)).toBeNull();
    expect(iofNote({ ...steam, iof_cents: 437, iof_mode: "separate" })).toBe(nb("IOF de R$ 4,37 à parte"));
    expect(iofNote({ ...steam, iof_cents: 437, iof_mode: "included" })).toBe(nb("IOF de R$ 4,37 incluído"));
  });

  it("candidatas do estorno: compras da mesma conta, as de antes do estorno primeiro", () => {
    const pool: Transaction[] = [
      ...transactions(),
      { ...transactions()[3], id: 30, posted_on: "2026-10-25", description_original: "COMPRA DEPOIS" },
      { ...transactions()[3], id: 31, posted_on: "2026-09-02", description_original: "COMPRA SETEMBRO" },
    ];
    const credit = pool.find((item) => item.id === 12)!;
    // Antes do estorno, da mais recente para a mais antiga; depois, as posteriores, da mais próxima.
    expect(linkCandidates(credit, pool).map((item) => item.id)).toEqual([15, 13, 14, 31, 11, 30]);
    expect(linkCandidates(credit, pool).every((item) => item.kind === "despesa" && item.account_id === 1)).toBe(true);
  });

  it("candidatas do IOF: compras em moeda estrangeira primeiro, sem a própria linha e sem IOF já ligado", () => {
    const pool = transactions();
    const iof = pool.find((item) => item.id === 13)!;
    const ids = linkCandidates(iof, pool).map((item) => item.id);
    expect(ids[0]).toBe(15);
    expect(ids).not.toContain(13);
    const linked = pool.map((item) => item.id === 11 ? { ...item, iof_of_id: 15 } : item);
    expect(linkCandidates(iof, linked).map((item) => item.id)).not.toContain(15);
    const included = pool.map((item) => item.id === 15 ? { ...item, iof_cents: 437, iof_mode: "included" as const } : item);
    expect(linkCandidates(iof, included).map((item) => item.id)).not.toContain(15);
  });

  it("o que muda ao ligar", () => {
    const pool = transactions();
    expect(linkEffect(pool.find((item) => item.id === 12)!, "Lazer")).toBe("O estorno passa a seguir a categoria da compra: Lazer.");
    expect(linkEffect(pool.find((item) => item.id === 12)!, undefined)).toBe("O estorno passa a seguir a categoria da compra: sem categoria.");
    expect(linkEffect(pool.find((item) => item.id === 13)!, "Lazer")).toBe(nb("A compra passa a mostrar o IOF de R$ 4,37 à parte."));
  });

  it("edição da compra manda só o que mudou e recusa valor inválido", () => {
    const form = { description: "AMAZON MARKETPLACE", purchasedOn: "2026-08-12", count: "10", total: "1.579,00", firstMonth: "2026-09", quality: "informado", cancelled: false };
    expect(purchaseChanges(purchase(1), form)).toEqual({ changes: { expected_revision: 2 }, errors: {} });
    expect(purchaseChanges(purchase(1), { ...form, count: "12", total: "1.600", cancelled: true }))
      .toEqual({ changes: { expected_revision: 2, total_count: 12, total_cents: 160000, cancelled: true }, errors: {} });
    expect(purchaseChanges(purchase(1), { ...form, count: "0", total: "abc", description: " ", firstMonth: "2026-13" }).errors)
      .toEqual({ count: "Use um número de 1 a 600.", total: "Use só números, como 1.600 ou 1.600,00.", description: "Dê um nome à compra.", firstMonth: "Escolha o mês da primeira parcela." });
    expect(purchaseChanges(purchase(1, { total_cents: null }), { ...form, total: "" }).changes).toEqual({ expected_revision: 2 });
  });
});
