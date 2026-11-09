// Estado do fechamento (GET /api/rituals/months/{month}, 1.9a). Toda escrita do Mês também muda
// Dinheiro e o Calendário, então a atualização invalida as três famílias.
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { request } from "../../api/client";
import type { Purchase } from "../Dinheiro/Fatura/model";
import type { FreeToday } from "../Dinheiro/model";
import type { MonthView } from "./model";

export const useMonth = (month: string) => useQuery({
  queryKey: ["month", month],
  queryFn: () => request<MonthView>(`/api/rituals/months/${month}`),
  retry: false,
});

// Todas as compras parceladas: só o total de parcelas ("1 de 10") sai daqui.
export const usePurchases = () => useQuery({
  queryKey: ["money", "purchases", "all"],
  queryFn: () => request<Purchase[]>("/api/money/installment-purchases"),
  retry: false,
});

// Livre de verdade de hoje (D-13): só faz sentido no mês corrente. A chave fica em "money" para a
// atualização do Mês invalidar junto.
export const useFreeToday = (enabled: boolean) => useQuery({
  queryKey: ["money", "free-today"],
  queryFn: () => request<FreeToday | null>("/api/money/free-today"),
  retry: false,
  enabled,
});

export function useRefreshMonth() {
  const client = useQueryClient();
  return () => Promise.all([
    client.invalidateQueries({ queryKey: ["month"] }),
    client.invalidateQueries({ queryKey: ["money"] }),
    client.invalidateQueries({ queryKey: ["calendar"] }),
  ]);
}
