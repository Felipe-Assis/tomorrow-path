// Ano › Meses, abaixo da folha de categorias: quanto sobrou em cada mês e os números que ela não diz.
import { Fragment, type CSSProperties, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { formatMinutes } from "../Tempo/Tarefas/format";
import { Icon, type IconName } from "./icons";
import { monthStateText, moneyRound, roomSource, seasonOf, shelfCounts, type YearEvent, type YearMonth, type YearView } from "./model";
import { balance, hasSpending, missingText, monthTitle, terrainMax, yearBalance } from "./ritmos";

const EVENT_ICONS: Record<YearEvent["kind"], IconName> = {
  item_lista: "filme", ultima_parcela: "parcela", meta_concluida: "bandeira", habito_pausado: "pausa",
};

export function eventIcon(event: YearEvent): IconName {
  if (event.kind === "item_lista") return event.domain === "serie" ? "serie" : event.domain === "curso" ? "curso" : "filme";
  return EVENT_ICONS[event.kind];
}

/** `value: null` é fato sem dado: a fileira não mostra o tile (0 é dado e aparece). */
interface Fact { label: string; value: ReactNode | null; note: string }

/** "R$" menor que o número, como no draft: o valor de 6 dígitos cabe na coluna (revisão de tela M6). */
function Figure({ cents }: { cents: number }) {
  const text = moneyRound(cents);
  const negative = text.startsWith("−");
  return <>{negative && "−"}<small className="ano-fact__unit">R$</small> {text.slice(negative ? 4 : 3)}</>;
}

function facts(view: YearView): Fact[] {
  const counts = shelfCounts(view);
  return [
    {
      label: "Livros lidos", value: counts.books,
      note: [`pelo Reading Room${counts.pages !== null ? `, ${counts.pages.toLocaleString("pt-BR")} páginas, estimadas` : ""}`, roomSource(view, "reading")].filter(Boolean).join(" · "),
    },
    {
      label: `Guardado em ${view.year}`, value: view.saved_cents === null ? null : <Figure cents={view.saved_cents} />,
      note: "nos investimentos, sem o rendimento",
    },
    {
      label: "Jogos zerados", value: counts.games,
      note: [`pelo Gaming Room${counts.playMinutes !== null ? `, ${formatMinutes(counts.playMinutes)} de jogo` : ""}`, roomSource(view, "gaming")].filter(Boolean).join(" · "),
    },
    {
      label: "Revisões da semana", value: view.reviews.done,
      note: `de ${view.reviews.weeks}${view.reviews.short ? `, ${view.reviews.short} na versão curta` : ""}`,
    },
  ];
}

/** A sobra e o estado de cada mês já estão nos blocos; aqui fica só o que eles não dizem. */
export function Facts({ view }: { view: YearView }) {
  const list = facts(view).filter((fact) => fact.value !== null);
  if (list.length < 2) return null;
  return (
    <section className="ano-facts" aria-labelledby="ano-numeros">
      <div className="ano-section-head"><h2 id="ano-numeros">O ano em números</h2></div>
      <ul className="ano-facts__list">
        {list.map((fact) => (
          <li key={fact.label} className="ano-fact">
            <span className="ano-fact__label">{fact.label}</span>
            <span className="ano-fact__value tabular-nums">{fact.value}</span>
            <span className="ano-fact__note">{fact.note}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function stateIcon(month: YearMonth): IconName | null {
  if (month.state === "fechado") return "fechado";
  if (month.state === "importado" || month.state === "revisado") return "importado";
  return null;
}

function Amounts({ month, today }: { month: YearMonth; today: string }) {
  if (month.entradas_cents === null) return null;
  const result = balance(month);
  const missing = missingText(month, today);
  return (
    <>
      {result && <span className="ano-month__balance">{result.label} <b className="tabular-nums">{moneyRound(result.cents)}</b></span>}
      {missing && <span className="ano-month__missing">{missing}</span>}
      <span className="ano-month__flow tabular-nums">
        <span>entrou {moneyRound(month.entradas_cents)}</span>
        {hasSpending(month) && <span>saiu {moneyRound(month.saidas_cents!)}</span>}
      </span>
    </>
  );
}

/** A faixa repete o terreno na mesma escala: cheio é o que saiu, tracejado é o que entrou. */
function Strip({ month, max }: { month: YearMonth; max: number }) {
  const share = (cents: number) => ({ "--h": `${(Math.max(0, cents) / max) * 100}%` }) as CSSProperties;
  return (
    <span className={`ano-month__strip ano-sky--${seasonOf(month.month)}`} aria-hidden="true">
      {hasSpending(month) && <i className="ano-month__out" style={share(month.saidas_cents!)} />}
      {!!month.entradas_cents && <i className="ano-month__in" style={share(month.entradas_cents)} />}
    </span>
  );
}

export function MonthGrid({ view }: { view: YearView }) {
  const max = terrainMax(view);
  const total = yearBalance(view);
  return (
    <section className="ano-months" aria-labelledby="ano-mes-a-mes">
      <div className="ano-section-head">
        <h2 id="ano-mes-a-mes">Mês a mês</h2>
        {total && <p className="ano-months__total tabular-nums">{total}</p>}
      </div>
      <ol className="ano-months__list">
        {view.months.map((month) => {
          const icon = stateIcon(month);
          const content = (
            <>
              <Strip month={month} max={max} />
              <span className="ano-month__name">{monthTitle(month.month)}</span>
              <span className="ano-month__state">{icon && <Icon name={icon} />}{monthStateText(month)}</span>
              <Amounts month={month} today={view.today} />
            </>
          );
          return (
            <li key={month.month}>
              {month.state === "futuro"
                ? <div className="ano-month is-future">{content}</div>
                : <Link className="ano-month" to={`/mes/${month.month}`}>{content}</Link>}
            </li>
          );
        })}
      </ol>
    </section>
  );
}

export function Joined({ items }: { items: [string, string | null][] }) {
  const bold = (text: string) => /^(\d|R\$|−R\$)/.test(text);
  return (
    <>
      {items.map(([a, b], index) => (
        <Fragment key={a}>
          {index > 0 && " · "}
          <span className="nowrap">
            {b === null ? a : bold(a) ? <><b>{a}</b> {b}</> : <>{a} <b>{b}</b></>}
          </span>
        </Fragment>
      ))}
    </>
  );
}
