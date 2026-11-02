import { describe, expect, it } from "vitest";
import {
  invoiceCandidates, invoiceLabel, linkError, suggestedIds, suggestionKey, transferBody, transfersHeadline,
  type Invoice, type Suggestion,
} from "../src/views/Dinheiro/Transferencias/model";
import { transactions, type Transaction } from "../e2e/dinheiro-data";

const nb = (text: string) => text.replaceAll("R$ ", "R$ ");
const leg = (id: number, extra: Partial<Transaction> = {}): Transaction => ({ ...transactions()[0], id, ...extra });

function suggestion(extra: Partial<Suggestion> = {}): Suggestion {
  return {
    from_account_id: 2, to_account_id: 3, amount_cents: 50000, out_transaction_id: 21, in_transaction_id: 22, reason: "par",
    out_leg: leg(21, { account_id: 2, amount_cents: -50000, revision: 2 }), in_leg: leg(22, { account_id: 3, amount_cents: 50000, revision: 5 }),
    ...extra,
  };
}

function invoice(id: number, extra: Partial<Invoice> = {}): Invoice {
  return {
    id, account_id: 1, competence_month: "2026-10", closes_on: "2026-10-24", due_on: "2026-11-01",
    informed_total_cents: 431280, previous_balance_cents: null, informed_adjustments_cents: null, statement_status: "fechada",
    reconciled_at: null, revision: 3, paid_cents: 0, remaining_cents: 431280, payment_status: "em_aberto",
    items_total_cents: 431280, old_installments_cents: 0, new_purchases_cents: 431280, other_items_cents: 0, items: [], payments: [],
    ...extra,
  };
}

describe("transferências", () => {
  it("o pedido leva as revisões lidas das duas pontas e confirma como própria", () => {
    expect(transferBody(suggestion(), null)).toEqual({
      from_account_id: 2, to_account_id: 3, amount_cents: 50000, out_transaction_id: 21, in_transaction_id: 22,
      kind: "propria", invoice_id: null, leg_revisions: { "21": 2, "22": 5 },
    });
  });

  it("uma ponta só manda só a revisão dela", () => {
    const body = transferBody(suggestion({ reason: "investimento", in_transaction_id: null, in_leg: null, to_account_id: 5 }), null);
    expect(body.leg_revisions).toEqual({ "21": 2 });
    expect(body.in_transaction_id).toBeNull();
  });

  it("pagamento de fatura leva a fatura escolhida", () => {
    const body = transferBody(suggestion({ reason: "pagamento_fatura", to_account_id: 1 }), invoice(7));
    expect([body.kind, body.invoice_id]).toEqual(["pagamento_fatura", 7]);
  });

  it("faturas candidatas: do cartão de destino, mesma competência ou vencimento a até 10 dias", () => {
    const item = suggestion({ reason: "pagamento_fatura", to_account_id: 1, in_leg: null, in_transaction_id: null,
      out_leg: leg(21, { account_id: 2, posted_on: "2026-11-01", competence_month: "2026-11" }) });
    const october = invoice(7);
    const november = invoice(8, { competence_month: "2026-11", due_on: "2026-12-01" });
    const otherCard = invoice(9, { account_id: 4, competence_month: "2026-11" });
    const farAway = invoice(10, { competence_month: "2026-06", due_on: "2026-07-01" });
    expect(invoiceCandidates(item, [farAway, november, otherCard, october]).map((entry) => entry.id)).toEqual([7, 8]);
    expect(invoiceCandidates(suggestion(), [october])).toEqual([]);
  });

  it("rótulo da fatura mostra o total impresso para comparar com o pago", () => {
    expect(invoiceLabel(invoice(7))).toBe(nb("Fatura de outubro · vence 01/11 · total R$ 4.312,80"));
    expect(invoiceLabel(invoice(7, { informed_total_cents: null }))).toBe("Fatura de outubro · vence 01/11 · sem o total impresso");
  });

  it("manchete conta as sugestões", () => {
    expect(transfersHeadline(0, false)).toBe("Nenhuma transferência para confirmar.");
    expect(transfersHeadline(1, false)).toBe("1 transferência para confirmar.");
    expect(transfersHeadline(3, false)).toBe("3 transferências para confirmar.");
    expect(transfersHeadline(100, true)).toBe("100 ou mais transferências para confirmar.");
  });

  it("ids sugeridos e chaves distintas para a mesma ponta em contas diferentes", () => {
    const one = suggestion({ reason: "investimento", in_transaction_id: null, in_leg: null, to_account_id: 5 });
    const two = { ...one, to_account_id: 6 };
    expect([...suggestedIds([suggestion(), one])].sort()).toEqual([21, 22]);
    expect(suggestionKey(one)).not.toBe(suggestionKey(two));
  });

  it("409 com as palavras da tela; o resto usa a mensagem do backend", () => {
    expect(linkError("revision_conflict", "desfazer")).toContain("A transferência mudou");
    expect(linkError("revision_conflict", "confirmar")).toContain("Um dos lançamentos mudou");
    expect(linkError("month_closed", "desfazer")).toBeNull();
  });
});
