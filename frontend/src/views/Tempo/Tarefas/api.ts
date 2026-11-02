import { patchJson, postJson, request } from "../../../api/client";
import type { components } from "../../../api/types";
import type { QueryClient } from "@tanstack/react-query";

export type Task = components["schemas"]["Task"];
export type TaskCreate = components["schemas"]["TaskCreate"];
export type TaskPatch = components["schemas"]["TaskPatch"];
export type TaskPage = components["schemas"]["TaskPage"];

export const tasksKey = ["time", "tasks"] as const;
export const listTasks = (params: string) => request<TaskPage>(`/api/time/tasks?${params}`);
export const createTask = (body: TaskCreate) => postJson<Task>("/api/time/tasks", body);
export const patchTask = (id: number, body: TaskPatch) => patchJson<Task>(`/api/time/tasks/${id}`, body);

/** Depois de criar ou mudar tarefa: lista, Hoje, Encerramento, Semana e o "Cabe" de Metas. */
export async function refreshTasks(client: QueryClient) {
  await Promise.all([
    client.invalidateQueries({ queryKey: tasksKey }),
    client.invalidateQueries({ queryKey: ["ritual"] }),
    client.invalidateQueries({ queryKey: ["goals", "fit"] }),
  ]);
}
