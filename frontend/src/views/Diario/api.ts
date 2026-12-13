// Diário: a visão geral traz as semanas mais novas; as de um mês recolhido e a folha do dia vêm à parte.
import { useQuery } from "@tanstack/react-query";
import { request } from "../../api/client";
import type { JournalDayView, JournalView, JournalWeek } from "./model";

export const journalKey = ["ritual", "journal"] as const;

const fetchJournal = () => request<JournalView>("/api/rituals/journal");

export function useJournal() {
  return useQuery({ queryKey: [...journalKey, "view"], queryFn: fetchJournal, retry: 1 });
}

export function useMonthWeeks(month: string, enabled: boolean) {
  return useQuery({ queryKey: [...journalKey, "weeks", month], queryFn: () => request<JournalWeek[]>(`/api/rituals/journal/weeks?month=${month}`), enabled, retry: 1 });
}

export function useJournalDay(date: string) {
  return useQuery({ queryKey: [...journalKey, "day", date], queryFn: () => request<JournalDayView>(`/api/rituals/journal/days/${date}`), retry: 1 });
}

/** Só um dia encerrado em toda a história: o primeiro da vida. */
export async function isFirstStone(): Promise<boolean> {
  return (await fetchJournal()).total_stones === 1;
}
