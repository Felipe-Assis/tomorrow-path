// Ano › Meses (draft ano.html; narrativa §3.9): a capa do almanaque com a colina do ano, os números
// do ano e o mês a mês. A colina é neutra (decisão 16); a altura é a sobra do mês e a tabela
// "Ver em tabela" diz o mesmo em texto (GC §8).
import { Fragment, type CSSProperties, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { money } from "../Dinheiro/model";
import { formatMinutes } from "../Tempo/Tarefas/format";
import { Icon, type IconName } from "./icons";
import {
  SEASON_NAMES, capital, ddmm, monthName, monthStateText, monthsTotals, moneyRound, plural, roomSource, seasonOf, shelfCounts,
  type YearEvent, type YearMonth, type YearView,
} from "./model";

const W = 1200;
const H = 230;
const TOP = 46;
const BASE = 196;

// Ilustração da estação (assets/brand/ilustracoes/v2), a mesma do draft ano.html.
const ART: Record<ReturnType<typeof seasonOf>, string> = {
  verao: "06-ano-verao", outono: "07-ano-outono", inverno: "08-ano-inverno", primavera: "09-ano-primavera",
};

const EVENT_ICONS:Record<YearEvent["kind"], IconName> = {
  item_lista: "filme", ultima_parcela: "parcela", meta_concluida: "bandeira", habito_pausado: "pausa",
};

export function eventIcon(event: YearEvent): IconName {
  if (event.kind === "item_lista") return event.domain === "serie" ? "serie" : event.domain === "curso" ? "curso" : "filme";
  return EVENT_ICONS[event.kind];
}

function dayOfYear(iso: string): number {
  const date = new Date(`${iso}T12:00:00Z`);
  const start = Date.UTC(date.getUTCFullYear(), 0, 1);
  return Math.floor((date.getTime() - start) / 86_400_000);
}

function yearDays(year: number) {
  return year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0) ? 366 : 365;
}

const at = (x: number, y?: number) => ({ "--x": `${(x / W) * 100}%`, ...(y === undefined ? {} : { "--y": `${(y / H) * 100}%` }) }) as CSSProperties;

/** Colina: um ponto por mês no meio da coluna, curva suave entre eles. O SVG estica na largura, então
 *  sol, postes e valores ficam em HTML por cima, posicionados pela mesma escala (revisão de tela M2). */
function Hill({ view }: { view: YearView }) {
  const col = W / 12;
  const values = view.months.map((month) => month.sobra_cents);
  const known = values.filter((value): value is number => value !== null);
  const max = Math.max(1, ...known.map((value) => Math.max(0, value)));
  const y = (value: number | null) => BASE - (Math.max(0, value ?? 0) / max) * (BASE - TOP);
  const last = view.months.reduce((index, month, i) => (month.state !== "futuro" ? i : index), -1);
  const points = view.months.slice(0, last + 1).map((month, i) => [col * i + col / 2, y(month.sobra_cents)] as const);
  let line = "";
  points.forEach(([x, py], i) => {
    if (i === 0) line = `M0 ${py} L${x} ${py}`;
    else {
      const [px, ppy] = points[i - 1];
      const mid = (px + x) / 2;
      line += ` C${mid} ${ppy} ${mid} ${py} ${x} ${py}`;
    }
  });
  const todayX = view.through && view.days_left > 0 ? (dayOfYear(view.through) + 0.5) / yearDays(view.year) * W : null;
  const end = points.at(-1);
  if (end) line += ` L${todayX ?? W} ${end[1]}`;
  const area = end ? `${line} L${todayX ?? W} ${BASE} L0 ${BASE} Z` : "";
  const highest = known.length ? view.months.findIndex((month) => month.sobra_cents === Math.max(...known)) : -1;
  const lowest = known.length ? view.months.findIndex((month) => month.sobra_cents === Math.min(...known)) : -1;
  const label = (index: number) => {
    const [x, py] = points[index] ?? [0, BASE];
    return <span key={`l${index}`} className="ano-hill__value tabular-nums" style={at(x, py)}>{moneyRound(view.months[index].sobra_cents!)}</span>;
  };
  const events = view.events.filter((event) => event.kind !== "item_lista");
  return (
    <div className="ano-hill" aria-hidden="true">
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" focusable="false">
        {view.months.map((month, i) => (
          <rect key={month.month} className={`ano-hill__sky ano-hill__sky--${seasonOf(month.month)}`} x={col * i} y={0} width={col + 0.5} height={BASE} />
        ))}
        {area && <path className="ano-hill__ground" d={area} />}
        {line && <path className="ano-hill__line" d={line} />}
        {end && todayX !== null && <path className="ano-hill__ahead" d={`M${todayX} ${end[1]} L${W} ${end[1]}`} />}
      </svg>
      {events.map((event, i) => {
        const x = ((event.on ? dayOfYear(event.on) : dayOfYear(`${event.month}-01`)) + 0.5) / yearDays(view.year) * W;
        const py = points[Number(event.month.slice(5, 7)) - 1]?.[1] ?? BASE;
        // Postes vizinhos alternam a altura para os nomes não se cobrirem; perto do fim, o nome vai à esquerda.
        const style = { ...at(x, py), "--pole": i % 2 ? "58px" : "34px" } as CSSProperties;
        return (
          <span key={`${event.kind}-${event.title}-${event.month}`} className={`ano-hill__pole${x > W * 0.8 ? " ano-hill__pole--end" : ""}`} style={style}>
            <span className="ano-hill__flag"><Icon name={eventIcon(event)} /><span className="ano-hill__flag-name">{event.title}</span></span>
          </span>
        );
      })}
      {todayX !== null && (
        <span className={`ano-hill__today${todayX > W * 0.7 ? " ano-hill__today--end" : ""}`} style={at(todayX)}>
          <span className="ano-hill__sun" />
          <span className="ano-hill__now">hoje, {ddmm(view.through!)}</span>
        </span>
      )}
      {highest >= 0 && label(highest)}
      {lowest >= 0 && lowest !== highest && label(lowest)}
    </div>
  );
}

export function Cover({ view }: { view: YearView }) {
  const events = view.events.filter((event) => event.kind !== "item_lista");
  const season = seasonOf(view.through?.slice(0, 7) ?? `${view.year}-01`);
  const art = `/ilustracoes/${ART[season]}`;
  return (
    <section className="ano-cover" aria-labelledby="ano-capa" data-enter="2">
      <h2 id="ano-capa" className="visually-hidden">A capa do almanaque de {view.year}</h2>
      <div className="ano-cover__title">
        <p className="ano-cover__year" aria-hidden="true">{view.year}</p>
        <p className="ano-cover__tag" lang="en">Trace your path.</p>
        <img className="ano-cover__art" alt="" width={768} height={320} src={`${art}-768x320.png`}
          srcSet={`${art}-390x260.png 390w, ${art}-768x320.png 768w`} sizes="(max-width: 719px) 160px, 384px" />
      </div>
      <figure className="ano-cover__figure">
        <Hill view={view} />
        <ol className="ano-cover__months" aria-hidden="true">
          {view.months.map((month) => <li key={month.month} className={month.state === "futuro" ? "is-future" : undefined}>{monthName(month.month).slice(0, 3)}</li>)}
        </ol>
        <ol className="ano-cover__seasons" aria-hidden="true">
          {(["verao", "outono", "inverno", "primavera"] as const).map((season) => <li key={season} className={`is-${season}`}>{SEASON_NAMES[season]}</li>)}
        </ol>
        <figcaption className="visually-hidden">
          Colinas, uma por mês, com a altura pela sobra do mês.
          {view.through && view.days_left > 0 ? ` A linha vai até hoje, ${ddmm(view.through)}, e segue tracejada pelos meses que faltam.` : ""}
          {" "}Valores no mês a mês, abaixo.
        </figcaption>
      </figure>
      {events.length > 0 && (
        <ul className="ano-cover__events" aria-label="Acontecimentos do ano">
          {events.map((event) => (
            <li key={`${event.kind}-${event.title}-${event.month}`}><Icon name={eventIcon(event)} />{event.title}<span className="ano-muted"> · {event.on ? ddmm(event.on) : monthName(event.month)}</span></li>
          ))}
        </ul>
      )}
      <ul className="ano-cover__legend" aria-hidden="true">
        <li><i className="ano-key ano-key--hill" />altura da colina: sobra do mês</li>
        <li><i className="ano-key ano-key--sun" />hoje{view.through ? `, ${ddmm(view.through)}` : ""}</li>
        <li><i className="ano-key ano-key--ahead" />os meses que faltam</li>
      </ul>
    </section>
  );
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
  const totals = monthsTotals(view);
  const counts = shelfCounts(view);
  const current = view.months.find((month) => month.state === "importado" || month.state === "revisado");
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
      label: "Sobra do ano", value: totals.counted ? <Figure cents={totals.sobra} /> : null,
      note: `de ${moneyRound(totals.entradas)} que entraram`,
    },
    {
      label: "Jogos zerados", value: counts.games,
      note: [`pelo Gaming Room${counts.playMinutes !== null ? `, ${formatMinutes(counts.playMinutes)} de jogo` : ""}`, roomSource(view, "gaming")].filter(Boolean).join(" · "),
    },
    {
      label: "Meses fechados", value: totals.closed,
      note: `de ${view.months.filter((month) => month.state !== "futuro").length}${current ? `, ${monthName(current.month)} ${current.pending_count ? `com ${current.pending_count} para revisar` : current.state === "revisado" ? "revisado" : "aberto"}` : ""}`,
    },
    {
      label: "Revisões da semana", value: view.reviews.done,
      note: `de ${view.reviews.weeks}${view.reviews.short ? `, ${view.reviews.short} na versão curta` : ""}`,
    },
  ];
}

export function Facts({ view, narrow }: { view: YearView; narrow: boolean }) {
  const list = facts(view).filter((fact) => fact.value !== null);
  const rest = list.length - 3;
  const item = (fact: Fact) => (
    <li key={fact.label} className="ano-fact">
      <span className="ano-fact__label">{fact.label}</span>
      <span className="ano-fact__value tabular-nums">{fact.value}</span>
      <span className="ano-fact__note">{fact.note}</span>
    </li>
  );
  return (
    <section className="ano-facts" aria-labelledby="ano-numeros">
      <div className="ano-section-head">
        <h2 id="ano-numeros">O ano em números</h2>
        {list.length >= 2 && <span className="ano-section-head__note">cada número diz de onde vem</span>}
      </div>
      {list.length < 2 ? (
        <p className="ano-facts__empty">O ano em números aparece quando houver lançamentos e leituras.</p>
      ) : (
        <ul className="ano-facts__list">{(narrow ? list.slice(0, 3) : list).map(item)}</ul>
      )}
      {narrow && rest > 0 && (
        <details className="table-view fold ano-facts__more">
          <summary>{rest === 1 ? "Mais 1 número do ano" : `Mais ${rest} números do ano`}</summary>
          <ul className="ano-facts__list">{list.slice(3).map(item)}</ul>
        </details>
      )}
    </section>
  );
}

function stateIcon(month: YearMonth): IconName | null {
  if (month.state === "fechado") return "fechado";
  if (month.state === "importado" || month.state === "revisado") return "importado";
  return null;
}

export function MonthGrid({ view }: { view: YearView }) {
  const totals = monthsTotals(view);
  return (
    <section className="ano-months" aria-labelledby="ano-mes-a-mes">
      <div className="ano-section-head">
        <h2 id="ano-mes-a-mes">Mês a mês</h2>
        <span className="ano-section-head__note">o céu segue a estação</span>
      </div>
      <ol className="ano-months__list">
        {view.months.map((month) => {
          const icon = stateIcon(month);
          const name = capital(monthName(month.month));
          const open = month.state === "importado" || month.state === "revisado";
          return (
            <li key={month.month} className={`ano-month ano-month--${seasonOf(month.month)}${month.state === "futuro" ? " is-future" : ""}`}>
              <span className="ano-month__sky" aria-hidden="true" />
              {month.state === "futuro"
                ? <span className="ano-month__name">{name}</span>
                : <Link className="ano-month__name" to={`/mes/${month.month}`}>{name}</Link>}
              <span className="ano-month__state">{icon && <Icon name={icon} />}{monthStateText(month)}</span>
              {month.sobra_cents !== null && (
                <span className="ano-month__sobra">{open ? "até agora" : "sobra"} <b className="tabular-nums">{moneyRound(month.sobra_cents)}</b></span>
              )}
            </li>
          );
        })}
      </ol>
      <details className="table-view">
        <summary>Ver em tabela</summary>
        <div className="table-scroll" tabIndex={0} role="region" aria-label="Mês a mês em tabela">
          <table>
            <caption className="visually-hidden">Mês a mês de {view.year}</caption>
            <thead><tr><th scope="col">Mês</th><th scope="col">Estado</th><th scope="col" className="num">Entradas</th><th scope="col" className="num">Saídas</th><th scope="col" className="num">Sobra do mês</th></tr></thead>
            <tbody>
              {view.months.map((month) => (
                <tr key={month.month}>
                  <th scope="row">{capital(monthName(month.month))}</th>
                  <td>{monthStateText(month)}</td>
                  {month.sobra_cents === null
                    ? <td colSpan={3} className="num">sem lançamentos</td>
                    : <><td className="num">{money(month.entradas_cents!)}</td><td className="num">{money(month.saidas_cents!)}</td><td className="num">{money(month.sobra_cents)}</td></>}
                </tr>
              ))}
              <tr>
                <th scope="row">Até agora</th>
                <td>{plural(totals.closed, "fechado", "fechados")} de {totals.counted}</td>
                <td className="num">{money(totals.entradas)}</td><td className="num">{money(totals.saidas)}</td><td className="num">{money(totals.sobra)}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </details>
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
