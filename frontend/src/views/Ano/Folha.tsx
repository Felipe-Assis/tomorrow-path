// Ano › Meses: a folha de categorias. O terreno compara o que saiu com o que entrou, e cada linha
// mostra em que meses a categoria apareceu. Abrir uma linha diz os valores e os lugares.
import { useId, type CSSProperties } from "react";
import { Link } from "react-router-dom";
import { Icon } from "../../app/Icons";
import { categoryIcon } from "../../app/categoryIcons";
import { ButtonLink } from "../../components/Button";
import { money } from "../Dinheiro/model";
import { ddmm, joinAnd, monthName, moneyRound, monthsTotals, plural, seasonOf, type YearMonth, type YearView } from "./model";
import {
  averageText, hasSpending, installmentsText, ledgerLink, leftOut, markHeight, monthTitle, rhythm, settledIn, TERRAIN, terrain, terrainText,
  type Mark, type RhythmRow,
} from "./ritmos";

const { width: W, height: H } = TERRAIN;
const COLUMN = W / 12;
const at = (x: number, y?: number) => ({ "--x": `${(x / W) * 100}%`, ...(y === undefined ? {} : { "--y": `${(y / H) * 100}%` }) }) as CSSProperties;
const short = (month: string) => monthName(month).slice(0, 3);

function MonthNames({ view }: { view: YearView }) {
  return (
    <ol className="ano-axis" aria-hidden="true">
      {view.months.map((month) => <li key={month.month} className={month.state === "futuro" ? "is-future" : undefined}>{short(month.month)}</li>)}
    </ol>
  );
}

/** O SVG estica na largura; bandeiras, sol e valor ficam em HTML por cima, pela mesma escala. */
function Terrain({ view }: { view: YearView }) {
  const clip = useId();
  const shape = terrain(view);
  const settled = view.months.map((month) => settledIn(view, month.month));
  const edge = shape.peak < 2 ? " is-start" : shape.peak > 9 ? " is-end" : "";
  return (
    <figure className="ano-terrain">
      <div className="ano-terrain__stage" role="img" aria-label={terrainText(view, shape.over)}>
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true" focusable="false">
          <defs><clipPath id={clip}><path d={shape.above} /></clipPath></defs>
          {view.months.map((month, i) => <rect key={month.month} className={`ano-sky--${seasonOf(month.month)}`} x={COLUMN * i} y={0} width={COLUMN + 0.5} height={H} />)}
          <path className="ano-terrain__ground" d={shape.ground} />
          {shape.over.length > 0 && <path className="ano-terrain__over" d={shape.ground} clipPath={`url(#${clip})`} />}
          <path className="ano-terrain__line" d={shape.line} />
          <path className="ano-terrain__income" d={shape.income} />
        </svg>
        {shape.today !== null && <span className="ano-terrain__today" style={at(shape.today)}><i /></span>}
        {settled.map((count, i) => count > 0 && (
          <span key={view.months[i].month} className="ano-flag" style={at(COLUMN * (i + 0.5), shape.y[i] ?? H)}><b className="tabular-nums">{count}</b></span>
        ))}
        {shape.peak >= 0 && (
          <span className={`ano-terrain__peak tabular-nums${edge}`} style={at(COLUMN * (shape.peak + 0.5), shape.y[shape.peak]!)}>{moneyRound(view.months[shape.peak].saidas_cents!)}</span>
        )}
      </div>
      <MonthNames view={view} />
      <figcaption>
        <ul className="ano-terrain__legend" aria-hidden="true">
          <li><i className="ano-key ano-key--out" />saiu no mês</li>
          {shape.income && <li><i className="ano-key ano-key--in" />entrou no mês</li>}
          {shape.over.length > 0 && <li><i className="ano-key ano-key--over" />saiu mais do que entrou</li>}
          {settled.some(Boolean) && <li><i className="ano-key ano-key--flag" />quantas compras foram quitadas no mês</li>}
          {shape.today !== null && <li><i className="ano-key ano-key--sun" />hoje, {ddmm(view.through!)}</li>}
        </ul>
      </figcaption>
    </figure>
  );
}

function Marks({ marks, max }: { marks: Mark[]; max: number }) {
  return (
    <span className="ano-marks" aria-hidden="true">
      {marks.map((mark) => <i key={mark.month} className={`ano-mark ano-mark--${mark.kind}`} style={mark.cents > 0 ? { height: markHeight(mark.cents, max) } : undefined} />)}
    </span>
  );
}

function SealText({ row }: { row: RhythmRow }) {
  if (!row.seal) return null;
  return (
    <span className={`ano-row__seal ano-row__seal--${row.seal.kind}`}>
      {row.seal.kind === "todo_mes" && <Icon name="i-habito" />}
      {row.seal.kind === "parcelado" && <Icon name="i-parcela" />}
      {row.seal.text}
    </span>
  );
}

function Total({ cents, note }: { cents: number; note: string }) {
  return (
    <span className="ano-row__total tabular-nums">
      <b>{moneyRound(cents)}</b>
      <span>{note}</span>
      <Icon name="i-chevron" />
    </span>
  );
}

function MonthValue({ mark, row }: { mark: Mark; row: RhythmRow }) {
  if (mark.cents === 0) return <span><small>{short(mark.month)}</small>{mark.kind === "sem_dado" ? "sem dado" : "0"}</span>;
  return (
    <Link to={ledgerLink(mark.month, row.id)}>
      <small>{short(mark.month)} </small><span>{moneyRound(mark.cents).replace("R$ ", "")}<span className="visually-hidden">, {row.id === null ? "ver todos os lançamentos do mês" : "ver os lançamentos"}</span></span>
    </Link>
  );
}

function Row({ row, max }: { row: RhythmRow; max: number }) {
  const latest = row.active.at(-1);
  return (
    <details className={`ano-row${row.id === null ? " ano-row--unknown" : ""}`}>
      <summary>
        <span className="ano-row__name">
          <span className="ano-row__icon"><Icon name={categoryIcon(row.id === null ? null : row.name)} /></span>
          <span><strong>{row.name}</strong><SealText row={row} /></span>
        </span>
        <Marks marks={row.marks} max={max} />
        <Total cents={row.total} note={averageText(row)} />
      </summary>
      <div className="ano-row__open">
        <ol className="ano-values tabular-nums" aria-label={`${row.name}, reais por mês`}>
          {row.marks.filter((mark) => mark.kind !== "futuro").map((mark) => <li key={mark.month}><MonthValue mark={mark} row={row} /></li>)}
        </ol>
        <div className="ano-row__foot">
          {row.places.length > 0 && (
            <ul className="ano-places" aria-label="Onde mais se gastou">
              {row.places.map((place) => (
                <li key={place.name}>
                  <b>{place.name}</b>
                  <span>{plural(place.count, "compra", "compras")}</span>
                  <strong className="tabular-nums">{moneyRound(place.saidas_cents)}</strong>
                </li>
              ))}
            </ul>
          )}
          {latest && <ButtonLink variant="ghost" to={ledgerLink(latest, row.id)}>{row.id === null ? "Ver todos os lançamentos de" : "Ver os lançamentos de"} {monthName(latest)}<Icon name="i-chevron" /></ButtonLink>}
        </div>
      </div>
    </details>
  );
}

function Others({ rows }: { rows: RhythmRow[] }) {
  return (
    <details className="ano-row ano-row--others">
      <summary>
        <span className="ano-row__name">
          <span className="ano-row__icon" aria-hidden="true">…</span>
          <span><strong>{rows.length === 1 ? "Outra categoria" : `Outras ${rows.length}`}</strong><span className="ano-row__seal">{rows.map((row) => row.name).join(", ")}</span></span>
        </span>
        <span className="ano-row__icons" aria-hidden="true">{rows.slice(0, 10).map((row) => <Icon key={row.id} name={categoryIcon(row.name)} />)}</span>
        <Total cents={rows.reduce((sum, row) => sum + row.total, 0)} note="no ano" />
      </summary>
      <ul className="ano-others">
        {rows.map((row) => (
          <li key={row.id}>
            <Icon name={categoryIcon(row.name)} />
            <span><b>{row.name}</b><SealText row={row} /><small>{averageText(row)}</small></span>
            <strong className="tabular-nums">{moneyRound(row.total)}</strong>
          </li>
        ))}
      </ul>
    </details>
  );
}

export function Sheet({ view }: { view: YearView }) {
  const { rows, others, total } = rhythm(view);
  const max = Math.max(1, ...rows.flatMap((row) => row.marks.map((mark) => mark.cents)));
  return (
    <section className="ano-panel ano-sheet" aria-labelledby="ano-folha" data-enter="2">
      <h2 id="ano-folha" className="visually-hidden">Com o que foi {view.year}</h2>
      <Terrain view={view} />
      {rows.length > 0 && (
        <div className="ano-rows">
          <div className="ano-rows__head"><MonthNames view={view} /></div>
          {rows.map((row) => <Row key={row.id ?? "sem"} row={row} max={max} />)}
          {others.length > 0 && <Others rows={others} />}
        </div>
      )}
      <div className="ano-sheet__foot">
        {view.installments && (
          <p><Icon name="i-parcela" /><span>{installmentsText(view.installments).map((part, i) => (i % 2 ? <b key={i} className="nowrap">{part}</b> : part))}</span></p>
        )}
        <p className="ano-sheet__total">Saídas {view.through && view.days_left > 0 ? `até ${ddmm(view.through)}` : `de ${view.year}`} <b className="tabular-nums">{moneyRound(total)}</b></p>
      </div>
    </section>
  );
}

export function SheetTable({ view }: { view: YearView }) {
  const { rows, others, total } = rhythm(view);
  const months = view.months.filter((month) => month.state !== "futuro");
  const totals = monthsTotals(view);
  const out = leftOut(view).map(monthName);
  const text = (cents: number | null) => (cents === null ? "sem dado" : money(cents));
  const line = (name: string, value: (month: YearMonth) => number | null, sum: number | null) => (
    <tr>
      <th scope="row">{name}</th>
      {months.map((month) => <td key={month.month} className="num">{text(value(month))}</td>)}
      <td className="num">{text(sum)}</td>
    </tr>
  );
  return (
    <details className="table-view">
      <summary>Ver em tabela</summary>
      {out.length > 0 && totals.balanced > 0 && <p className="ano-muted">A sobra do ano não conta {joinAnd(out)}, sem os gastos completos. Por isso ela não é entradas menos saídas.</p>}
      <div className="table-scroll" tabIndex={0} role="region" aria-label={`Categorias e meses de ${view.year} em tabela`}>
        <table className="ano-table">
          <caption className="visually-hidden">Categorias e meses de {view.year}</caption>
          <thead><tr><th scope="col">Categoria</th>{months.map((month) => <th key={month.month} scope="col" className="num">{monthTitle(month.month)}</th>)}<th scope="col" className="num">Ano</th></tr></thead>
          <tbody>
            {[...rows, ...others].map((row) => (
              <tr key={row.id ?? "sem"}>
                <th scope="row">{row.name}</th>
                {row.marks.filter((mark) => mark.kind !== "futuro").map((mark) => <td key={mark.month} className="num">{mark.kind === "sem_dado" ? "sem dado" : money(mark.cents)}</td>)}
                <td className="num">{money(row.total)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            {line("Saídas", (month) => (hasSpending(month) ? month.saidas_cents : null), total)}
            {line("Entradas", (month) => month.entradas_cents, totals.entradas)}
            {line("Sobra", (month) => month.sobra_cents, totals.balanced ? totals.sobra : null)}
            <tr>
              <th scope="row">Compras quitadas</th>
              {months.map((month) => <td key={month.month} className="num">{settledIn(view, month.month)}</td>)}
              <td className="num">{view.events.filter((event) => event.kind === "ultima_parcela").length}</td>
            </tr>
          </tfoot>
        </table>
      </div>
    </details>
  );
}

export function HowWeCount({ view }: { view: YearView }) {
  const { months, everyMonth, others } = rhythm(view);
  return (
    <details className="table-view ano-how">
      <summary>Como calculamos</summary>
      <p>
        Entram só as saídas revisadas. O estorno desconta, e a parcela conta no mês da fatura. A média usa só os meses em que houve gasto.
        {months >= 3
          ? ` "Todo mês" é a categoria com gasto em todos os ${months} meses com gastos registrados. Se falta só o mês em andamento, ela continua valendo. Categoria em que a maior parte é parcela fica fora.`
          : " Com menos de 3 meses, ainda não dá para dizer o que se repete."}
      </p>
      {everyMonth.length > 0 && (
        <>
          <ul className="ano-how__list" aria-label="Categorias de todo mês">
            {everyMonth.map((row) => <li key={row.id}>{row.name}{others.includes(row) && <small> em Outras</small>} <strong className="tabular-nums">{money(row.total)}</strong></li>)}
          </ul>
          <p className="ano-how__total">Somam <strong className="tabular-nums">{money(everyMonth.reduce((sum, row) => sum + row.total, 0))}</strong></p>
        </>
      )}
      <p>Nas linhas, a marca fica mais grossa com o valor. Ponto é mês sem gasto; marca dividida, parcela; contorno, dinheiro devolvido; espaço em branco, mês sem dado; tracejado, mês que não chegou. Os valores vão sem centavos; a tabela traz os exatos.</p>
    </details>
  );
}
