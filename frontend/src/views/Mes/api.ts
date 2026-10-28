// Estado do fechamento (GET /api/rituals/months/{month}, 1.9a). Toda escrita do Mês também muda
// Dinheiro e o Calendário, então a atualização invalida as três famílias.
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { request } from "../../api/client";
import type { MonthView } from "./model";

export const useMonth = (month: string) => useQuery({
  queryKey: ["month", month],
  queryFn: () => request<MonthView>(`/api/rituals/months/${month}`),
  retry: false,
});

export function useRefreshMonth() {
  const client = useQueryClient();
  return () => Promise.all([
    client.invalidateQueries({ queryKey: ["month"] }),
    client.invalidateQueries({ queryKey: ["money"] }),
    client.invalidateQueries({ queryKey: ["calendar"] }),
  ]);
}
