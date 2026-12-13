import { describe, expect, it } from "vitest";
import { choiceOptions, flowText, holderWarning, splitGroups, unknownWarning, type Group, type Party } from "../src/views/Mes/Importacao/accountStatement";
import { doubleWarning, matchLabel, missingText, paired, targets, type InvoicePayment, type TransferGroup } from "../src/views/Dinheiro/Transferencias/statementTransfers";
import { transfersHeadline } from "../src/views/Dinheiro/Transferencias/model";
import type { Account } from "../src/views/Dinheiro/model";

const plain = (text: string) => text.replaceAll("\u00a0", " ");
const party = (extra: Partial<Party> = {}): Party => ({
  key: "loja", name: "Loja", histories: ["Pix enviado"], first_on: "2026-10-01", last_on: "2026-10-02", count: 2, in_cents: 0, out_cents: 500, choice: null, ...extra,
});
const group = (key: Group["key"], transfer: boolean): Group => ({ key, transfer, count: 2, in_cents: 0, out_cents: 500, parties: [party()] });
const account = (id: number, kind: Account["kind"], extra: Partial<Account> = {}) => ({ id, name: `Conta ${id}`, kind, currency: "BRL", archived_at: null, ...extra }) as Account;

describe("prévia do extrato da conta", () => {
  it("soma só o lado que existe e separa o que fica fora do mês", () => {
    expect(plain(flowText({ in_cents: 0, out_cents: 500 }))).toBe("saiu R$ 5,00");
    expect(plain(flowText({ in_cents: 100, out_cents: 500 }))).toBe("saiu R$ 5,00 · entrou R$ 1,00");
    const { outside, inside } = splitGroups([group("propria", true), group("gasto", false)]);
    expect([outside.map((item) => item.key), inside.map((item) => item.key)]).toEqual([["propria"], ["gasto"]]);
  });

  it("tira o não reconhecido dos gastos e diz quais são", () => {
    const { inside, unknown } = splitGroups([group("gasto", false), group("desconhecido", false)]);
    expect([inside.map((item) => item.key), unknown.map((item) => item.key)]).toEqual([["gasto"], ["desconhecido"]]);
    expect(unknownWarning([{ ...group("desconhecido", false), parties: [party({ histories: ["Histórico novo"] })] }])).toBe(
      "2 lançamentos têm um tipo que o TomorrowPath não conhece: Histórico novo. Confira antes de importar.");
    expect(unknownWarning([group("gasto", false)])).toBe("");
  });

  it("avisa sem nome e quando o nome não aparece em nenhum Pix", () => {
    expect(holderWarning({ holder_name: null, groups: [] })).toContain("Sem o seu nome");
    expect(holderWarning({ holder_name: "Fulano", groups: [group("gasto", false)] })).toContain("Nenhum Pix");
    expect(holderWarning({ holder_name: "Fulano", groups: [group("propria", true)] })).toBe("");
  });

  it("só oferece pagamento de fatura para quem recebeu dinheiro da conta", () => {
    expect(choiceOptions(party()).map((item) => item.label)).toEqual(["Automático", "Transferência", "Gasto", "Pagamento de fatura"]);
    expect(choiceOptions(party({ in_cents: 5, out_cents: 0 })).map((item) => item.label)).toEqual(["Automático", "Transferência", "Entrada"]);
  });
});

describe("transferências do extrato", () => {
  const investments = { account_id: 1, reason: "investimento", party: null, target_kinds: ["investimento"], in_cents: 0, out_cents: 5, legs: [] } as TransferGroup;

  it("só oferece contas ativas, em reais e do tipo do grupo", () => {
    const all = [account(1, "corrente"), account(2, "cartao"), account(3, "investimento"), account(4, "investimento", { currency: "USD" }), account(5, "investimento", { archived_at: "2026-01-01" })];
    expect(targets(investments, all).map((item) => item.id)).toEqual([3]);
  });

  it("deixa de fora a ponta que tem par na conta escolhida", () => {
    const leg = { id: 1, account_id: 1, posted_on: "2026-10-01", competence_month: "2026-10", description_original: "X", amount_cents: -5, revision: 1, pair_account_ids: [4] };
    expect([paired(leg, null), paired(leg, 3), paired(leg, 4)]).toEqual([false, false, true]);
  });

  it("mostra mês, total e o que falta da fatura, e avisa só do que conta como gasto", () => {
    const match = { account_id: 2, competence_month: "2026-10", invoice_id: null, due_on: null, total_cents: 30000, remaining_cents: 10000, missing_cents: 0 };
    expect(plain(matchLabel(match, [account(2, "cartao")]))).toBe("Conta 2, fatura de outubro · total R$ 300,00 · falta R$ 100,00");
    expect(missingText(match)).toBe("");
    expect(plain(missingText({ ...match, missing_cents: 27000 }))).toContain("Faltam R$ 270,00 em compras nesta fatura.");
    expect(plain(missingText({ ...match, missing_cents: -500 }))).toContain("passam do total em R$ 5,00");
    const payment = (counts: boolean) => ({ counts_as_expense: counts, candidates: [match], certain: true }) as unknown as InvoicePayment;
    expect(doubleWarning([payment(false)])).toBe("");
    expect(doubleWarning([payment(true), payment(true), payment(false)])).toContain("2 pagamentos de fatura podem");
    expect(transfersHeadline(0, false, 2)).toBe("Transferências para conferir.");
  });
});
