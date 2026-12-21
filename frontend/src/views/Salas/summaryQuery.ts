import { skipToken, useQuery, type QueryClient, type QueryFunctionContext } from "@tanstack/react-query";
import { ApiError, postJson } from "../../api/client";
import type { components } from "../../api/types";
import { goalKeys } from "../Metas/api";

type Summary = components["schemas"]["CachedSummary"];
export type ReaderSelection = components["schemas"]["ReaderSelection"];

export const readingReaderKey = ["rooms", "reading-reader"] as const;
export const readingSummaryKey = ["rooms", "refresh", "reading"] as const;

// As duas telas acompanham a seleção confirmada, inclusive quando a consulta falha ou a tela muda.
export function useConfirmedReader() {
  return useQuery<ReaderSelection>({ queryKey: readingReaderKey, queryFn: skipToken, gcTime: Infinity }).data?.reader_id;
}

// Salas e Hoje compartilham a mesma consulta em voo, inclusive ao navegar entre as telas.
const batches = new WeakMap<QueryClient, { running: number; changed: boolean; timer: number }>();
const GOALS_WAIT = 500;

async function trackGoals(client: QueryClient, work: () => Promise<Summary>) {
  const batch = batches.get(client) ?? { running: 0, changed: false, timer: 0 };
  batches.set(client, batch);
  async function flush() {
    window.clearTimeout(batch.timer);
    batch.timer = 0;
    if (!batch.changed) return;
    batch.changed = false;
    // Sem dados em cache, a invalidação sozinha reaproveita o GET iniciado antes da gravação.
    await client.cancelQueries({ queryKey: goalKeys.all, type: "active", predicate: (query) => query.state.data === undefined });
    await client.invalidateQueries({ queryKey: goalKeys.all });
  }
  batch.running++;
  try {
    const summary = await work();
    batch.changed = true;
    return summary;
  } finally {
    batch.running--;
    if (!batch.running) void flush();
    else if (batch.changed && !batch.timer) batch.timer = window.setTimeout(flush, GOALS_WAIT);
  }
}

export function roomSummaryQuery(room: "reading" | "gaming", year: number, readerId?: number, force = false) {
  const queryKey = room === "reading" ? [...readingSummaryKey, year, readerId] : ["rooms", "refresh", room, year];
  return {
    queryKey,
    queryFn: ({ client }: QueryFunctionContext) => trackGoals(client, async () => {
      const summary = await postJson<Summary>(`/api/rooms/${room}/refresh?year=${year}${force ? "&force=true" : ""}`);
      if (room === "reading" && readerId !== undefined && (summary.reader_id !== readerId ||
          (summary.payload && summary.payload.reader?.id !== readerId))) {
        throw new ApiError(200, "reader_mismatch", "O resumo pertence a outro leitor.");
      }
      return summary;
    }),
    staleTime: force ? 0 : 60_000,
    retry: false,
  };
}
