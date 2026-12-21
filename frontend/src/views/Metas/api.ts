// Dados das telas de Metas: só as rotas que já existem (/goals, /goals/{id}/fit, /lists, /settings).
import { useQueries, useQuery, type QueryFunctionContext } from "@tanstack/react-query";
import { request } from "../../api/client";
import type { components } from "../../api/types";
import { weekBounds, type Area, type Goal, type GoalDetail, type GoalFit } from "./model";

export type History = components["schemas"]["GoalHistory"];
export type Portfolio = components["schemas"]["PortfolioOut"];

export const goalKeys = {
  all: ["goals"] as const,
  areas: ["goals", "areas"] as const,
  list: ["goals", "list"] as const,
  detail: (id: number) => ["goals", "detail", id] as const,
  history: (id: number) => ["goals", "history", id] as const,
  fit: (id: number, from: string, to: string) => ["goals", "fit", id, from, to] as const,
};

export function useAreas() {
  return useQuery({ queryKey: goalKeys.areas, queryFn: () => request<Area[]>("/api/goals/areas") });
}

function goalQuery<T>(path: string) {
  return async ({ signal }: QueryFunctionContext) => {
    // O Strict Mode desmonta a primeira assinatura no mesmo turno. Evite iniciar esse GET.
    await Promise.resolve();
    signal.throwIfAborted();
    return request<T>(path, signal);
  };
}

export function useGoals() {
  return useQuery({ queryKey: goalKeys.list, queryFn: goalQuery<Goal[]>("/api/goals"), retry: 1 });
}

export function useGoal(id: number) {
  return useQuery({ queryKey: goalKeys.detail(id), queryFn: () => request<GoalDetail>(`/api/goals/${id}`), retry: false });
}

export function useHistory(id: number, enabled = true) {
  return useQuery({ queryKey: goalKeys.history(id), queryFn: () => request<History>(`/api/goals/${id}/history`), enabled });
}

function fitQuery(id: number, from: string, to: string) {
  return {
    queryKey: goalKeys.fit(id, from, to),
    queryFn: goalQuery<GoalFit>(`/api/goals/${id}/fit?from=${from}&to=${to}`),
  };
}

/** Ritmo de cada meta na data de hoje (03 §5.3). */
export function usePaces(goals: Goal[] | undefined, today: string) {
  return useQueries({ queries: (goals ?? []).map((goal) => fitQuery(goal.id, today, today)) });
}

/** A semana inteira e o mês de hoje, para todas as metas ativas: o fit de uma soma as outras (03 §5.4). */
export function useWeekFit(goal: Goal | undefined, today: string) {
  const { from, to } = weekBounds(today);
  return useQuery({ ...fitQuery(goal?.id ?? 0, from, to), enabled: !!goal });
}

/** Datas de pausa, conclusão e encerramento vêm do evento de estado. */
export function useHistories(goals: Goal[]) {
  return useQueries({ queries: goals.map((goal) => ({ queryKey: goalKeys.history(goal.id), queryFn: () => request<History>(`/api/goals/${goal.id}/history`) })) });
}

export function lastEvent(history: History | undefined, state: string): string | null {
  const events = history?.events.filter((event) => event.to_state === state) ?? [];
  return events.length ? events[events.length - 1].happened_at : null;
}
