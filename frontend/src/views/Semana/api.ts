// Dados da Semana (03 §6 `/rituals/weeks`; 03 §7, chave ['ritual','week', start]). As tarefas da
// etapa Limpar mudam pela rota em lote do Hoje, que confere a revisão de cada uma.
import { useQuery, type QueryClient } from "@tanstack/react-query";
import { postJson, putJson, request } from "../../api/client";
import { refreshTasks } from "../Tempo/Tarefas/api";
import type { TaskChange } from "../Hoje/api";
import type { TodayTask } from "../Hoje/model";
import type { Review, ReviewIn, WeekView } from "./model";

export const weekKey = (start: string) => ["ritual", "week", start] as const;
export const getWeek = (start: string) => request<WeekView>(`/api/rituals/weeks/${start}`);

export function useWeek(start: string) {
  return useQuery({ queryKey: weekKey(start), queryFn: () => getWeek(start) });
}

export const saveReview = (start: string, body: ReviewIn) => putJson<Review>(`/api/rituals/weeks/${start}`, body);
export const changeTasks = (changes: TaskChange[]) => postJson<TodayTask[]>("/api/rituals/today/tasks", { changes });

export async function refreshWeek(client: QueryClient) {
  await Promise.all([refreshTasks(client), client.invalidateQueries({ queryKey: ["ritual"] })]);
}
