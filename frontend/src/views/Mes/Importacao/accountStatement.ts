// Textos e contas da prévia do extrato da conta. Sem I/O: tests/accountStatement.test.ts.
import type { components } from "../../../api/types";
import { money, plural } from "../../Dinheiro/model";

type S = components["schemas"];
export type Statement = S["AccountStatementOut"];
export type Group = S["StatementGroupOut"];
export type Party = S["StatementPartyOut"];
export type PartyChoice = NonNullable<Party["choice"]>;

/** Nome do grupo e, quando não é óbvio, o que acontece com ele. */
export const groupText: Record<Group["key"], { name: string; note?: string }> = {
  propria: { name: "Pix entre suas contas" },
  investimento: { name: "Investimentos", note: "Aplicações, resgates, B3 e Tesouro." },
  automatica: { name: "BB Rende Fácil", note: "Aplicação automática do saldo da própria conta." },
  devolvido: { name: "Pix devolvidos", note: "A saída e a volta se anulam. Não há nada para revisar." },
  devolucao: { name: "Devoluções de Pix sem par", note: "Não dá para saber qual Pix, até 3 dias antes, cada uma anula. Ficam para revisar." },
  pix_credito: { name: "Pix no crédito", note: "O gasto já está na fatura do cartão. O crédito e o Pix pago com ele não contam de novo." },
  escolha: { name: "Marcados por você como transferência" },
  fatura_detalhada: { name: "Pagamento de fatura que já está aqui", note: "As compras do cartão já contam como gasto." },
  fatura_sem_detalhe: { name: "Fatura sem detalhe", note: "As compras desta fatura não estão no TomorrowPath. O pagamento conta como um gasto só." },
  gasto: { name: "Gastos" },
  entrada: { name: "Entradas" },
  estorno: { name: "Estornos e cashback", note: "Diminuem os gastos." },
  rendimento: { name: "Rendimentos" },
  taxa: { name: "Juros, impostos e taxas" },
  desconhecido: { name: "Não reconhecidos", note: "Entram pelo sinal do valor e ficam para revisar." },
};

/** Grupos em que a pessoa pode dizer o que a contraparte é; os demais têm regra própria. */
const CHOOSABLE = new Set<Group["key"]>(["propria", "investimento", "escolha", "fatura_detalhada", "fatura_sem_detalhe", "gasto", "entrada", "desconhecido"]);
export const choosable = (group: Group) => CHOOSABLE.has(group.key);

export function choiceOptions(party: Party): { value: PartyChoice | ""; label: string }[] {
  return [
    { value: "", label: "Automático" },
    { value: "transferencia", label: "Transferência" },
    { value: "despesa", label: party.out_cents === 0 ? "Entrada" : party.in_cents === 0 ? "Gasto" : "Gasto ou entrada" },
    ...(party.out_cents > 0 ? [{ value: "fatura" as const, label: "Pagamento de fatura" }] : []),
  ];
}

/** "saiu R$ 10,00 · entrou R$ 5,00", só com o lado que existe. */
export function flowText({ in_cents, out_cents }: { in_cents: number; out_cents: number }): string {
  return [out_cents ? `saiu ${money(out_cents)}` : "", in_cents ? `entrou ${money(in_cents)}` : ""].filter(Boolean).join(" · ");
}

export const splitGroups = (groups: Group[]) => ({
  outside: groups.filter((group) => group.transfer),
  // O que não foi reconhecido vem primeiro, fora dos gastos.
  inside: groups.filter((group) => !group.transfer && group.key !== "desconhecido"),
  unknown: groups.filter((group) => group.key === "desconhecido"),
});

/** O nome é comparado inteiro: sem ele, ou sem nenhum Pix igual, a pessoa precisa saber. */
export function holderWarning(statement: Statement): string {
  if (!statement.holder_name) return "Sem o seu nome, um Pix entre suas contas conta como gasto ou entrada.";
  if (!statement.groups.some((group) => group.key === "propria")) return "Nenhum Pix deste arquivo tem este nome. Confira se está igual ao do banco.";
  return "";
}

/** Histórico fora da tabela do banco entra só pelo sinal: a pessoa precisa ver antes de importar. */
export function unknownWarning(groups: Group[]): string {
  const unknown = groups.find((group) => group.key === "desconhecido");
  if (!unknown) return "";
  const names = [...new Set(unknown.parties.flatMap((party) => party.histories))];
  const rest = names.length > 3 ? ` e mais ${names.length - 3}` : "";
  return `${plural(unknown.count, "lançamento tem", "lançamentos têm")} um tipo que o TomorrowPath não conhece: ${names.slice(0, 3).join(", ")}${rest}. Confira antes de importar.`;
}

export function choiceStatus(name: string, choice: PartyChoice | ""): string {
  if (choice === "transferencia") return `${name}: agora é transferência, aqui e nas próximas importações.`;
  if (choice === "despesa") return `${name}: agora conta como gasto ou entrada, aqui e nas próximas importações.`;
  if (choice === "fatura") return `${name}: agora é pagamento de fatura, aqui e nas próximas importações.`;
  return `${name}: voltou à classificação automática.`;
}

export const countText = (count: number) => plural(count, "lançamento", "lançamentos");
