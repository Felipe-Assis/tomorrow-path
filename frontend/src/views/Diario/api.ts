// Diário: páginas de dias em `/api/rituals/journal` (mais recente primeiro; `next_before` pagina).
import { useInfiniteQuery } from "@tanstack/react-query";
import { request } from "../../api/client";
import type { JournalView } from "./model";

export const journalKey = ["ritual", "journal"] as const;

export function useJournal() {
  return useInfiniteQuery({
    queryKey: journalKey,
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) => request<JournalView>(`/api/rituals/journal${pageParam ? `?before=${pageParam}` : ""}`),
    getNextPageParam: (page) => page.next_before ?? undefined,
    retry: 1,
  });
}

/** Só um dia encerrado em toda a história: o primeiro da vida. */
export async function isFirstStone(): Promise<boolean> {
  const view = await request<JournalView>("/api/rituals/journal?limit=1");
  return view.total_stones === 1;
}
