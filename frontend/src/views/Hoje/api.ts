// Dados do Hoje e do Encerramento (03 §6 `/rituals/today`, `/rituals/days`; 03 §7, chave
// ['ritual','today']). As tarefas mudam pelas rotas da 2.2 ou em lote pelas do Hoje.
import { useEffect, useState } from "react";
import { useQuery, type QueryClient } from "@tanstack/react-query";
import { patchJson, postJson, putJson, request } from "../../api/client";
import type { components } from "../../api/types";
import { refreshTasks } from "../Tempo/Tarefas/api";
import type { CloseOut, TodayTask, TodayView } from "./model";

export type Weather = components["schemas"]["WeatherOut"];
export type TaskChange = components["schemas"]["TaskChange"];
export type CloseIn = components["schemas"]["CloseIn"];
export type ReopenOut = components["schemas"]["ReopenOut"];

export const todayKey = ["ritual", "today"] as const;
export const closeKey = (date: string) => ["ritual", "close", date] as const;

export function useToday() {
  return useQuery({ queryKey: todayKey, queryFn: () => request<TodayView>("/api/rituals/today") });
}

/** Grava a abertura do Hoje uma vez por montagem; a resposta só serve para saber se houve volta. */
export function useVisit() {
  const [done, setDone] = useState(false);
  useEffect(() => {
    let alive = true;
    postJson("/api/rituals/today/visit").catch(() => undefined).finally(() => { if (alive) setDone(true); });
    return () => { alive = false; };
  }, []);
  return done;
}

export function useWeather(at?: string) {
  const path = at ? `/api/weather?at=${encodeURIComponent(at)}` : "/api/weather";
  return useQuery({ queryKey: ["weather", at ?? "agora"], queryFn: () => request<Weather>(path), retry: false });
}

export function useClose(date: string | undefined) {
  return useQuery({
    queryKey: closeKey(date ?? ""),
    queryFn: () => request<CloseOut>(`/api/rituals/days/${date}/close`),
    enabled: !!date,
  });
}

export const changeTasks = (changes: TaskChange[]) => postJson<TodayTask[]>("/api/rituals/today/tasks", { changes });
export const markTask = (task: TodayTask, state: "aberta" | "feita") =>
  patchJson<TodayTask>(`/api/time/tasks/${task.id}`, { expected_revision: task.revision, state });
export const saveClose = (date: string, body: CloseIn) => putJson<CloseOut>(`/api/rituals/days/${date}/close`, body);
export const reopenDay = (date: string, revision: number) =>
  postJson<ReopenOut>(`/api/rituals/days/${date}/reopen`, { expected_revision: revision });
export const chooseMargin = (date: string, accept: boolean) => putJson(`/api/time/sleep/${date}/margin`, { accept });

export async function refreshDay(client: QueryClient) {
  await Promise.all([refreshTasks(client), client.invalidateQueries({ queryKey: ["ritual", "close"] })]);
}

/** Relógio da tela: a hora muda a leitura do Hoje (rótulo, agora, próximo passo, céu). Com a aba
 *  oculta o relógio para, e volta na hora certa quando a aba aparece (R10 §3.4). */
export function useNow(): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    let timer = 0;
    const sync = () => {
      window.clearInterval(timer);
      if (document.hidden) return;
      setNow(new Date());
      timer = window.setInterval(() => setNow(new Date()), 30_000);
    };
    sync();
    document.addEventListener("visibilitychange", sync);
    return () => { window.clearInterval(timer); document.removeEventListener("visibilitychange", sync); };
  }, []);
  return now;
}
