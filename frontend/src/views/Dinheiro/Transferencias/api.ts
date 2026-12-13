// Consultas de transferências com as chaves de Dinheiro (['money', ...]): confirmar ou desfazer
// invalida a família inteira, o Mês e o calendário (useRefreshMonth), que leem os mesmos lançamentos.
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { request } from "../../../api/client";
import type { InvoicePayment, TransferGroup } from "./statementTransfers";
import type { Suggestion, Transfer } from "./model";

const PAGE = 100;
// Dois anos de Pix entre bancos passam de 100 pares: o lote precisa ver todos de uma vez.
const SUGGESTIONS = 500;

function usePages<T>(key: string, path: string, size = PAGE) {
  return useInfiniteQuery({
    queryKey: ["money", key],
    initialPageParam: 0,
    queryFn: ({ pageParam }) => request<T[]>(`${path}?limit=${size}&offset=${pageParam}`),
    // As rotas devolvem lista sem total: página cheia indica que pode haver mais.
    getNextPageParam: (last, all) => (last.length === size ? all.length * size : undefined),
    select: (data) => data.pages.flat(),
    retry: false,
  });
}

export const useSuggestions = () => usePages<Suggestion>("transfer-suggestions", "/api/money/transfer-suggestions", SUGGESTIONS);
export const useTransfers = () => usePages<Transfer>("transfers", "/api/money/transfers");

/** Lançamentos lê só a primeira página das sugestões para avisar quais podem ser transferência. */
export const useSuggestedIds = () => useQuery({
  queryKey: ["money", "transfer-suggestions", "aviso"],
  queryFn: () => request<Suggestion[]>("/api/money/transfer-suggestions?limit=500"),
  retry: false,
});

// Sem página: o extrato da conta é agrupado no backend, e o grupo se confirma inteiro.
export const useTransferGroups = (enabled = true) => useQuery({
  queryKey: ["money", "transfer-groups"], queryFn: () => request<TransferGroup[]>("/api/money/transfer-groups"), retry: false, enabled,
});
export const useInvoicePayments = (enabled = true) => useQuery({
  queryKey: ["money", "invoice-payments"], queryFn: () => request<InvoicePayment[]>("/api/money/invoice-payments"), retry: false, enabled,
});
