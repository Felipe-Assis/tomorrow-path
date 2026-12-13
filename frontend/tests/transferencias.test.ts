import { describe, expect, it } from "vitest";
import {
  batchStopped, batchTotal, confirmText, highConfidence, invoiceLabel, linkError, suggestedIds, suggestionKey, transferBody, transfersHeadline,
  withoutLegs, type Invoice, type Leg, type Suggestion,
} from "../src/views/Dinheiro/Transferencias/model";
import { accounts } from "../e2e/dinheiro-data";

const nb = (text: string) => text.replaceAll("R$ ", "R$ ");
const leg = (id: number, extra: Partial<Leg> = {}): Leg => ({
  id, account_id: 2, posted_on: "2026-10-20", competence_month: "2026-10", description_original: "PIX", amount_cents: -50000, revision: 1, ...extra,
});

function suggestion(extra: Partial<Suggestion> = {}): Suggestion {
  return {
    from_account_id: 2, to_account_id: 3, amount_cents: 50000, out_transaction_id: 21, in_transaction_id: 22, reason: "par",
    out_leg: leg(21, { account_id: 2, amount_cents: -50000, revision: 2 }), in_leg: leg(22, { account_id: 3, amount_cents: 50000, revision: 5 }),
    ambiguous: false, between_own_accounts: false, invoice_candidates: [],
    ...extra,
  };
}

function invoice(id: number, extra: Partial<Invoice> = {}): Invoice {
  return { id, competence_month: "2026-10", due_on: "2026-11-01", informed_total_cents: 431280, ...extra };
}

it("aceita três dias no lote só quando os dois extratos trazem o titular", () => {
  const late = { out_leg: leg(21, { account_id: 2, posted_on: "2026-10-20" }), in_leg: leg(22, { account_id: 3, amount_cents: 50000, posted_on: "2026-10-23" }) };
  expect(highConfidence([suggestion(late)], accounts)).toHaveLength(0);
  expect(highConfidence([suggestion({ ...late, between_own_accounts: true })], accounts)).toHaveLength(1);
  expect(highConfidence([suggestion({ ...late, between_own_accounts: true, ambiguous: true })], accounts)).toHaveLength(0);
});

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

  it("o botão do pagamento diz qual fatura ele quita", () => {
    const payment = suggestion({ reason: "pagamento_fatura", to_account_id: 1 });
    expect(confirmText(payment, invoice(7))).toBe("Confirmar pagamento da fatura de outubro");
    expect(confirmText(payment, null)).toBe("Confirmar pagamento");
    expect(confirmText(suggestion(), null)).toBe("Confirmar transferência");
  });

  it("confirmada, a sugestão e as que dividem uma ponta com ela saem da lista já lida", () => {
    const rival = suggestion({ in_transaction_id: 23, in_leg: leg(23) });
    const other = suggestion({ out_transaction_id: 31, in_transaction_id: 32, out_leg: leg(31), in_leg: leg(32) });
    expect(withoutLegs([suggestion(), rival, other], suggestion()).map(suggestionKey)).toEqual([suggestionKey(other)]);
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

  describe("lote", () => {
    const pair = (out: number, inc: number, outDay: string, inDay: string, extra: Partial<Suggestion> = {}) => suggestion({
      out_transaction_id: out, in_transaction_id: inc,
      out_leg: leg(out, { account_id: 2, amount_cents: -50000, posted_on: outDay }), in_leg: leg(inc, { account_id: 3, amount_cents: 50000, posted_on: inDay }),
      ...extra,
    });

    it("entra só par com as duas pontas, contas ativas suas e até 1 dia entre elas", () => {
      const sameDay = pair(31, 32, "2026-10-10", "2026-10-10");
      const nextDay = pair(33, 34, "2026-10-10", "2026-10-11");
      const twoDays = pair(35, 36, "2026-10-10", "2026-10-12");
      const oneLeg = suggestion({ reason: "investimento", in_transaction_id: null, in_leg: null, to_account_id: 5 });
      const payment = pair(37, 38, "2026-10-10", "2026-10-10", { reason: "pagamento_fatura", to_account_id: 1 });
      const archived = pair(39, 40, "2026-10-10", "2026-10-10", { to_account_id: 7 });
      const unknown = pair(41, 42, "2026-10-10", "2026-10-10", { to_account_id: 99 });
      expect(highConfidence([sameDay, nextDay, twoDays, oneLeg, payment, archived, unknown], accounts).map(suggestionKey))
        .toEqual([suggestionKey(sameDay), suggestionKey(nextDay)]);
    });

    it("ponta que aparece em mais de um par deixa os dois de fora", () => {
      // O backend conta as pontas em todas as sugestões e marca as duas.
      const first = pair(51, 52, "2026-10-10", "2026-10-10", { ambiguous: true });
      const rival = pair(51, 53, "2026-10-10", "2026-10-11", { ambiguous: true });
      const alone = pair(54, 55, "2026-10-10", "2026-10-10");
      expect(highConfidence([first, rival, alone], accounts).map(suggestionKey)).toEqual([suggestionKey(alone)]);
    });

    it("par que o backend marcou como ambíguo fica de fora mesmo sem a rival na página", () => {
      // Fronteira da paginação: a outra candidata da ponta só vem na próxima página.
      const edge = pair(56, 57, "2026-10-10", "2026-10-10", { ambiguous: true });
      const alone = pair(58, 59, "2026-10-10", "2026-10-10");
      expect(highConfidence([alone, edge], accounts).map(suggestionKey)).toEqual([suggestionKey(alone)]);
    });

    it("parada diz quantas entraram e por que a seguinte não entrou, em frases próprias", () => {
      const motivo = "O mês de outubro de 2026 está fechado. Reabra o mês para mudar.";
      expect(nb(batchStopped(4, 30, "de Nubank para Itaú", 1400, motivo)))
        .toBe(nb("4 de 30 confirmadas. A de R$ 14,00, de Nubank para Itaú, não entrou. O mês de outubro de 2026 está fechado. Reabra o mês para mudar."));
      expect(batchStopped(1, 2, "de A para B", 100, "X.")).toMatch(/^1 de 2 confirmada\. /);
      expect(batchStopped(0, 2, "de A para B", 100, "X.")).toMatch(/^Nenhuma das 2 foi confirmada\. /);
    });

    it("valor diferente entre as pontas fica de fora", () => {
      const odd = pair(61, 62, "2026-10-10", "2026-10-10");
      odd.in_leg = { ...odd.in_leg!, amount_cents: 49999 };
      expect(highConfidence([odd], accounts)).toEqual([]);
    });

    it("total em BigInt, sem perder centavo", () => {
      const big = Number.MAX_SAFE_INTEGER;
      expect(batchTotal([suggestion({ amount_cents: big }), suggestion({ amount_cents: big })])).toBe(BigInt(big) * 2n);
    });
  });
});
