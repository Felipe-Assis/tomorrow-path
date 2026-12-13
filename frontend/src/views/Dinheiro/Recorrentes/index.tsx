// Dinheiro › O que se repete: quanto custa por mês o que volta todo mês. Só leitura.
import { useEffect } from "react";
import { Link } from "react-router-dom";
import { currentMonth } from "../../../app/month";
import { Icon, type IconName } from "../../../app/Icons";
import { categoryIcon } from "../../../app/categoryIcons";
import ActionLink from "../../../components/ActionLink";
import EmptyState from "../../../components/EmptyState";
import PageHeader from "../../../components/PageHeader";
import { categorySlug } from "../../Mes/model";
import { billName } from "../../Mes/Calendario/recurring";
import { useRecurringSpend } from "../api";
import { ledgerSearch, money, plural } from "../model";
import { LoadState, MoneyNav, Pill } from "../shared";
import { changeText, headline, lastMonth, ledgerLink, lineName, MAX_SHOWN, MIN_MONTHS, monthlySum, shortMonth, type RecurringSpend, type SpendLine } from "./model";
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

/** Leva aos lançamentos do mês. No cartão a compra pode estar na fatura de outro mês, ou em duas. */
function Month({ line, month, index }: { line: SpendLine; month: string; index: number }) {
  const value = <><span className="repeat__month-name">{shortMonth(month)}</span><span className="tabular-nums">{money(line.month_cents[index])}</span></>;
  const ledgers = line.month_ledgers[index];
  if (line.month_cents[index] <= 0) return <li><span className="repeat__month">{value}</span></li>;
  if (ledgers.length === 1) return <li>
    <Link className="repeat__month" to={ledgerLink(line, ledgers[0])}>
      <span className="visually-hidden">Lançamentos de </span>{value}<Icon name="i-chevron" />
      {ledgers[0] !== month && <span className="repeat__ledger">lançado em {shortMonth(ledgers[0])}</span>}
    </Link>
  </li>;
  return <li>
    <span className="repeat__month">{value}</span>
    <span className="repeat__ledgers"><span><span className="repeat__ledgers-word">lançado </span>em</span>{ledgers.map((ledger) => <Link key={ledger} to={ledgerLink(line, ledger)}><span className="visually-hidden">Lançamentos de </span>{shortMonth(ledger)}</Link>)}</span>
  </li>;
}

function Line({ line, months }: { line: SpendLine; months: string[] }) {
  const change = changeText(line);
  const category = line.category_name ?? "Sem categoria";
  const slug = categorySlug(category);
  return <li>
    <details className="repeat" data-cat={slug}>
      <summary>
        <span className="repeat__icon"><Icon name={categoryIcon(line.category_name)} /></span>
        <span className="repeat__main">
          <span className="money-list__name">{lineName(line)}</span>
          <span className="money-note tabular-nums">{[line.name !== null && category, line.group !== "fixo" && `total ${money(line.total_cents)}`].filter(Boolean).join(" · ")}</span>
        </span>
        <Trace values={line.month_cents} />
        <span className="repeat__value">
          <span className="money-list__value">{money(line.monthly_cents)}<span className="visually-hidden"> por mês</span></span>
          {line.stopped && <><Pill tone="neutral" icon="i-info">Parou em {shortMonth(lastMonth(line, months))}</Pill><span className="money-note">fora da soma</span></>}
          {change && <span className={`repeat__change repeat__change--${line.change_cents! > 0 ? "up" : "down"}`}><Icon name="i-chevron" />{change}</span>}
        </span>
        <span className="repeat__open"><Icon name="i-chevron" /></span>
      </summary>
      <div className="repeat__detail">
        {line.group === "fixo" && <p className="money-note tabular-nums">{`Média ${money(line.average_cents)} por mês · total ${money(line.total_cents)}`}</p>}
        <ol className="repeat__months" aria-label={`${lineName(line)} por mês`}>
          {months.map((month, index) => <Month key={month} line={line} month={month} index={index} />)}
        </ol>
        {line.stores.length > 0 && <div>
          <h3 className="repeat__stores-title">Maiores lojas, no total</h3>
          <ol className="repeat__stores">
            {line.stores.map((store) => <li key={store.name}><span>{billName(store.name)}</span><span className="tabular-nums">{money(store.total_cents)}</span></li>)}
          </ol>
        </div>}
      </div>
    </details>
  </li>;
}

function Lines({ lines, months }: { lines: SpendLine[]; months: string[] }) {
  return <ul className="money-list repeat-list">{lines.map((line) => <Line key={`${line.category_id}-${line.name}`} line={line} months={months} />)}</ul>;
}

function Groups({ data }: { data: RecurringSpend }) {
  return <>
    {groups.map(({ key, title, note, icon }) => {
      const lines = data.lines.filter((line) => line.group === key);
      if (!lines.length) return null;
      const rest = lines.slice(MAX_SHOWN);
      const restSum = monthlySum(rest);
      const compared = key !== "fixo" && lines.some((line) => changeText(line));
      return <section key={key} aria-labelledby={`repeat-${key}`}>
        <div className="repeat-head">
          <h2 id={`repeat-${key}`}><Icon name={icon} />{title}</h2>
          <span className="money-note repeat-head__note">{note}{compared && " · subiu ou caiu: 3 meses contra os 3 anteriores"}</span>
          <span className="repeat-head__value tabular-nums">{money(monthlySum(lines))} por mês</span>
        </div>
        <Lines lines={lines.slice(0, MAX_SHOWN)} months={data.months} />
        {/* O resumo fica no lugar ao abrir: o foco não se perde e o Tab segue para as linhas novas. */}
        {rest.length > 0 && <details className="money-fold repeat-more">
          <summary><Icon name="i-chevron" /><span className="repeat-more__label">Ver mais {rest.length}</span><span className="repeat-more__value tabular-nums">{restSum ? `${money(restSum)} já na soma` : "fora da soma"}</span></summary>
          <Lines lines={rest} months={data.months} />
        </details>}
      </section>;
    })}
    <details className="money-fold">
      <summary><Icon name="i-chevron" />Como calculamos</summary>
      <p className="money-note repeat-how">Valor fixo é a última cobrança, comparada com a anterior de valor diferente. Hábito e espalhado são a média por mês, e comparam os 3 últimos meses com os 3 anteriores. Vale a data da compra, sem parcelas, transferências nem IOF. A conta vai até o mês que todas as contas já têm importado. Ficam de fora os meses incompletos e o gasto concentrado num mês só.</p>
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
      sub={data?.lines.length ? `${data.months.length} meses, de ${shortMonth(data.months[0])} a ${shortMonth(data.months.at(-1)!)}` : undefined} />
    <div className="money">
      <MoneyNav />
      <LoadState queries={[query]} what="o que se repete" staleTitle="Dados desatualizados" />
      {data && (data.pending_month || data.refund_month) && <div className="repeat-review">
        {data.pending_month && <ActionLink icon="i-revisado" to={`/dinheiro/lancamentos?${ledgerSearch({ month: data.pending_month, state: "revisar", accountId: null, categoryId: null })}`}>
          {`${plural(data.pending_count, "lançamento", "lançamentos")} para revisar`}
        </ActionLink>}
        {data.refund_month && <ActionLink icon="i-revisado" to={`/dinheiro/lancamentos?${ledgerSearch({ month: data.refund_month, state: "todos", accountId: null, categoryId: null })}`}>
          {`${plural(data.refund_count, "estorno", "estornos")} sem categoria para revisar`}
        </ActionLink>}
      </div>}
      {data && (data.lines.length ? <Groups data={data} /> : <Nothing data={data} />)}
    </div>
  </>;
}
