// Linha da meta no apoio (draft metas.html): capa ou ícone da área, nome, mini percurso, contagem e
// pílula de status. A linha inteira leva ao detalhe; o link de Investimentos fica por cima dela.
import type { CSSProperties } from "react";
import { Link } from "react-router-dom";
import { GoalIcon, areaIcon } from "./icons";
import { useHistory } from "./api";
import { weeklyProgress } from "./model";
import { count, hours, money, shortDate, status, weeklyMinutes, type Goal, type GoalFit } from "./model";

export interface GoalRowProps {
  goal: Goal;
  slug: string | null;
  today: string;
  pace?: GoalFit["pace"];
  /** dd/mm do evento de pausa, conclusão ou encerramento. */
  since?: string;
  /** Capa em placa para metas de sala e de lista; as outras levam o ícone da área. */
  room: "reading-room" | "gaming-room" | "lista" | null;
  reserve?: boolean;
}

function when(goal: Goal, today: string, room: GoalRowProps["room"]): string {
  const weekly = weeklyMinutes(goal);
  if (goal.state === "pausada" && weekly) return `${hours(weekly)} por semana, se voltar`;
  const due = goal.due_date ? `até ${shortDate(goal.due_date, today)}` : "sem prazo";
  if (goal.unit === "BRL" && goal.contribution_cents) return `${money(goal.contribution_cents)} por mês, ${due}`;
  if (goal.due_date) return due;
  if (room === "reading-room" || room === "gaming-room") return room === "reading-room" ? "Reading Room" : "Gaming Room";
  return due;
}

export default function GoalRow({ goal, slug, today, pace, since, room, reserve }: GoalRowProps) {
  const weekly = useHistory(goal.id, goal.state === "ativa" && !goal.due_date && !!goal.pace);
  const current = pace?.current ?? null;
  const target = Number(goal.target);
  const done = current === null ? 0 : Math.min(1, Math.max(0, Number(current) / target));
  const expected = goal.due_date && pace?.expected != null ? Math.min(1, Number(pace.expected) / target) : null;
  const pill = !goal.due_date && goal.state === "ativa"
    ? { tone: "neutral", icon: "circulo" as const, text: weeklyProgress(goal, today, weekly.data?.observations) }
    : status(pace ?? { status: goal.state === "ativa" ? "dados_insuficientes" : goal.state }, goal.unit, since);
  const label = count(current, goal.target, goal.unit);
  const paused = goal.state === "pausada";
  return (
    <div className={`goal-row${paused ? " goal-row--paused" : ""}`} data-cat={slug ?? undefined}>
      {room
        ? <span className="room-cover room-cover--plate" data-room={room === "lista" ? undefined : room} aria-hidden="true" />
        : <span className="tile" aria-hidden="true"><GoalIcon name={areaIcon(slug)} /></span>}
      <div className="goal-row__name">
        <h3><Link to={`/metas/${goal.id}`}>{goal.title}</Link></h3>
        <p className="goal-row__when">
          {when(goal, today, room)}
          {reserve && <> · <Link className="goal-row__extra" to="/dinheiro/investimentos">Ver os investimentos</Link></>}
        </p>
      </div>
      <div className="goal-row__prog">
        <span className="mini" role="img" style={{ "--p": done, "--pace": expected ?? 0 } as CSSProperties}
          aria-label={`Percurso: ${label}${expected !== null && pace?.expected ? `, esperado hoje ${Number(pace.expected).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}` : ""}`}>
          <i className="mini__done" />
          {expected !== null && goal.state === "ativa" && <i className="mini__pace" />}
          <i className="mini__here" />
          {goal.due_date && <i className="mini__end" />}
        </span>
        <span className="goal-row__count tabular-nums">{label}</span>
      </div>
      <span className={`status-pill status-pill--${pill.tone}`}><GoalIcon name={pill.icon} />{pill.text}</span>
    </div>
  );
}
