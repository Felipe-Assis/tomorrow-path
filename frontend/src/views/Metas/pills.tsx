// Pílulas do veredito (MASTER invariante 5) e a capa de cada meta, usadas na lista e no detalhe.
import { GoalIcon } from "./icons";
import { hours, money, type Goal, type GoalFit } from "./model";

export function goalRoom(goal: Goal): "reading-room" | "gaming-room" | "lista" | null {
  if (goal.progress_source === "lista") return "lista";
  if (goal.progress_source !== "sala") return null;
  return goal.unit === "jogo" ? "gaming-room" : "reading-room";
}

/** A pílula do dinheiro do mês: veredito com a medida, ou o que falta para a conta. */
export function moneyPill(month: GoalFit["months"][number] | undefined) {
  if (month?.status === "cabe") return <span className="status-pill status-pill--done"><GoalIcon name="concluido" />Dinheiro: cabe</span>;
  if (month?.status === "nao_cabe") {
    return <span className="status-pill status-pill--attention"><GoalIcon name="atencao" />Dinheiro: não cabe por {money(month.missing_cents ?? 0)}</span>;
  }
  const costs = month?.missing.some((item) => item === "goal_money_cost" || item === "other_goal_money_cost");
  return <span className="status-pill status-pill--neutral"><GoalIcon name="circulo" />{costs ? "Dinheiro: falta o custo das metas" : "Dinheiro: falta a previsão do mês"}</span>;
}

export function timePill(week: GoalFit["weeks"][number] | undefined) {
  if (week?.status === "cabe") return <span className="status-pill status-pill--done"><GoalIcon name="concluido" />Tempo: cabe</span>;
  if (week?.status === "nao_cabe") {
    return <span className="status-pill status-pill--attention"><GoalIcon name="atencao" />Tempo: não cabe por {hours(week.missing_minutes ?? 0)}</span>;
  }
  return <span className="status-pill status-pill--neutral"><GoalIcon name="circulo" />Tempo: faltam os horários</span>;
}

