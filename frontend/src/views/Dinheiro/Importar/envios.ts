import { ApiError } from "../../../api/client";
import { displayInput } from "../../../components/FormInput/parse";
import { plural } from "../model";

/** Só a recusa (4xx) garante que o servidor não gravou. Sem resposta, com resposta ilegível ou erro 5xx, o envio pode ter entrado. */
export const wasRefused = (failure: unknown): failure is ApiError => failure instanceof ApiError && failure.status >= 400 && failure.status < 500;

/** Sem escolha vale a primeira. Uma conta escolhida que sai da lista não dá lugar a outra: o arquivo não pode mudar de conta sozinho. */
export const targetAccount = <T extends { id: number }>(usable: T[], chosen: string): T | undefined =>
  chosen ? usable.find((item) => String(item.id) === chosen) : usable[0];

export const accountGoneText = (name: string | undefined, others: boolean) =>
  `A conta ${name ?? "escolhida"} não está mais disponível para importar.${others ? " Escolha outra conta e confira uma nova prévia." : ""}`;

export const fileName = (file: { name: string }) => file.name.replace(/[\\/:*?"<>|]/g, "_").slice(0, 120) || "arquivo";
export const clock = (at: Date) => new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit" }).format(at);
export const localDay = (at: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(at);

export const lostText = (name: string, target: string, sentAt: Date, check: string) =>
  `Não foi possível confirmar a importação de ${fileName({ name })} na conta ${target}, enviada em ${displayInput(localDay(sentAt), "date")} às ${clock(sentAt)}. Ela pode já ter entrado. ${check}`;

/** Só o que a prévia mostrou: não é o total de linhas do arquivo nem o do histórico. As datas civis em AAAA-MM-DD ordenam como texto e não passam por fuso. */
export function okxCheck(movements: { posted_on: string }[]) {
  const days = movements.map((row) => row.posted_on).sort();
  if (!days.length) return "A prévia não listou movimentos, por isso não há datas para conferir. Antes de repetir, confira a conta original e o horário da última importação.";
  const [first, last] = [days[0], days.at(-1)!].map((day) => displayInput(day, "date"));
  return `A prévia listou ${plural(days.length, "movimento", "movimentos")}, ${first === last ? `de ${first}` : `de ${first} a ${last}`}. Antes de repetir, confira a conta, as datas e os valores em Investimentos, que não lista cada movimento.`;
}

/** Conta como a tela de resultado: o imposto retido acompanha o dividendo. */
export const driveWealthCheck = (preview: { positions: unknown[]; movements: { kind: string }[] }) =>
  `A prévia listou ${plural(preview.positions.length, "posição", "posições")} e ${plural(preview.movements.filter((row) => row.kind === "rendimento").length, "dividendo", "dividendos")}. Antes de repetir, confira a data e o valor das posições em Investimentos.`;
