// Dinheiro › O que se repete: quanto custa por mês o que volta todo mês. Só leitura.
import { useEffect } from "react";
import { currentMonth, monthLabel, parseMonth } from "../../../app/month";
import { Icon, type IconName } from "../../../app/Icons";
import ActionLink from "../../../components/ActionLink";
import EmptyState from "../../../components/EmptyState";
import PageHeader from "../../../components/PageHeader";
import { categoryIcon, categorySlug } from "../../Mes/model";
import { useRecurringSpend } from "../api";
import { ledgerSearch, money, plural } from "../model";
import { LoadState, MoneyNav, Pill } from "../shared";
import { changeText, headline, ledgerLink, lineName, MIN_MONTHS, shortMonth, type RecurringSpend, type SpendLine } from "./model";
import "./Recorrentes.css";

const groups: { key: SpendLine["group"]; title: string; note: string; icon: IconName }[] = [
  { key: "fixo", title: "Valor fixo", note: "uma cobrança por mês", icon: "i-cal-vencimento" },
  { key: "habito", title: "Hábito", note: "valor ou frequência varia", icon: "i-habito" },
  { key: "espalhado", title: "Espalhado", note: "várias lojas na categoria", icon: "i-area" },
];

/** Uma barra por mês; os valores estão em texto ao abrir a linha. */
function Trace({ values }: { values: number[] }) {
  const top = Math.max(...values, 1);
  return <svg className="repeat__trace" viewBox={`0 0 ${values.length * 10} 24`} preserveAspectRatio="none" aria-hidden="true" focusable="false">
    {values.map((value, index) => {
      const height = value > 0 ? Math.max(3, value / top * 24) : 1;
      return <rect key={index} className={value > 0 ? undefined : "repeat__zero"} x={index * 10 + 2} y={24 - height} width="5" height={height} />;
    })}
  </svg>;
}

function Line({ line, months }: { line: SpendLine; months: string[] }) {
  const change = changeText(line);
  const category = line.category_name ?? "Sem categoria";
  const slug = categorySlug(category);
  return <li>
    <details className="repeat" data-cat={slug}>
      <summary>
        <span className="repeat__icon"><Icon name={categoryIcon(slug)} /></span>
        <span className="repeat__main">
          <span className="money-list__name">{lineName(line)}</span>
          <span className="money-note tabular-nums">{line.name !== null && `${category} · `}total {money(line.total_cents)}</span>
        </span>
        <Trace values={line.month_cents} />
        <span className="repeat__value">
          <span className="money-list__value">{money(line.monthly_cents)}<span className="visually-hidden"> por mês</span></span>
          {line.stopped && <Pill tone="neutral" icon="i-info">Parou</Pill>}
          {change && <span className={`repeat__change repeat__change--${line.change_cents! > 0 ? "up" : "down"}`}><Icon name="i-chevron" />{change}</span>}
        </span>
        <span className="repeat__open"><Icon name="i-chevron" /></span>
      </summary>
      <div className="repeat__detail">
        <ol className="repeat__months" aria-label={`${lineName(line)} por mês`}>
          {months.map((month, index) => <li key={month}><span>{shortMonth(month)}</span><span className="tabular-nums">{money(line.month_cents[index])}</span></li>)}
        </ol>
        <ActionLink icon="i-dinheiro" to={ledgerLink(line)}>{`Ver lançamentos de ${monthLabel(parseMonth(line.ledger_month)!).name}`}</ActionLink>
      </div>
    </details>
  </li>;
}

function Groups({ data }: { data: RecurringSpend }) {
  return <>
    {groups.map(({ key, title, note, icon }) => {
      const lines = data.lines.filter((line) => line.group === key);
      if (!lines.length) return null;
      const monthly = lines.reduce((sum, line) => sum + (line.stopped ? 0 : line.monthly_cents), 0);
      return <section key={key} aria-labelledby={`repeat-${key}`}>
        <div className="repeat-head">
          <h2 id={`repeat-${key}`}><Icon name={icon} />{title}</h2>
          <span className="money-note repeat-head__note">{note}</span>
          <span className="repeat-head__value tabular-nums">{money(monthly)} por mês</span>
        </div>
        <ul className="money-list repeat-list">{lines.map((line) => <Line key={`${line.category_id}-${line.name}`} line={line} months={data.months} />)}</ul>
      </section>;
    })}
    <details className="money-fold">
      <summary><Icon name="i-chevron" />Como calculamos</summary>
      <p className="money-note repeat-how">Média mensal pela data da compra, sem parcelas nem transferências. O primeiro mês, o da última compra e o atual ficam de fora por estarem incompletos. “Subiu” e “caiu” comparam os 3 últimos meses com os 3 anteriores{data.months.length < 6 && ", a partir de 6 meses completos"}.</p>
    </details>
  </>;
}

function Nothing({ data }: { data: RecurringSpend }) {
  const few = data.months.length < MIN_MONTHS;
  const action = { label: "Importar outros meses", to: `/mes/${currentMonth(new Date())}/importacao` };
  return <EmptyState art="02-dinheiro-sem-importacao" action={few ? action : undefined}
    title={!data.months.length ? "Nenhum mês completo" : few ? `${data.months.length} de ${MIN_MONTHS} meses completos` : `Nada apareceu em ${MIN_MONTHS} meses ou mais`}>
    {few ? "O primeiro mês, o da última compra e o atual não contam." : "Só entram lançamentos revisados, sem parcelas."}
  </EmptyState>;
}

export default function Recorrentes() {
  const query = useRecurringSpend();
  const { data } = query;
  const title = data ? headline(data) : "O que se repete";
  useEffect(() => { document.title = `${title} · TomorrowPath`; }, [title]);
  return <>
    <PageHeader kicker="Dinheiro · O que se repete" title={title} long={Boolean(data)}
      sub={data?.lines.length ? `Média de ${data.months.length} meses, ${shortMonth(data.months[0])} a ${shortMonth(data.months.at(-1)!)}` : undefined} />
    <div className="money">
      <MoneyNav />
      <LoadState queries={[query]} what="o que se repete" staleTitle="Dados desatualizados" />
      {data && data.pending_month && <ActionLink icon="i-revisado" to={`/dinheiro/lancamentos?${ledgerSearch({ month: data.pending_month, state: "revisar", accountId: null, categoryId: null })}`}>
        {`${plural(data.pending_count, "lançamento", "lançamentos")} para revisar`}
      </ActionLink>}
      {data && (data.lines.length ? <Groups data={data} /> : <Nothing data={data} />)}
    </div>
  </>;
}
