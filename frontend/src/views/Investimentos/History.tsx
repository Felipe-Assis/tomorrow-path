import { useRef, useState } from "react";
import type { HistoryPoint } from "./model";
import { day, money, month } from "./model";

export function HistoryFacts({ point }: { point: HistoryPoint }) {
  return <>
    <dl className="investments__facts">
      <div><dt>Vale</dt><dd>{money(point.summary.total.vale_hoje_cents)}</dd></div>
      <div><dt>Guardado ao todo</dt><dd>{money(point.summary.total.guardado_cents)}</dd></div>
      <div><dt>Rendeu</dt><dd>{money(point.summary.total.rendeu_cents)}</dd></div>
    </dl>
    <p className="investments__source">{point.source === "month_close" ? "Mês fechado" : "Posições e movimentos"} até {day(point.as_of, point.as_of)}. Antes do imposto.</p>
    {point.summary.accounts.map(account => <p key={account.account_id} className="investments__source">{account.name} · {account.positions_as_of ? `posição de ${day(account.positions_as_of, point.as_of)}` : "Ainda não há posição registrada."}</p>)}
  </>;
}

export default function History({ points, open }: { points: HistoryPoint[]; open: (point: HistoryPoint) => void }) {
  const [selected, setSelected] = useState(points.length - 1);
  const [showTip, setShowTip] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const hasHistory = points.filter(point => point.summary.total.vale_hoje_cents !== null).length >= 2;
  const values = points.flatMap(point => [point.summary.total.vale_hoje_cents, point.summary.total.guardado_cents]).filter((n): n is number => n !== null);
  const low = values.length ? Math.min(...values) : 0;
  const high = values.length ? Math.max(...values) : 1;
  const padding = Math.max((high - low) * 0.12, 1);
  const max = high + padding;
  const min = low - padding;
  const x = (index: number) => 20 + index * 860 / Math.max(1, points.length - 1);
  const y = (value: number) => 210 - (value - min) / (max - min) * 180;
  function path(key: "vale_hoje_cents" | "guardado_cents") {
    let next = true;
    return points.map((point, index) => {
      const value = point.summary.total[key];
      if (value === null) { next = true; return ""; }
      const command = `${next ? "M" : "L"}${x(index)},${y(value)}`;
      next = false;
      return command;
    }).join(" ");
  }
  const current = points[selected] ?? points.at(-1)!;
  const band = points.slice(1).map((point, index) => {
    const previous = points[index].summary.total;
    const now = point.summary.total;
    if (previous.vale_hoje_cents === null || previous.guardado_cents === null || now.vale_hoje_cents === null || now.guardado_cents === null) return "";
    return `M${x(index)},${y(previous.vale_hoje_cents)} L${x(index + 1)},${y(now.vale_hoje_cents)} L${x(index + 1)},${y(now.guardado_cents)} L${x(index)},${y(previous.guardado_cents)}Z`;
  }).join(" ");
  return <section className="stage investments__history" aria-labelledby="wealth-title">
    <h2 id="wealth-title" className="visually-hidden">Quanto valem os investimentos, mês a mês</h2>
    {hasHistory ? <div className="stage__frame">
      <ul className="investments__legend" aria-label="Legenda">
        <li><span className="investments__key" aria-hidden="true" />Quanto vale</li>
        <li><span className="investments__key investments__key--saved" aria-hidden="true" />Quanto você guardou</li>
        <li><span className="investments__key investments__key--band" aria-hidden="true" />O que rendeu (a diferença)</li>
      </ul>
      <div className="investments__plot">
        <svg viewBox="0 0 900 240" preserveAspectRatio="none" role="img" aria-label="Valor e dinheiro guardado no fim de cada mês. Os números estão na tabela abaixo.">
          {[30, 90, 150, 210].map(line => <path key={line} d={`M20 ${line}H880`} className="investments__grid" />)}
          <path d={band} className="investments__band" />
          <path d={path("vale_hoje_cents")} className="investments__line" />
          <path d={path("guardado_cents")} className="investments__line investments__line--saved" />
          <path d={`M${x(selected)} 20V220`} className="investments__guide" />
          {points.map((point, index) => point.summary.total.vale_hoje_cents !== null && <circle key={point.as_of} cx={x(index)} cy={y(point.summary.total.vale_hoje_cents)} r="4" className="investments__dot" />)}
        </svg>
        <button ref={button} className="investments__chart-hit" type="button" aria-label={`${month(current.as_of)}. ${current.summary.total.vale_hoje_cents === null ? "Ainda não há valor para este mês." : `Vale ${money(current.summary.total.vale_hoje_cents)}.`} Ver detalhe`}
          aria-describedby={showTip ? "wealth-tip" : undefined}
          onFocus={() => setShowTip(true)} onBlur={() => setShowTip(false)}
          onPointerDown={event => { const box = event.currentTarget.getBoundingClientRect(); setSelected(Math.round(Math.max(0, Math.min(1, (event.clientX - box.left) / box.width)) * (points.length - 1))); }}
          onPointerMove={event => { if (event.pointerType === "touch") return; const box = event.currentTarget.getBoundingClientRect(); setSelected(Math.round(Math.max(0, Math.min(1, (event.clientX - box.left) / box.width)) * (points.length - 1))); setShowTip(true); }}
          onPointerLeave={() => { if (document.activeElement !== button.current) setShowTip(false); }}
          onClick={() => open(current)}
          onKeyDown={event => {
            const next = event.key === "ArrowLeft" ? Math.max(0, selected - 1) : event.key === "ArrowRight" ? Math.min(points.length - 1, selected + 1) : event.key === "Home" ? 0 : event.key === "End" ? points.length - 1 : null;
            if (next !== null) { event.preventDefault(); setSelected(next); setShowTip(true); }
            if (event.key === "Escape") setShowTip(false);
          }} />
      </div>
      <div className="investments__axis"><span>{month(points[0].as_of)}</span><span>{month(points.at(-1)!.as_of)}</span></div>
      <div id="wealth-tip" className="investments__chart-detail" role={showTip ? "tooltip" : undefined}>
        <b>{month(current.as_of)}</b> · Vale {money(current.summary.total.vale_hoje_cents)} · Guardado {money(current.summary.total.guardado_cents)}
        <span className="investments__source">{current.source === "month_close" ? "Mês fechado" : "Posições e movimentos"} até {day(current.as_of, points.at(-1)!.as_of)}</span>
      </div>
    </div> : <p>O gráfico aparece a partir do segundo mês com posição.</p>}
    <details className="investments__table"><summary>Ver em tabela</summary><div className="investments__table-scroll" tabIndex={0} role="region" aria-label="Tabela de investimentos por mês"><table>
      <caption>Fim de cada mês, antes do imposto</caption><thead><tr><th scope="col">Mês</th><th scope="col">Vale</th><th scope="col">Guardado ao todo</th><th scope="col">Origem e data</th></tr></thead>
      <tbody>{points.map(point => <tr key={point.as_of}><th scope="row">{month(point.as_of)}</th><td>{money(point.summary.total.vale_hoje_cents)}</td><td>{money(point.summary.total.guardado_cents)}</td><td>{point.source === "month_close" ? "Mês fechado" : "Posições e movimentos"} até {day(point.as_of, points.at(-1)!.as_of)}</td></tr>)}</tbody>
    </table></div></details>
    <p className="investments__source">Fim de cada mês. O mês atual vai até {day(points.at(-1)!.as_of, points.at(-1)!.as_of)}. Valores antes do imposto.</p>
  </section>;
}
