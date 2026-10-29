import type { components } from "../../api/types";
import { monthLabel, parseMonth } from "../../app/month";
import { money, plural } from "../Dinheiro/model";
import { amountText, civilToday, hours, shortDate, unitWord } from "../Metas/model";

type Proposal = components["schemas"]["ProposalView"];

export function proposalHeading(item: Proposal): string {
  if (item.payload.tipo === "categoria") {
    const count = item.quantidade === null ? "lançamentos" : plural(item.quantidade, "lançamento", "lançamentos");
    return `Pôr ${count} de ${item.payload.descricao} em ${item.titulo}`;
  }
  if (item.payload.tipo === "partes_da_meta") {
    return `${plural(item.payload.partes.length, "etapa nova", "etapas novas")} para ${item.titulo}`;
  }
  return item.titulo;
}

export default function Summary({ item }: { item: Proposal }) {
  const payload = item.payload;
  const today = civilToday();
  if (payload.tipo === "tarefa") return <ul>
    <li>{shortDate(payload.data, today)} · {hours(payload.duracao_min)}</li>
    <li>{item.area ?? "Sem área"}</li>
  </ul>;
  if (payload.tipo === "partes_da_meta") return <ul>{payload.partes.map((part, index) => {
    const unit = item.unidade;
    const target = part.target;
    const word = unit === "item" ? (Number(target) === 1 ? "item" : "itens") : unit ? unitWord(unit, Number(target)) : "";
    return <li key={index}>{part.titulo}
      {target != null && unit && <> · <span className={unit === "BRL" ? "propostas__amount tabular-nums" : undefined}>
        {unit === "BRL" ? money(BigInt(String(target).split(".")[0])) : `${amountText(String(target), unit)}${word ? ` ${word}` : ""}`}
      </span></>}
      {part.data && <> · {shortDate(part.data, today)}</>}
    </li>;
  })}</ul>;
  return <ul>
    <li>{monthLabel(parseMonth(payload.mes)!).full} · ainda sem categoria</li>
    {payload.data && <li>{shortDate(payload.data, today)}</li>}
    {payload.valor_cents != null && <li><span className="propostas__amount tabular-nums">{money(payload.valor_cents)}</span></li>}
  </ul>;
}
