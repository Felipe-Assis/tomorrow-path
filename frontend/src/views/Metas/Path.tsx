// Palco do detalhe (draft metas-detalhe.html, N1 §3.8): o percurso sobe do início até o horizonte,
// feito em linha cheia e o que falta tracejado; etapas como pedras; o meio sol só quando há prazo.
// Rótulos sempre em etiqueta da superfície (MASTER §5.2); o equivalente em texto fica no pé.
import type { CSSProperties } from "react";
import { amountText, shortDate, daysBetween, milestoneReached, type GoalDetail } from "./model";

export interface PathPoint { at: string; value: number }

export interface PathProps {
  goal: GoalDetail;
  today: string;
  current: number | null;
  expected: number | null;
  observations: PathPoint[];
}

const W = 1000;
const H = 360;
const BASE = 300;
const TOP = 70;

export default function Path({ goal, today, current, expected, observations }: PathProps) {
  const target = Number(goal.target);
  const initial = Number(goal.initial_value);
  const end = goal.due_date ?? (today > goal.start_date ? today : goal.start_date);
  const span = Math.max(1, daysBetween(goal.start_date, end));
  const x = (iso: string) => 40 + (Math.min(span, Math.max(0, daysBetween(goal.start_date, iso))) / span) * (goal.due_date ? 880 : 760);
  const y = (value: number) => BASE - (Math.min(target, Math.max(0, value)) / target) * (BASE - TOP);
  const done = [{ at: goal.start_date, value: initial }, ...observations.filter((point) => point.at <= today)]
    .sort((a, b) => a.at.localeCompare(b.at));
  if (current !== null) done.push({ at: today, value: current });
  const line = done.map((point) => `${x(point.at).toFixed(1)},${y(point.value).toFixed(1)}`).join(" ");
  const here = { left: x(today), top: y(current ?? initial) };
  const horizon = { left: goal.due_date ? 920 : 860, top: y(target) };
  const stones = goal.milestones.filter((stone) => stone.target !== null && stone.target !== undefined);
  const pos = (left: number, top: number) => ({ "--x": `${(left / W) * 100}%`, "--y": `${(top / H) * 100}%` }) as CSSProperties;
  return (
    <div className="stage__frame stage__frame--art path" aria-hidden="true">
      <svg className="path__art" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" focusable="false">
        <path className="path__hill path__hill--far" d="M0 150 C 250 120 500 170 1000 130 V360 H0Z" />
        <path className="path__hill path__hill--mid" d="M0 210 C 300 170 600 230 1000 175 V360 H0Z" />
        <path className="path__hill path__hill--near" d="M0 280 C 250 250 650 300 1000 240 V360 H0Z" />
        {goal.due_date && <path className="path__sun" d={`M${horizon.left - 36} ${horizon.top + 4} a36 30 0 0 1 72 0Z`} />}
        <polyline className="path__ahead" points={`${here.left},${here.top} ${horizon.left},${horizon.top}`} />
        <polyline className="path__done" points={line} />
      </svg>
      {stones.map((stone) => {
        const reached = milestoneReached(stone, current);
        const date = stone.done_at ? civil(stone.done_at) : null;
        if (!reached && !stone.due_date) return null;
        const target = Number(stone.target);
        const crossing = done.findIndex(point => point.value >= target);
        const point = done[crossing];
        const before = done[Math.max(0, crossing - 1)];
        const interpolated = point && before
          ? x(before.at) + (x(point.at) - x(before.at)) * (point.value === before.value ? 0 : (target - before.value) / (point.value - before.value))
          : x(today);
        const left = date ? x(date) : reached ? interpolated : x(stone.due_date!);
        return (
          <span key={stone.id} className="path__tag path__tag--below" style={pos(left, y(Number(stone.target)))}>
            <i className={`path__stone${reached ? "" : " path__stone--ahead"}`} />
            {amountText(String(stone.target), goal.unit)}<small>{date ? shortDate(date, today) : !reached && stone.due_date ? shortDate(stone.due_date, today) : ""}</small>
          </span>
        );
      })}
      <span className="path__tag" style={pos(x(goal.start_date), y(initial))}>
        {amountText(goal.initial_value, goal.unit)}<small>{shortDate(goal.start_date, today)}</small>
      </span>
      {current !== null && (
        <span className={`path__here${here.left < W / 2 ? " path__here--start" : ""}`} style={pos(here.left, here.top)}>
          <i className="path__dot" />
          <span className="path__tag path__tag--here">
            {amountText(String(current), goal.unit)}, aqui
            {expected !== null && goal.state === "ativa" && <small>ritmo {amountText(String(Math.round(expected * 10) / 10), goal.unit)}</small>}
          </span>
        </span>
      )}
      <span className="path__tag path__tag--end" style={pos(horizon.left, horizon.top)}>
        {amountText(goal.target, goal.unit)}<small>{goal.due_date ? `até ${shortDate(goal.due_date, today)}` : "sem prazo"}</small>
      </span>
    </div>
  );
}

function civil(iso: string): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date(iso));
}
