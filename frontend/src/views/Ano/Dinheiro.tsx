// Ano › Dinheiro (draft ano-dinheiro.html; DD "Meses de 2026"; decisão 18): para onde foi o dinheiro,
// mês a mês, pelas mesmas categorias do Fechamento. Meses fechados vêm do snapshot da 1.9a.
import type { CSSProperties } from "react";
import { Link } from "react-router-dom";
import { Icon as AppIcon, type IconName as AppIconName } from "../../app/Icons";
import { money } from "../Dinheiro/model";
import { Icon } from "./icons";
import { capital, monthName, monthStateText, moneyRound, topCategories, type YearCategory, type YearView } from "./model";

const TOP = 4;
const W = 1000;
const H = 200;

const SLUGS: Record<string, string> = {
  Moradia: "moradia", Mercado: "mercado", "Casa e manutenção": "casa-manutencao", Educação: "educacao", Lazer: "lazer",
  Transporte: "transporte", Restaurantes: "restaurantes", Presentes: "presentes", Saúde: "saude", Assinaturas: "assinaturas",
};

function slug(item: YearCategory): string | null {
  return item.name ? SLUGS[item.name] ?? null : null;
}

function tone(item: YearCategory, index: number): CSSProperties {
  const key = slug(item);
  return { "--tone": key ? `var(--cat-${key}-pastel)` : `var(--cat-${index + 1}-pastel)`, "--edge": key ? `var(--cat-${key})` : `var(--cat-${index + 1})` } as CSSProperties;
}

function Chart({ view }: { view: YearView }) {
  const { top } = topCategories(view.categories, TOP);
  const months = view.months.filter((month) => month.saidas_cents !== null);
  if (!months.length) return <p className="ano-muted">Nenhuma saída revisada ainda.</p>;
  const peak = Math.max(...months.map((month) => month.saidas_cents ?? 0), 1);
  const step = peak > 400_000 ? 400_000 : 100_000;
  const ceil = Math.ceil(peak / step) * step;
  const x = (index: number) => months.length === 1 ? W / 2 : (index / (months.length - 1)) * W;
  const y = (cents: number) => H - (cents / ceil) * H;
  const layers = [...top.map((item) => item.category_id), "outras" as const];
  const stacks = months.map((month) => {
    let sum = 0;
    return layers.map((key) => {
      const value = key === "outras"
        ? month.categories.filter((item) => !top.some((each) => each.category_id === item.category_id)).reduce((total, item) => total + item.saidas_cents, 0)
        : month.categories.find((item) => item.category_id === key)?.saidas_cents ?? 0;
      sum += value;
      return [sum - value, sum] as const;
    });
  });
  const ticks = Array.from({ length: Math.round(ceil / step) + 1 }, (_, i) => i * step);
  return (
    <div className="ano-chart">
      <svg viewBox={`-60 -10 ${W + 70} ${H + 34}`} role="img" aria-label="Saídas por mês, empilhadas por categoria. Os valores estão em Tudo em tabela." focusable="false">
        {ticks.map((tick) => (
          <g key={tick}>
            <line className="ano-chart__grid" x1={0} x2={W} y1={y(tick)} y2={y(tick)} />
            <text className="ano-chart__axis" x={-10} y={y(tick) + 4} textAnchor="end">{tick / 100_000} mil</text>
          </g>
        ))}
        {layers.map((key, layer) => {
          const upper = stacks.map((stack, i) => `${x(i)},${y(stack[layer][1])}`).join(" ");
          const lower = stacks.map((stack, i) => `${x(i)},${y(stack[layer][0])}`).reverse().join(" ");
          const style = key === "outras" ? undefined : tone(top[layer], layer);
          return <polygon key={String(key)} className={`ano-chart__area${key === "outras" ? " ano-chart__area--rest" : ""}`} style={style} points={`${upper} ${lower}`} />;
        })}
        {months.map((month, i) => (
          <text key={month.month} className="ano-chart__axis" x={x(i)} y={H + 22} textAnchor="middle">{monthName(month.month).slice(0, 3)}</text>
        ))}
      </svg>
    </div>
  );
}

export function Money({ view }: { view: YearView }) {
  const { top, rest } = topCategories(view.categories, TOP);
  const months = view.months.filter((month) => month.saidas_cents !== null);
  const closed = months.filter((month) => month.state === "fechado");
  const open = months.filter((month) => month.state !== "fechado");
  const total = months.reduce((sum, month) => sum + (month.saidas_cents ?? 0), 0);
  return (
    <section className="ano-panel" aria-labelledby="ano-para-onde">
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
      <Chart view={view} />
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
          ? <p className="support__line">Nenhuma conta de investimento com posição ainda.</p>
          : <p className="ano-support__lead">{moneyRound(view.saved_cents)} {view.saved_cents >= 0 ? "foram para os investimentos." : "saíram dos investimentos."}</p>}
        <Link className="support__more" to="/dinheiro/investimentos">Ver os investimentos</Link>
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
