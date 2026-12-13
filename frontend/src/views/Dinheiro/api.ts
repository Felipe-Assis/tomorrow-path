// Consultas de Dinheiro com as chaves do 03 §7 (['money', ...]). Toda escrita invalida a família
// inteira e o calendário do Mês, que lê os mesmos lançamentos.
import { keepPreviousData, useInfiniteQuery, useQuery, useQueryClient } from "@tanstack/react-query";
import { postJson, putJson, request } from "../../api/client";
import type { components } from "../../api/types";
import type { Account, Category, Limits, Rule, Transaction } from "./model";

export type TransactionPage = components["schemas"]["TransactionPage"];
export type Coverage = components["schemas"]["CategoryCoverage"];
export type RulePreview = components["schemas"]["RulePreviewOut"];
export type Duplicates = components["schemas"]["DuplicatesOut"];
export type DuplicateDecision = components["schemas"]["DuplicateDecisionOut"];
export type CategorySuggestion = components["schemas"]["CategorySuggestion"];
export type SuggestionStatus = components["schemas"]["SuggestionStatus"];

export const useAccounts = () => useQuery({ queryKey: ["money", "accounts"], queryFn: () => request<Account[]>("/api/money/accounts"), retry: false });
export const useCategories = (enabled = true) => useQuery({ queryKey: ["money", "categories"], queryFn: () => request<Category[]>("/api/money/categories"), retry: false, enabled });
export const useRules = () => useQuery({ queryKey: ["money", "rules"], queryFn: () => request<Rule[]>("/api/money/category-rules"), retry: false });
export const useLimits = (month: string) => useQuery({ queryKey: ["money", "limits", month], queryFn: () => request<Limits>(`/api/money/limits?month=${month}`), retry: false });
export const useCoverage = (month: string) => useQuery({ queryKey: ["money", "coverage", month], queryFn: () => request<Coverage>(`/api/money/category-rules/coverage?month=${month}`), retry: false });

export const useRecurringSpend = () => useQuery({ queryKey: ["money", "recurring-spend"], queryFn: () => request<components["schemas"]["RecurringSpendOut"]>("/api/money/recurring-spend"), retry: false });

export const useSuggestionStatus = () => useQuery({
  queryKey: ["money", "suggestion-status"],
  queryFn: () => request<SuggestionStatus>("/api/money/category-suggestions/status"),
  retry: false,
});

export function useTransactions(params: Record<string, string | number | null>) {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) if (value !== null) search.set(key, String(value));
  return useQuery({
    queryKey: ["money", "transactions", params],
    queryFn: () => request<TransactionPage>(`/api/money/transactions?${search}`),
    retry: false,
  });
}

/** Um par por vez: a posição escolhe qual, e o total dá a contagem do aviso. */
export const useDuplicates = (position: number) => useQuery({
  queryKey: ["money", "duplicates", position],
  queryFn: () => request<Duplicates>(`/api/money/duplicates?limit=1&offset=${position}`),
  placeholderData: keepPreviousData,
  retry: false,
});

export function useRefreshMoney() {
  const client = useQueryClient();
  return () => Promise.all([
    client.invalidateQueries({ queryKey: ["money"] }),
    client.invalidateQueries({ queryKey: ["calendar"] }),
  ]);
}

export function useTransactionPages(params: Record<string, string | number | null>) {
  return useInfiniteQuery({
    queryKey: ["money", "transaction-pages", params],
    initialPageParam: 0,
    queryFn: ({ pageParam }) => {
      const search = new URLSearchParams({ limit: "100", offset: String(pageParam) });
      for (const [key, value] of Object.entries(params)) if (value !== null) search.set(key, String(value));
      return request<TransactionPage>(`/api/money/transactions?${search}`);
    },
    getNextPageParam: (last) => last.offset + last.items.length < last.total ? last.offset + last.items.length : undefined,
    select: (data) => ({ ...data.pages[0], items: data.pages.flatMap((page) => page.items) }),
    retry: false,
  });
}

/** Prévia do alcance e aplicação aos lançamentos para revisar aprovados (03 §4.1 e §6). */
export function previewRule(ruleId: number): Promise<RulePreview> {
  return postJson<RulePreview>("/api/money/category-rules/preview", { rule_id: ruleId, limit: 500 });
}

/** A lista inteira numa só gravação: a posição vira a prioridade, e a revisão de cada uma protege a ordem. */
export function saveRuleOrder(order: Rule[]): Promise<Rule[]> {
  return putJson<Rule[]>("/api/money/category-rules/order", { rules: order.map(({ id, revision }) => ({ id, expected_revision: revision })) });
}

export async function applyRule(preview: RulePreview): Promise<number> {
  const result = await postJson<{ applied_count: number }>("/api/money/category-rules/apply", { rule_id: preview.rule_id, expected_revision: preview.expected_revision, transactions: preview.items });
  return result.applied_count;
}

export type { Transaction };
