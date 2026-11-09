// Leituras do Começar (R-2). O primeiro uso e os passos usam só rotas que já existem: listas com
// limit=1 dão o total sem trazer os dados.
import { useQuery } from "@tanstack/react-query";
import { request } from "../../api/client";
import type { components } from "../../api/types";
import { currentMonth } from "../../app/month";
import { shiftMonth } from "../Dinheiro/model";
import { dayWindowText, isFirstUse, type RoutineBatch, type StartFacts } from "./model";

type S = components["schemas"];
type Page = { total: number };

const accounts = () => request<S["AccountOut"][]>("/api/money/accounts");
const tasks = () => request<Page>("/api/time/tasks?limit=1").then((page) => page.total);
const habits = () => request<S["HabitList"]>("/api/time/habits").then((list) => list.habits.length);
const goals = () => request<unknown[]>("/api/goals").then((list) => list.length);
const transactions = (month?: string) =>
  request<Page>(`/api/money/transactions?${month ? `month=${month}&` : ""}limit=1`).then((page) => page.total);
/** A lista sem mês vem pela data do lançamento: o primeiro item é o mais antigo. */
const oldest = () =>
  request<S["TransactionPage"]>("/api/money/transactions?limit=1").then((page) => page.items[0]?.competence_month ?? null);
const monthState = (month: string) => request<S["MonthView"]>(`/api/rituals/months/${month}`).then((view) => view.state);

/** Primeiro uso: nenhuma conta, lançamento, tarefa, hábito nem meta (R-2 item 3). */
export async function firstUse(): Promise<boolean> {
  const [accountList, transactionCount, taskCount, habitCount, goalCount] =
    await Promise.all([accounts(), transactions(), tasks(), habits(), goals()]);
  return isFirstUse({ accounts: accountList.length, transactions: transactionCount, tasks: taskCount, habits: habitCount, goals: goalCount });
}

export const useFirstUse = (enabled = true) => useQuery({ queryKey: ["comecar", "primeiro-uso"], queryFn: firstUse, enabled });

export async function startFacts(month: string): Promise<StartFacts> {
  const previous = shiftMonth(month, -1);
  const [accountList, previousTransactions, currentTransactions, first, taskCount, habitCount, goalCount, previousState, currentState, settings] =
    await Promise.all([accounts(), transactions(previous), transactions(month), oldest(), tasks(), habits(), goals(), monthState(previous), monthState(month), request<S["SettingsOut"]>("/api/settings")]);
  return {
    month, previousTransactions, currentTransactions, tasks: taskCount, habits: habitCount, goals: goalCount,
    dayWindow: dayWindowText(settings.day_window),
    history: first && first < month ? first : null,
    accounts: accountList.filter((item) => !item.archived_at).length,
    closed: currentState === "fechado" ? month : previousState === "fechado" ? previous : null,
  };
}

export const useStartFacts = (enabled = true) => {
  const month = currentMonth(new Date());
  return useQuery({ queryKey: ["comecar", "passos", month], queryFn: () => startFacts(month), enabled });
};

export const useRoutineBatches = () =>
  useQuery({ queryKey: ["comecar", "cargas"], queryFn: () => request<RoutineBatch[]>("/api/routine-import/batches") });
