// Ano › Dinheiro (draft ano-dinheiro.html; DD "Meses de 2026"; decisão 18): para onde foi o dinheiro,
// mês a mês, pelas mesmas categorias do Fechamento. Meses fechados vêm do snapshot da 1.9a.
import type { CSSProperties } from "react";
import { Link } from "react-router-dom";
import { Icon as AppIcon, type IconName as AppIconName } from "../../app/Icons";
import ActionLink from "../../components/ActionLink";
import { money } from "../Dinheiro/model";
import { useNarrow } from "../Hoje/shared";
import { Icon } from "./icons";
import {
  areaLabels, capital, monthName, monthStateText, moneyRound, moneyStacks, type MoneyStacks, type YearCategory, type YearView,
} from "./model";

// Área do gráfico: 720 de largura útil, eixo à esquerda e os nomes das áreas à direita (rótulo direto).
const W = 720;
const H = 200;
const LEFT = 60;
const RIGHT = 190;
const LABEL_GAP = 21;

const SLUGS: Record<string, string> = {
  Moradia: "moradia", Mercado: "mercado", "Casa e manutenção": "casa-manutencao", Educação: "educacao", Lazer: "lazer",
  Transporte: "transporte", Restaurantes: "restaurantes", Presentes: "presentes", Saúde: "saude", Assinaturas: "assinaturas",
};

function slug(item: YearCategory): string | null {
  return item.name ? SLUGS[item.name] ?? null : null;
}

function colors(item: YearCategory | undefined, index: number): { pastel: string; edge: string } {
  if (!item) return { pastel: "var(--surface-3)", edge: "var(--border-strong)" };
  const key = slug(item) ?? String(index + 1);
  return { pastel: `var(--cat-${key}-pastel)`, edge: `var(--cat-${key})` };
}

function tone(item: YearCategory | undefined, index: number): CSSProperties {
  const { pastel, edge } = colors(item, index);
  return { "--tone": pastel, "--edge": edge } as CSSProperties;
}

/** O eixo sobe de 1 mil ou 4 mil em 4 mil, como no draft. */
function ceiling(stacks: MoneyStacks): { ceil: number; step: number } {
  const peak = Math.max(...stacks.months.map((month) => month.total), 1);
  const step = peak > 400_000 ? 400_000 : 100_000;
  return { ceil: Math.ceil(peak / step) * step, step };
}

/** Desktop: áreas empilhadas, com o nome de cada área no fim. Se faltar largura, rola dentro de si (MASTER §7). */
function Chart({ stacks }: { stacks: MoneyStacks }) {
  const { top, months } = stacks;
  const { ceil, step } = ceiling(stacks);
  const x = (index: number) => months.length === 1 ? W / 2 : (index / (months.length - 1)) * W;
  const y = (cents: number) => H - (cents / ceil) * H;
  const bands = months.map((month) => {
    let sum = 0;
    return month.values.map((value) => {
      sum += value;
      return [sum - value, sum] as const;
    });
  });
  const ticks = Array.from({ length: Math.round(ceil / step) + 1 }, (_, i) => i * step);
  // Nome no meio da faixa do último mês; de baixo para cima, um nome não encosta no outro.
  const last = bands.at(-1)!;
  const labels = areaLabels(stacks).reduce<{ text: string; y: number }[]>((placed, text, layer) => {
    const [low, high] = last[layer];
    const wanted = y((low + high) / 2) + 5;
    const below = placed.at(-1);
    return [...placed, { text, y: below ? Math.min(wanted, below.y - LABEL_GAP) : wanted }];
  }, []);
  return (
    <div className="ano-chart" tabIndex={0} role="region" aria-label="Gráfico das saídas por mês">
      <svg viewBox={`${-LEFT} -10 ${LEFT + W + RIGHT} ${H + 34}`} role="img" aria-label="Saídas por mês, empilhadas por categoria. Os valores estão em Tudo em tabela." focusable="false">
        {ticks.map((tick) => (
          <g key={tick}>
            <line className="ano-chart__grid" x1={0} x2={W} y1={y(tick)} y2={y(tick)} />
            <text className="ano-chart__axis" x={-10} y={y(tick) + 5} textAnchor="end">{tick / 100_000} mil</text>
          </g>
        ))}
        {stacks.months[0].values.map((_, layer) => {
          const upper = bands.map((band, i) => `${x(i)},${y(band[layer][1])}`).join(" ");
          const lower = bands.map((band, i) => `${x(i)},${y(band[layer][0])}`).reverse().join(" ");
          return <polygon key={layer} className="ano-chart__area" style={tone(top[layer], layer)} points={`${upper} ${lower}`} />;
        })}
        {labels.map((label) => <text key={label.text} className="ano-chart__label" x={W + 12} y={label.y}>{label.text}</text>)}
        {months.map((month, i) => (
          <text key={month.month} className="ano-chart__axis" x={x(i)} y={H + 24} textAnchor="middle">{monthName(month.month).slice(0, 3)}</text>
        ))}
      </svg>
    </div>
  );
}

/** Celular: uma barra por mês com o total escrito, como o draft de 390 px (revisão de tela A1). */
function Bars({ stacks }: { stacks: MoneyStacks }) {
  const { ceil } = ceiling(stacks);
  return (
    <ol className="ano-bars" aria-label="Saídas por mês">
      {stacks.months.map((month) => (
        <li key={month.month}>
          <span>{monthName(month.month).slice(0, 3)}</span>
          <span className="class-bar" aria-hidden="true">
            {month.values.map((value, layer) => {
              if (!value) return null;
              const { pastel, edge } = colors(stacks.top[layer], layer);
              const style = { "--share": (value / ceil) * 100, "--cat-pastel": pastel, "--cat": edge } as CSSProperties;
              return <span key={layer} className="class-bar__seg" style={style} />;
            })}
          </span>
          <span className="tabular-nums">{money(month.total)}</span>
        </li>
      ))}
    </ol>
  );
}

export function Money({ view }: { view: YearView }) {
  const narrow = useNarrow();
  const stacks = moneyStacks(view);
  const { top, rest } = stacks;
  const months = view.months.filter((month) => month.saidas_cents !== null);
  const closed = months.filter((month) => month.state === "fechado");
  const open = months.filter((month) => month.state !== "fechado");
  const total = months.reduce((sum, month) => sum + (month.saidas_cents ?? 0), 0);
  let stage = <p className="ano-muted">Nenhuma saída revisada ainda.</p>;
  if (stacks.months.length) stage = narrow ? <Bars stacks={stacks} /> : <Chart stacks={stacks} />;
  return (
    <section className="ano-panel" aria-labelledby="ano-para-onde" data-enter="2">
      <div className="ano-section-head">
        <h2 id="ano-para-onde">Para onde foi o dinheiro</h2>
        <span className="ano-section-head__note">Saídas de {money(total)}</span>
      </div>
      <ul className="ano-chips">
        {top.map((item, index) => {
          const key = slug(item);
          return (
            <li key={item.category_id ?? "sem"} className="ano-chip" style={tone(item, index)}>
              {key ? <AppIcon name={`categoria-${key}` as AppIconName} /> : <Icon name="circulo" />}
              {item.name ?? "Sem categoria"} <b className="tabular-nums">{moneyRound(item.saidas_cents)}</b>
            </li>
          );
        })}
        {rest.count > 0 && (
          <li className="ano-chip ano-chip--rest"><Icon name="circulo" />{rest.count === 1 ? "Outra 1" : `Outras ${rest.count}`} <b className="tabular-nums">{moneyRound(rest.saidas_cents)}</b></li>
        )}
      </ul>
      {stage}
      <ul className="ano-month-links">
        {months.map((month) => (
          <li key={month.month}><Link to={`/mes/${month.month}`}>{capital(monthName(month.month))}<Icon name="chevron" /></Link></li>
        ))}
      </ul>
      <p className="ano-muted">
        {closed.length ? `${closed.length === 1 ? capital(monthName(closed[0].month)) : `${capital(monthName(closed[0].month))} a ${monthName(closed.at(-1)!.month)}`} ${closed.length === 1 ? "fechado" : "fechados"}` : "Nenhum mês fechado"}
        {open.map((month) => ` · ${monthName(month.month)} ${monthStateText(month).toLowerCase()}, ainda incompleto`).join("")}.
      </p>
    </section>
  );
}

export function MoneySupport({ view }: { view: YearView }) {
  const previous = new Map(view.previous_categories.map((item) => [item.category_id, item.saidas_cents]));
  const changes = view.categories
    .filter((item) => previous.has(item.category_id))
    .map((item) => ({ item, before: previous.get(item.category_id)!, diff: item.saidas_cents - previous.get(item.category_id)! }))
    .filter((change) => change.diff !== 0)
    .sort((a, b) => Math.abs(b.diff) - Math.abs(a.diff))
    .slice(0, 3);
  const last = view.year - 1;
  return (
    <>
      <section className="ano-support__item" aria-labelledby="ano-guardado">
        <div className="ano-section-head"><h2 id="ano-guardado">Guardado em {view.year}</h2></div>
        {view.saved_cents === null
          ? <p className="support__line">Faltam dados das entradas e retiradas para calcular o guardado.</p>
          : <p className="ano-support__lead">{moneyRound(view.saved_cents)} {view.saved_cents >= 0 ? "foram para os investimentos." : "saíram dos investimentos."}</p>}
        <ActionLink icon="i-dinheiro" to="/dinheiro/investimentos">Ver os investimentos</ActionLink>
      </section>
      <section className="ano-support__item" aria-labelledby="ano-mudou">
        <div className="ano-section-head"><h2 id="ano-mudou">O que mudou desde {last}</h2></div>
        {changes.length ? (
          <ul className="ano-changes">
            {changes.map(({ item, before, diff }) => (
              <li key={item.category_id ?? "sem"}>
                <span className="ano-changes__name">{item.name ?? "Sem categoria"}</span>
                <span className="ano-changes__diff tabular-nums">{diff > 0 ? "+" : ""}{money(diff)}</span>
                <span className="ano-changes__detail">{view.year} {money(item.saidas_cents)} · {last} {money(before)}</span>
              </li>
            ))}
          </ul>
        ) : <p className="support__line">Sem saídas de {last} para comparar.</p>}
        <p className="ano-muted">{last} contado como {view.previous_months} {view.previous_months === 1 ? "mês" : "meses"}, para comparar com {view.year} até {monthName(`${view.year}-${String(view.previous_months || 1).padStart(2, "0")}`)}.</p>
      </section>
    </>
  );
}

export function MoneyTable({ view }: { view: YearView }) {
  const months = view.months.filter((month) => month.saidas_cents !== null);
  return (
    <details className="table-view">
      <summary>Tudo em tabela</summary>
      {months.map((month) => (
        <details key={month.month} className="table-view fold ano-days-month">
          <summary>{capital(monthName(month.month))}</summary>
          <div className="table-scroll" tabIndex={0} role="region" aria-label={`${capital(monthName(month.month))} em tabela`}>
            <table>
              <caption>{capital(monthName(month.month))} · {monthStateText(month)}</caption>
              <thead><tr><th scope="col">Categoria</th><th scope="col" className="num">Saídas</th></tr></thead>
              <tbody>
                {month.categories.map((item) => (
                  <tr key={item.category_id ?? "sem"}><th scope="row">{item.name ?? "Sem categoria"}</th><td className="num">{money(item.saidas_cents)}</td></tr>
                ))}
                <tr><th scope="row">Total</th><td className="num">{money(month.saidas_cents!)}</td></tr>
              </tbody>
            </table>
          </div>
        </details>
      ))}
    </details>
  );
}
