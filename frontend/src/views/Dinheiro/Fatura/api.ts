// Consultas da fatura com as chaves de Dinheiro (['money', ...]): o refresh das outras telas também
// as invalida. O estado do mês vem da mesma consulta do Fechamento (['month', mês]).
import { useQuery } from "@tanstack/react-query";
import { request } from "../../../api/client";
import type { Installment, Invoice, Purchase } from "./model";

export const useInvoice = (id: number) => useQuery({
  queryKey: ["money", "invoice", id],
  queryFn: () => request<Invoice>(`/api/money/invoices/${id}`),
  retry: false,
});

export const useInstallments = (month: string | undefined) => useQuery({
  queryKey: ["money", "installments", month],
  queryFn: () => request<Installment[]>(`/api/money/installments?from=${month}&to=${month}`),
  enabled: Boolean(month),
  retry: false,
});

export const usePurchases = (accountId: number | undefined) => useQuery({
  queryKey: ["money", "purchases", accountId],
  queryFn: () => request<Purchase[]>(`/api/money/installment-purchases?account_id=${accountId}`),
  enabled: accountId !== undefined,
  retry: false,
});
