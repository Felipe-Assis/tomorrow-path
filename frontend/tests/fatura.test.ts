import { describe, expect, it } from "vitest";
import {
  installmentLabel, invoiceChanges, invoiceDifference, invoiceForm, invoiceHeadline, invoiceOwner, invoiceStep, iofNote,
  linkCandidates, linkEffect, linkInvite, linkNote, purchaseChanges, purchaseForm, reconcileError, reconciledOn, type Invoice, type Installment, type Purchase,
} from "../src/views/Dinheiro/Fatura/model";
import { money } from "../src/views/Dinheiro/model";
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
    expect(invoiceDifference(invoice())).toBe(0n);
    expect(invoiceDifference(invoice({ items_total_cents: 421280 }))).toBe(10000n);
    expect(invoiceDifference(invoice({ items_total_cents: 400000, previous_balance_cents: 31280, informed_adjustments_cents: 0 }))).toBe(0n);
    expect(invoiceDifference(invoice({ items_total_cents: 441280 }))).toBe(-10000n);
    expect(invoiceDifference(invoice({ informed_total_cents: null }))).toBeNull();
  });

  it("diferença exata no limite do contrato: conta intermediária fora do inteiro seguro não perde centavo", () => {
    const max = Number.MAX_SAFE_INTEGER;
    // 9007199254740991 − (−2) − 9007199254740991 = 2; em number a conta do meio arredonda e dá 1.
    const edge = invoice({ informed_total_cents: max, items_total_cents: -2, previous_balance_cents: max });
    expect(invoiceDifference(edge)).toBe(2n);
    expect(invoiceDifference(invoice({ informed_total_cents: -max, items_total_cents: max, previous_balance_cents: -max, informed_adjustments_cents: -max }))).toBe(0n);
    expect(invoiceHeadline(edge, 0)).toBe(nb("A fatura de outubro tem diferença de R$ 0,02."));
    expect(reconcileError("invoice_difference", edge, 0)).toBe(nb("A soma dos lançamentos não bate com o total impresso. Diferença de R$ 0,02."));
  });

  it("formata em USD a diferença e os valores maiores que o inteiro seguro", () => {
    const max = Number.MAX_SAFE_INTEGER;
    const bill = invoice({ currency: "USD", informed_total_cents: max, items_total_cents: -max });
    expect(invoiceHeadline(bill, 0)).toBe("A fatura de outubro tem diferença de US$ 180.143.985.094.819,82.");
    expect(reconcileError("invoice_difference", bill, 0)).toContain("Diferença de US$ 180.143.985.094.819,82.");
    expect(money(-invoiceDifference(bill)!, "USD")).toBe("−US$ 180.143.985.094.819,82");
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

  it("convite de ligar o IOF em destaque só com indício: descrição de IOF ou compra em moeda estrangeira na conta", () => {
    const pool = transactions();
    const find = (id: number) => pool.find((item) => item.id === id)!;
    // Estorno sempre em destaque; a descrição com IOF também, mesmo sem a lista da conta.
    expect(linkInvite(find(12), [])).toBe("destaque");
    expect(linkInvite(find(13), [])).toBe("destaque");
    // Despesa comum numa conta com compra em dólar no período: pode ser o IOF dela.
    expect(linkInvite(find(11), pool)).toBe("destaque");
    // Sem compra estrangeira na conta (a de outra conta não conta, nem a própria linha): link discreto.
    const domestic = pool.filter((item) => item.id !== 15);
    expect(linkInvite(find(11), domestic)).toBe("discreto");
    expect(linkInvite(find(11), [...domestic, { ...find(15), account_id: 2 }])).toBe("discreto");
    expect(linkInvite(find(15), [find(15)])).toBe("discreto");
    expect(linkInvite(find(11), [...domestic, { ...find(15), voided_at: "2026-10-30T12:00:00Z" }])).toBe("discreto");
  });

  it("o que muda ao ligar", () => {
    const pool = transactions();
    expect(linkEffect(pool.find((item) => item.id === 12)!, "Lazer")).toBe("O estorno passa a seguir a categoria da compra: Lazer.");
    expect(linkEffect(pool.find((item) => item.id === 12)!, undefined)).toBe("O estorno passa a seguir a categoria da compra: sem categoria.");
    expect(linkEffect(pool.find((item) => item.id === 13)!, "Lazer")).toBe(nb("A compra passa a mostrar o IOF de R$ 4,37 à parte."));
  });

  it("edição da compra manda só o que mudou e recusa valor inválido", () => {
    const form = { description: "AMAZON MARKETPLACE", purchasedOn: "12/08/2026", count: "10", total: "1.579,00", firstMonth: "09/2026", quality: "informado", cancelled: false };
    expect(purchaseChanges(purchase(1), form)).toEqual({ changes: { expected_revision: 2 }, errors: {} });
    expect(purchaseChanges(purchase(1), { ...form, count: "12", total: "1.600", cancelled: true }))
      .toEqual({ changes: { expected_revision: 2, total_count: 12, total_cents: 160000, cancelled: true }, errors: {} });
    expect(purchaseChanges(purchase(1), { ...form, count: "0", total: "abc", description: " ", firstMonth: "13/2026", purchasedOn: "31/02/2026" }).errors)
      .toEqual({ count: "Use um número de 1 a 600.", total: "Use só números, como 1.600 ou 1.600,00.", description: "Dê um nome à compra.",
        firstMonth: "Informe só mês e ano, como 10/2026. Não use uma data completa.", purchasedOn: "Informe uma data válida no formato dia/mês/ano, como 24/10/2026." });
    expect(purchaseChanges(purchase(1, { total_cents: null }), { ...form, total: "" }).changes).toEqual({ expected_revision: 2 });
    // Data e mês digitados em dia/mês/ano vão à API em ISO.
    expect(purchaseChanges(purchase(1), { ...form, purchasedOn: "13/08/2026", firstMonth: "10/2026" }).changes)
      .toEqual({ expected_revision: 2, purchased_on: "2026-08-13", first_month: "2026-10" });
    expect(purchaseForm(purchase(1))).toMatchObject({ purchasedOn: "12/08/2026", firstMonth: "09/2026" });
  });

  it("apagar total, data e primeiro mês que existiam manda null; vazio que já era vazio fica de fora", () => {
    const form = { description: "AMAZON MARKETPLACE", purchasedOn: "12/08/2026", count: "10", total: "1.579,00", firstMonth: "09/2026", quality: "informado", cancelled: false };
    const cleared = { ...form, total: " ", purchasedOn: "", firstMonth: "" };
    expect(purchaseChanges(purchase(1), cleared))
      .toEqual({ changes: { expected_revision: 2, total_cents: null, purchased_on: null, first_month: null }, errors: {} });
    expect(purchaseChanges(purchase(1), { ...cleared, description: "AMAZON" }).changes)
      .toEqual({ expected_revision: 2, description: "AMAZON", total_cents: null, purchased_on: null, first_month: null });
    expect(purchaseChanges(purchase(1, { total_cents: null, purchased_on: null, first_month: null }), cleared).changes)
      .toEqual({ expected_revision: 2 });
  });

  it("folha da fatura: total impresso, fecha em e vence em pelo mesmo PATCH, só o que mudou", () => {
    expect(invoiceForm(invoice())).toEqual({ total: "4.312,80", closes: "24/10/2026", due: "01/11/2026" });
    expect(invoiceForm(invoice({ informed_total_cents: null })).total).toBe("");
    expect(invoiceForm(invoice({ informed_total_cents: -1050 })).total).toBe("−10,50");
    const form = invoiceForm(invoice());
    expect(invoiceChanges(invoice(), form)).toEqual({ changes: { expected_revision: 3 }, errors: {} });
    expect(invoiceChanges(invoice(), { ...form, total: "4.400" }).changes).toEqual({ expected_revision: 3, informed_total_cents: 440000 });
    expect(invoiceChanges(invoice({ informed_total_cents: null }), { ...form, total: "150,00" }).changes).toEqual({ expected_revision: 3, informed_total_cents: 15000 });
    expect(invoiceChanges(invoice(), { ...form, total: "" }).changes).toEqual({ expected_revision: 3, informed_total_cents: null });
    expect(invoiceChanges(invoice({ informed_total_cents: null }), { ...form, total: "" }).changes).toEqual({ expected_revision: 3 });
    // Saldo credor: o total impresso pode ser negativo e volta igual da folha.
    expect(invoiceChanges(invoice({ informed_total_cents: -1050 }), invoiceForm(invoice({ informed_total_cents: -1050 }))).changes).toEqual({ expected_revision: 3 });
    expect(invoiceChanges(invoice(), { ...form, total: "-10,50" }).changes).toEqual({ expected_revision: 3, informed_total_cents: -1050 });
    expect(invoiceChanges(invoice(), { ...form, total: "0" }).changes).toEqual({ expected_revision: 3, informed_total_cents: 0 });
    expect(invoiceChanges(invoice(), { ...form, closes: "2026-10-20", due: "2026-10-30" }).changes)
      .toEqual({ expected_revision: 3, closes_on: "2026-10-20", due_on: "2026-10-30" });
    expect(invoiceChanges(invoice(), { total: "12,345", closes: "", due: "" }).errors)
      .toEqual({ total: "Use só números, como 1.600 ou 1.600,00.", closes: "Escolha a data do fechamento.", due: "Escolha a data do vencimento." });
    expect(invoiceChanges(invoice(), { ...form, closes: "2026-10-25", due: "2026-10-20" }).errors).toEqual({ due: "O vencimento vem depois do fechamento." });
  });

  it("próximo passo: a primária é o que destrava a fatura, não uma ação que o backend vai recusar", () => {
    const step = (extra: Partial<Invoice>, pending = 0, closed = false) => invoiceStep(invoice(extra), pending, closed);
    const why = "Conciliar confere o total impresso com os lançamentos ligados. Sem isso, o fechamento de outubro fica esperando.";
    expect(step({})).toEqual({ kind: "conciliar", title: "Conciliar a fatura", meta: why });
    expect(step({ items_total_cents: 421280 }).kind).toBe("conciliar");
    expect(step({}, 2)).toEqual({ kind: "revisar", title: "Revise os lançamentos antes de conciliar", meta: why });
    expect(step({}, 1).title).toBe("Revise o lançamento antes de conciliar");
    expect(step({ informed_total_cents: null })).toEqual({ kind: "total", title: "Conciliar a fatura",
      meta: "A fatura está sem o total impresso. Informe o total para conciliar." });
    // Lançamento para revisar vem antes do total, como na manchete.
    expect(step({ informed_total_cents: null }, 2).kind).toBe("revisar");
    expect(step({ reconciled_at: "2026-10-09T12:00:00+00:00" })).toEqual({ kind: "conciliada", title: "A fatura confere com os lançamentos",
      meta: "Volte ao fechamento para fechar outubro." });
    expect(step({ informed_total_cents: null }, 2, true)).toEqual({ kind: "fechado", title: "Outubro está fechado",
      meta: "Reabra o mês no Fechamento para mudar a fatura." });
  });

  it("recusa ao conciliar fala a língua da tela: lançamentos, total impresso e a diferença em reais", () => {
    expect(reconcileError("invoice_difference", invoice({ items_total_cents: 426280 }), 0))
      .toBe(nb("A soma dos lançamentos não bate com o total impresso. Diferença de R$ 50,00."));
    expect(reconcileError("invoice_difference", invoice({ items_total_cents: 436280 }), 0))
      .toBe(nb("A soma dos lançamentos não bate com o total impresso. Diferença de R$ 50,00."));
    expect(reconcileError("invoice_difference", invoice({ informed_total_cents: null }), 0))
      .toBe("A fatura está sem o total impresso. Informe o total para conciliar.");
    // A leitura da tela ficou velha: o backend achou diferença que a tela não vê.
    expect(reconcileError("invoice_difference", invoice(), 0)).toBe("A soma dos lançamentos não bate com o total impresso.");
    expect(reconcileError("invoice_pending", invoice(), 2)).toBe("Revise os 2 lançamentos antes de conciliar.");
    expect(reconcileError("invoice_pending", invoice(), 1)).toBe("Revise o lançamento antes de conciliar.");
    expect(reconcileError("invoice_pending", invoice(), 0)).toBe("Revise os lançamentos antes de conciliar.");
    expect(reconcileError("revision_conflict", invoice(), 0))
      .toBe("A fatura mudou desde a última leitura. Os números foram recarregados: confira e tente de novo.");
    expect(reconcileError("month_closed", invoice(), 0)).toBeNull();
  });

  it("estorno e IOF ligados dizem a qual compra, quando ela está na fatura", () => {
    const pool = transactions();
    const bought = { ...pool.find((item) => item.id === 15)!, description_original: "STEAM PURCHASE" };
    const credit = { ...pool.find((item) => item.id === 12)!, reversal_of_id: 15 };
    const iof = { ...pool.find((item) => item.id === 13)!, iof_of_id: 15 };
    expect(linkNote(credit, [bought, credit])).toBe("Estorno ligado à compra STEAM PURCHASE");
    expect(linkNote(credit, [credit])).toBe("Estorno ligado à compra");
    expect(linkNote({ ...credit, reversal_of_id: null }, [credit])).toBe("Estorno, reduz as saídas");
    expect(linkNote(iof, [bought, iof])).toBe("IOF da compra STEAM PURCHASE");
    expect(linkNote(iof, [iof])).toBe("IOF de compra internacional");
    expect(linkNote(bought, [bought])).toBeNull();
  });
});
