// Consultas de transferências com as chaves de Dinheiro (['money', ...]): confirmar ou desfazer
// invalida a família inteira, o Mês e o calendário (useRefreshMonth), que leem os mesmos lançamentos.
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { request } from "../../../api/client";
import type { Invoice, Suggestion, Transfer } from "./model";

const PAGE = 100;

function usePages<T>(key: string, path: string) {
  return useInfiniteQuery({
    queryKey: ["money", key],
    initialPageParam: 0,
    queryFn: ({ pageParam }) => request<T[]>(`${path}?limit=${PAGE}&offset=${pageParam}`),
    // As rotas devolvem lista sem total: página cheia indica que pode haver mais.
    getNextPageParam: (last, all) => (last.length === PAGE ? all.length * PAGE : undefined),
    select: (data) => data.pages.flat(),
    retry: false,
  });
}

export const useSuggestions = () => usePages<Suggestion>("transfer-suggestions", "/api/money/transfer-suggestions");
export const useTransfers = () => usePages<Transfer>("transfers", "/api/money/transfers");

/** Faturas só quando há pagamento para ligar a uma delas. */
export const useInvoices = (enabled: boolean) => useQuery({
  queryKey: ["money", "invoices"],
  queryFn: () => request<Invoice[]>("/api/money/invoices?limit=500"),
  enabled,
  retry: false,
});

/** Lançamentos lê só a primeira página das sugestões para avisar quais podem ser transferência. */
export const useSuggestedIds = () => useQuery({
  queryKey: ["money", "transfer-suggestions", "aviso"],
  queryFn: () => request<Suggestion[]>("/api/money/transfer-suggestions?limit=500"),
  retry: false,
});
