// Apoio do Hoje (narrativa §3.1, zonas 4 a 7): tarefas, hábitos e dinheiro, sem caixa; salas em Rooms.tsx.
import { useState, type ReactNode } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ApiError } from "../../api/client";
import ActionLink from "../../components/ActionLink";
import { useHabits, useMark } from "../Tempo/Habitos/api";
import { percent, type Habit } from "../Tempo/Habitos/model";
import { money } from "../Investimentos/model";
import { freeText, perDayText } from "../Dinheiro/model";
import Glyph, { AreaChip } from "./Glyph";
import { markTask, refreshDay } from "./api";
import { barText, formatMinutes, invoiceText, shortDate, type TodayTask, type TodayView } from "./model";

function TaskRow({ task, today, onDone }: { task: TodayTask; today: string; onDone: (text: string) => void }) {
  const client = useQueryClient();
  const [error, setError] = useState("");
  const toggle = useMutation({
    mutationFn: (state: "aberta" | "feita") => markTask(task, state),
    onSuccess: async (_, state) => {
      setError("");
      await refreshDay(client);
      onDone(state === "feita" ? `${task.title} marcada como feita.` : `${task.title} voltou a ficar aberta.`);
    },
    onError: (failure) => setError(failure instanceof ApiError && failure.status === 409
      ? "A tarefa mudou em outro lugar. A lista foi atualizada." : "Não foi possível marcar a tarefa. Tente de novo."),
    onSettled: (_, failure) => { if (failure) void refreshDay(client); },
  });
  const done = task.state === "feita";
  const meta = [task.estimate_min ? formatMinutes(task.estimate_min) : "sem estimativa", task.due_on && (task.due_on === today ? "vence hoje" : `vence ${shortDate(task.due_on)}`)]
    .filter(Boolean).join(" · ");
  return (
    <li>
      {/* Botão de alternar em vez de caixa de 20 px: a linha inteira é o alvo de 44 px. */}
      <button type="button" className="hoje-task" aria-pressed={done} aria-disabled={toggle.isPending || undefined}
        onClick={() => { if (!toggle.isPending) toggle.mutate(done ? "aberta" : "feita"); }}>
        <span className="hoje-task__box" aria-hidden="true">{done && <Glyph name="feito" />}</span>
        <span className="hoje-task__title">{task.title}</span>
        {task.area_name && <AreaChip name={task.area_name} />}
        <span className="hoje-task__meta">{done ? "feita" : meta}</span>
      </button>
      {error && <p className="hoje-task__error" role="alert">{error}</p>}
    </li>
  );
}

export function Tasks({ view, onDone }: { view: TodayView; onDone: (text: string) => void }) {
  const capacity = view.capacity;
  const over = capacity && capacity.saldo_min < 0;
  const fill = capacity && capacity.capacidade_min > 0 ? Math.min(100, (capacity.planejado_min / capacity.capacidade_min) * 100) : 100;
  // Sem tarefa, a manchete já diz e o Anotar está na linha da data: o bloco não tem o que oferecer.
  if (!view.tasks.length) return null;
  return (
    <section className="support__block" aria-labelledby="h-tarefas">
      <h2 id="h-tarefas">Tarefas</h2>
      <ul className="hoje-tasks">{view.tasks.map((task) => <TaskRow key={task.id} task={task} today={view.date} onDone={onDone} />)}</ul>
      {capacity && (
        <div className="hoje-bar">
          {capacity.planejado_min > 0 && <>
            <div className={over ? "hoje-bar__track hoje-bar__track--over" : "hoje-bar__track"} aria-hidden="true">
              <span className="hoje-bar__fill" style={{ width: `${fill}%` }} />
            </div>
            <p className="hoje-bar__text">{barText(view)}</p>
          </>}
          {capacity.tarefas_sem_estimativa > 0 && <p className="hoje-muted">
            {capacity.tarefas_sem_estimativa === 1 ? "1 tarefa sem estimativa ficou fora da conta." : `${capacity.tarefas_sem_estimativa} tarefas sem estimativa ficaram fora da conta.`}</p>}
          <details className="table-view">
            <summary>Como calculamos</summary>
            <p>{formatMinutes(capacity.livre_min)} sem compromisso na janela, menos a margem de {capacity.margem_pct}% ({formatMinutes(capacity.livre_min - capacity.capacidade_min)}). {view.calendar_connected ? "" : "Sem agenda conectada, só a janela do dia conta."}</p>
          </details>
        </div>
      )}
      <ActionLink icon="i-tarefa" to="/tempo/tarefas">Ver todas as tarefas</ActionLink>
    </section>
  );
}

function habitState(habit: Habit, today: string): { text: string; icon: "feito" | "sem-registro" | "pausa"; pressed: boolean } {
  if (habit.paused) return { text: "pausado", icon: "pausa", pressed: false };
  const day = habit.days.find((item) => item.date === today);
  if (day?.result === "feito" || day?.result === "minimo") return { text: day.result === "minimo" ? "mínimo feito" : "feito", icon: "feito", pressed: true };
  return { text: "sem registro", icon: "sem-registro", pressed: false };
}

export function Habits({ today, title = "Hábitos", children }: { today: string; title?: string; children?: ReactNode }) {
  const habits = useHabits();
  const mark = useMark();
  const list = habits.data?.habits.filter((habit) => !habit.archived) ?? [];
  const none = habits.isSuccess && !list.length;
  return (
    <section className="support__block" aria-labelledby="h-habitos">
      <h2 id="h-habitos" className={none ? "visually-hidden" : undefined}>{title}</h2>
      {habits.isError && <p className="hoje-muted" role="alert">Não foi possível carregar os hábitos.</p>}
      {none && <ActionLink icon="i-habito" to="/tempo/habitos">Criar um hábito</ActionLink>}
      {list.length > 0 && (
        <ul className="hoje-habits" aria-label={title}>
          {list.map((habit) => {
            const state = habitState(habit, today);
            return (
              <li key={habit.id}>
                <button type="button" className="hoje-habit" aria-pressed={state.pressed} disabled={habit.paused}
                  onClick={() => { if (!mark.isPending) mark.mutate({ habit, date: today, mark: state.pressed ? null : "feito" }); }}>
                  <span className="hoje-habit__name">{habit.name}</span>
                  <span className="hoje-habit__state"><Glyph name={state.icon} />{state.text}
                    {!habit.paused && <><span className="visually-hidden">, força </span><span aria-hidden="true"> · </span>{percent(habit.strength)}</>}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {mark.isError && <p className="hoje-muted" role="alert">A marca não foi gravada. Tente de novo.</p>}
      {children}
    </section>
  );
}

/** Livre de verdade (D-13) e quanto cabe por dia (C-10); sem conta corrente, nada aparece. */
export function FreeLine({ free }: { free: TodayView["free_today"] }) {
  if (!free) return null;
  const perDay = perDayText(free);
  return (
    <div className="hoje-row">
      <span className="hoje-row__name tabular-nums">{perDay ?? freeText(free)}
        {perDay && <span className="hoje-row__sub">{freeText(free)}</span>}</span>
    </div>
  );
}

export function Money({ view }: { view: TodayView }) {
  const none = !view.free_today && !view.invoices.length;
  return (
    <section className="support__block" aria-labelledby="h-dinheiro">
      <h2 id="h-dinheiro" className={none ? "visually-hidden" : undefined}>Dinheiro</h2>
      <FreeLine free={view.free_today} />
      {view.invoices.map((invoice) => (
        <div className="hoje-row" key={invoice.id}>
          <span className="hoje-row__name">Fatura do {invoice.account_name}<span className="hoje-row__sub"><Glyph name="fatura" />{invoiceText(invoice, view.date)}</span></span>
          {invoice.total_cents > 0 && <span className="hoje-row__value">{money(invoice.total_cents)}</span>}
        </div>
      ))}
      <ActionLink icon="i-mes" to={`/mes/${view.date.slice(0, 7)}`}>Ver o mês</ActionLink>
    </section>
  );
}
