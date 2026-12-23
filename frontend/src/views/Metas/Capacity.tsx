// Palco de Metas (draft metas.html, N1 §3.7): horas por semana empilhadas por meta, com a linha das
// horas livres. A cor é da área da vida, sempre com ícone e nome (MASTER invariantes 20 e 22).
import type { CSSProperties } from "react";
import { GoalIcon, areaIcon } from "./icons";
import { hours, type Goal } from "./model";

export interface CapacityItem {
  goal: Goal;
  area: string;
  slug: string | null;
  minutes: number;
  room: "reading-room" | "gaming-room" | null;
}

export interface CapacityProps {
  items: CapacityItem[];
  /** Horas livres para metas na semana; null sem janelas configuradas. */
  free: number | null;
}

/** Abaixo desta fração da faixa, a coluna não comporta uma palavra do nome a partir de 720 px. */
const MIN_LABEL_SHARE = 0.15;

export default function Capacity({ items, free }: CapacityProps) {
  const asked = items.reduce((sum, item) => sum + item.minutes, 0);
  const total = Math.max(asked, free ?? 0, 1);
  const over = free !== null && asked > free ? asked - free : 0;
  const style = { "--total": total, "--free": free ?? total } as CSSProperties;
  const narrow = items.some((item) => item.minutes / total < MIN_LABEL_SHARE);
  const columns = items.map((item) => `${Math.max(item.minutes, 1)}fr`).join(" ") + (asked < total ? ` ${total - asked}fr` : "");
  return (
    <div className={`cap${free === null ? " cap--unknown" : ""}${narrow ? " cap--list" : ""}`} style={style}>
      <ul className="cap__labels" style={{ "--cols": columns } as CSSProperties}>
        {items.map((item) => (
          <li className="cap__label" key={item.goal.id} data-cat={item.slug ?? undefined}>
            {item.room
              ? <span className="room-cover room-cover--plate" data-room={item.room} aria-hidden="true" />
              : <span className="tile" aria-hidden="true"><GoalIcon name={areaIcon(item.slug)} /></span>}
            <span className="cap__name">
              <b>{hours(item.minutes)}</b>
              <GoalIcon name={areaIcon(item.slug)} />{item.goal.title}
            </span>
          </li>
        ))}
      </ul>
      <div className="cap__track">
        <div className="class-bar cap__bar" aria-hidden="true">
          {items.map((item) => (
            <span key={item.goal.id} className="class-bar__seg" data-cat={item.slug ?? undefined}
              style={{ "--share": Math.max(item.minutes, 1) } as CSSProperties} />
          ))}
          {asked < total && <span className="cap__rest" style={{ "--share": total - asked } as CSSProperties} />}
        </div>
        {over > 0 && <span className="cap__over" aria-hidden="true" />}
        {free !== null && <span className="cap__line" aria-hidden="true" />}
      </div>
      <div className="cap__axis" aria-hidden="true">
        <span className="cap__tick cap__tick--zero">0 h</span>
        {free !== null && <span className={`cap__tick cap__tick--free${over ? "" : " cap__tick--end"}`}>{hours(free)} livres</span>}
        {over > 0 && <span className="cap__tick cap__tick--over"><GoalIcon name="limite" />+{hours(over)}</span>}
      </div>
    </div>
  );
}
