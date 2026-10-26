// Dados da tela de hábitos (03 §6 `/time/habits`, `/pauses`; 03 §7, chave ['time','habits']).
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { del, patchJson, postJson, putJson, request } from "../../../api/client";
import type { components } from "../../../api/types";
import { civilToday, type Habit, type HabitList } from "./model";

export type HabitCreate = components["schemas"]["HabitCreate"];
export type HabitUpdate = components["schemas"]["HabitUpdate"];
export type Mark = "feito" | "minimo" | null;

const KEY = ["time", "habits"] as const;

export function useHabits() {
  return useQuery({ queryKey: KEY, queryFn: () => request<HabitList>("/api/time/habits") });
}

function useReplace() {
  const client = useQueryClient();
  return (habit: Habit) =>
    client.setQueryData<HabitList>(KEY, (list) => {
      if (!list) return list;
      const habits = list.habits.some((item) => item.id === habit.id)
        ? list.habits.map((item) => (item.id === habit.id ? habit : item))
        : [...list.habits, habit];
      return { ...list, habits: habits.filter((item) => !item.archived) };
    });
}

/** Marca no lugar: mostra a marca na hora e, se falhar, volta a anterior (03 §7). */
export function useMark() {
  const client = useQueryClient();
  const replace = useReplace();
  return useMutation({
    mutationFn: ({ habit, date, mark }: { habit: Habit; date: string; mark: Mark }) => {
      const url = `/api/time/habits/${habit.id}/records/${date}`;
      return mark ? putJson<Habit>(url, { result: mark }) : del<Habit>(url);
    },
    onMutate: async ({ habit, date, mark }) => {
      await client.cancelQueries({ queryKey: KEY });
      const before = client.getQueryData<HabitList>(KEY);
      replace({ ...habit, days: habit.days.map((day) => (day.date === date ? { ...day, result: mark } : day)) });
      return { before };
    },
    onError: (_error, _vars, context) => {
      if (context?.before) client.setQueryData(KEY, context.before);
    },
    onSuccess: replace,
  });
}

export function useSaveHabit() {
  const replace = useReplace();
  return useMutation({
    mutationFn: ({ id, body }: { id?: number; body: HabitCreate | HabitUpdate }) =>
      id === undefined ? postJson<Habit>("/api/time/habits", body) : patchJson<Habit>(`/api/time/habits/${id}`, body),
    onSuccess: replace,
  });
}

/**
 * A lista pode ser de ontem quando a janela ficou aberta na virada do dia (revisão 2.4 M5). Antes
 * de uma ação de hoje, devolve `true` e busca o dia novo em vez de marcar ou pausar ontem.
 */
export function useStaleDay(today: string) {
  const client = useQueryClient();
  return () => {
    if (civilToday() === today) return false;
    void client.invalidateQueries({ queryKey: KEY });
    return true;
  };
}

/** Pausar abre uma pausa sem fim; retomar põe o fim hoje (fim exclusivo, 03 §4.2). */
export function usePause() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ habit, today }: { habit: Habit; today: string }) =>
      habit.pause
        ? patchJson(`/api/pauses/${habit.pause.id}`, { expected_revision: habit.pause.revision, end_date: today })
        : postJson("/api/pauses", { habit_id: habit.id, start_date: today }),
    onSuccess: () => client.invalidateQueries({ queryKey: KEY }),
  });
}
