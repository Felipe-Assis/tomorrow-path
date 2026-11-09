// Metas, lista (WP 3.7; draft metas.html; N1 §3.7; V§6 6.4). Pergunta: minhas metas cabem juntas?
// Manchete com o veredito, palco com as horas por semana, um próximo passo e as metas por área.
import { useRef, useState, type ReactNode } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { patchJson } from "../../api/client";
import { useSettings } from "../../api/settings";
import ActionLink from "../../components/ActionLink";
import Button, { ButtonLink } from "../../components/Button";
import EmptyState from "../../components/EmptyState";
import ErrorState from "../../components/ErrorState";
import PageHeader from "../../components/PageHeader";
import { goalKeys, lastEvent, useAreas, useGoals, useHistories, usePaces, useWeekFit } from "./api";
import Capacity, { type CapacityItem } from "./Capacity";
import DocTitle from "./DocTitle";
import GoalForm from "./GoalForm";
import GoalRow from "./GoalRow";
import { GoalIcon, areaIcon } from "./icons";
import { goalRoom, moneyPill } from "./pills";
import {
  adjustment, areaSlug, civilToday, hours, money, shortDate, status, summaryHeadline, weeklyMinutes, weeksText,
  type Adjustment, type Area, type Goal,
} from "./model";
import "./Kit.css";
import "./Metas.css";
import useNarrow from "./useNarrow";

interface Applied extends Adjustment { revision: number; previous: number | null }

export default function Metas() {
  const today = civilToday();
  const narrow = useNarrow();
  const client = useQueryClient();
  const areas = useAreas();
  const goals = useGoals();
  const settings = useSettings();
  const all = goals.data ?? [];
  const active = all.filter((goal) => goal.state === "ativa");
  const closed = all.filter((goal) => goal.state === "concluida" || goal.state === "desisti");
  const paces = usePaces(all, today);
  const histories = useHistories(all.filter((goal) => goal.state !== "ativa"));
  const fit = useWeekFit(active[0], today);
  const [formOpen, setFormOpen] = useState(false);
  const [applied, setApplied] = useState<Applied | null>(null);
  const [kept, setKept] = useState(false);
  const nextTitle = useRef<HTMLHeadingElement>(null);
  const newGoal = useRef<HTMLButtonElement>(null);

  const change = useMutation({
    mutationFn: ({ goal, effort, revision }: { goal: Goal | Applied["goal"]; effort: number | null; revision: number }) =>
      patchJson<Goal>(`/api/goals/${goal.id}`, { expected_revision: revision, effort_minutes: effort }),
    onSettled: () => client.invalidateQueries({ queryKey: goalKeys.all }),
  });

  const focusNext = () => requestAnimationFrame(() => nextTitle.current?.focus());
  const areaById = new Map((areas.data ?? []).map((area) => [area.id, area]));
  const paceById = new Map(all.map((goal, index) => [goal.id, paces[index]?.data?.pace]));
  const sinceById = new Map(all.filter((goal) => goal.state !== "ativa").map((goal, index) => {
    const at = lastEvent(histories[index]?.data, goal.state);
    return [goal.id, at ? shortDate(civilToday(new Date(at)), today) : undefined];
  }));
  const reserveId = settings.data?.reserve_goal_id ?? null;

  if (goals.isPending) {
    return <><DocTitle text="Metas" /><PageHeader kicker="Metas" title="Metas" /><p className="muted" role="status">Carregando as metas…</p></>;
  }
  if (goals.isError && !goals.data) {
    return (
      <>
        <DocTitle text="Metas" />
        <PageHeader kicker="Metas" title="Metas" />
        <ErrorState title="Não foi possível carregar as metas" onRetry={() => void goals.refetch()}>
          Nada foi perdido. Tente de novo em alguns segundos.
        </ErrorState>
      </>
    );
  }
  const areasLink = <p><ActionLink icon="i-area" to="/metas/areas">Ajustar as áreas da vida</ActionLink></p>;
  const form = <GoalForm open={formOpen} areas={areas.data ?? []} onClose={() => setFormOpen(false)} />;
  if (!all.length) {
    return (
      <>
        <DocTitle text="Nenhuma meta ainda." />
        <PageHeader kicker="Metas" title="Nenhuma meta ainda." />
        <EmptyState art="03-metas-sem-meta" title="Comece por uma meta" action={{ label: "Criar uma meta", onClick: () => setFormOpen(true) }}>
          Uma meta mostra o percurso até a data e se cabe no seu tempo e no seu dinheiro.
        </EmptyState>
        {areasLink}
        {form}
      </>
    );
  }

  const week = fit.data?.weeks[0];
  const month = fit.data?.months.find((item) => item.month === today.slice(0, 7)) ?? fit.data?.months[0];
  const asked = active.some((goal) => weeklyMinutes(goal) === null) ? null : active.reduce((sum, goal) => sum + weeklyMinutes(goal)!, 0);
  const free = week?.available_minutes != null && week.demand_minutes != null && asked !== null
    ? week.available_minutes - (week.demand_minutes - asked)
    : null;
  const contributions = active.some((goal) => goal.contribution_cents == null) ? null : active.reduce((sum, goal) => sum + goal.contribution_cents!, 0);
  const suggestion = week?.status === "nao_cabe" ? adjustment(active, week.missing_minutes ?? 0, week.goal_task_minutes, week.goal_effort_minutes) : null;
  const headline = active.length
    ? summaryHeadline({
      time: week?.status ?? "dados_insuficientes", missingMinutes: week?.missing_minutes ?? null,
      money: month?.status ?? "dados_insuficientes", missingCents: month?.missing_cents ?? null, adjusted: !!applied,
    })
    : "Nenhuma meta ativa agora.";
  const items: CapacityItem[] = active
    .map((goal) => {
      const slug = areaSlug(areaById.get(goal.area_id)?.name ?? "");
      const room = goalRoom(goal);
      return { goal, area: areaById.get(goal.area_id)?.name ?? "", slug, minutes: weeklyMinutes(goal) ?? 0, room: room === "lista" ? null : room };
    })
    .filter((item) => item.minutes > 0);

  let next: { title: string; meta: ReactNode; actions: ReactNode };
  const noHours = week?.missing.includes("goal_time_cost") ? active.find((goal) => weeklyMinutes(goal) === null) : undefined;
  if (applied && week?.status === "cabe") {
    next = {
      title: "Agora tudo cabe",
      meta: `${applied.goal.title} ficou com ${hours(applied.to)} por semana${applied.weeksAfter ? ` e leva ${weeksText(applied.weeksAfter)} em vez de ${applied.weeksBefore}` : ""}.`,
      actions: <>
        <ButtonLink to="/semana">Ver a semana</ButtonLink>
        <Button variant="ghost" disabled={change.isPending} onClick={() => change.mutate(
          { goal: applied.goal, effort: applied.previous, revision: applied.revision },
          { onSuccess: () => { setApplied(null); focusNext(); } },
        )}>Desfazer o ajuste</Button>
      </>,
    };
  } else if (week?.status === "nao_cabe") {
    const gap = hours(week.missing_minutes ?? 0);
    next = suggestion && !kept
      ? {
        title: `Faltam ${gap} por semana`,
        meta: `Com ${hours(suggestion.to)} para ${suggestion.goal.title}, tudo cabe.${suggestion.weeksAfter ? ` A meta leva ${weeksText(suggestion.weeksAfter)} em vez de ${suggestion.weeksBefore}.` : ""}`,
        actions: <>
          <Button variant="primary" disabled={change.isPending} onClick={() => {
            const goal = active.find((item) => item.id === suggestion.goal.id)!;
            change.mutate({ goal, effort: suggestion.effortMinutes, revision: goal.revision }, {
              onSuccess: (saved) => { setApplied({ ...suggestion, revision: saved.revision, previous: goal.effort_minutes ?? null }); focusNext(); },
            });
          }}>Ajustar {gap}</Button>
          <Button variant="ghost" onClick={() => { setKept(true); focusNext(); }}>Manter assim</Button>
        </>,
      }
      : {
        title: `Faltam ${gap} por semana`,
        meta: kept ? "As metas seguem como estão. Pausar ou diminuir uma delas resolve." : "Diminua as horas de uma meta ou pause uma delas.",
        actions: <a className="button button--secondary" href="#metas-por-area">Ver as metas</a>,
      };
  } else if (week?.missing.includes("calendar_capacity")) {
    next = {
      title: "Faltam os horários do dia",
      meta: "Com a janela de cada dia em Ajustes, a conta compara as horas pedidas com as livres.",
      actions: <ButtonLink variant="primary" to="/ajustes#horarios">Abrir os horários</ButtonLink>,
    };
  } else if (noHours) {
    next = {
      title: `${noHours.title} está sem horas por semana`,
      meta: "Sem essa estimativa, a conta do tempo fica em aberto. Zero também vale.",
      actions: <ButtonLink variant="primary" to={`/metas/${noHours.id}`}>Abrir a meta</ButtonLink>,
    };
  } else if (week?.missing.includes("task_estimate")) {
    next = {
      title: "Há tarefas da semana sem estimativa",
      meta: "As tarefas também usam as horas livres. Com a estimativa de cada uma, a conta fecha.",
      actions: <ButtonLink variant="primary" to="/tempo/tarefas">Ver as tarefas</ButtonLink>,
    };
  } else if (month?.status === "nao_cabe") {
    next = {
      title: `Faltam ${money(month.missing_cents ?? 0)} por mês`,
      meta: contributions === null ? "Falta informar o custo mensal de uma ou mais metas." : `As metas pedem ${money(contributions)} por mês. Diminua o valor de uma delas ou pause uma.`,
      actions: <a className="button button--secondary" href="#metas-por-area">Ver as metas</a>,
    };
  } else if (week?.status === "cabe") {
    next = {
      title: month?.status === "cabe" ? "Tudo cabe nesta semana" : "O tempo cabe nesta semana",
      meta: asked === null || free === null ? "Falta estimar o tempo de uma ou mais metas." : `As metas pedem ${hours(asked)} de ${hours(free)} livres.${month?.status === "cabe" ? "" : " Falta informar o custo das metas ou a previsão do mês."}`,
      actions: <ButtonLink to="/semana">Ver a semana</ButtonLink>,
    };
  } else {
    next = {
      title: active.length ? "A conta ainda não fecha" : "Nenhuma meta ativa",
      meta: active.length ? "Falta dado para comparar as metas com o tempo e o dinheiro." : "Retome uma meta pausada ou crie uma nova.",
      actions: <Button variant="primary" onClick={() => setFormOpen(true)}>Criar uma meta</Button>,
    };
  }

  const groups = (areas.data ?? [])
    .map((area) => ({ area, goals: all.filter((goal) => goal.area_id === area.id && (goal.state === "ativa" || goal.state === "pausada")) }))
    .filter((group) => group.goals.length);
  const orphans = all.filter((goal) => (goal.state === "ativa" || goal.state === "pausada") && !areaById.has(goal.area_id));
  if (orphans.length) groups.push({ area: { id: 0, name: "Sem área", position: 999, archived: false, revision: 0 } as Area, goals: orphans });

  const nextStep = (
    <section className="next-step" aria-labelledby="next-titulo">
        <div className="next-step__body">
          <h2 className="next-step__title" id="next-titulo" ref={nextTitle} tabIndex={-1}>{next.title}</h2>
          <p className="next-step__meta">{next.meta}</p>
          {change.isError && <p className="next-step__meta" role="alert">Não foi possível mudar a meta. Ela mudou em outra aba ou o servidor não respondeu; recarregue e tente de novo.</p>}
        </div>
        <div className="next-step__actions">{next.actions}</div>
      </section>
  );

  return (
    <>
      <DocTitle text={headline} />
      <PageHeader
        long
        kicker={<span><b>Metas</b> · <span className="tabular-nums">{active.length}</span> {active.length === 1 ? "ativa" : "ativas"}</span>}
        title={headline}
        sub={asked === null ? "Falta estimar o tempo de uma ou mais metas." : asked > 0 ? <>
          <span className="nowrap">Pedem <b>{hours(asked)}</b> por semana</span>
          {free !== null && <> · <span className="nowrap"><b>{hours(Math.max(free, 0))}</b> livres para metas</span></>}
        </> : undefined}
      />
      {goals.isError && <p className="notice" role="status">Não foi possível atualizar. Mostrando a última leitura.</p>}
      {narrow && nextStep}
      {active.length > 0 && (
        <section className="stage goals-stage" aria-labelledby="cap-titulo">
          <h2 className="visually-hidden" id="cap-titulo">Horas por semana que cada meta pede</h2>
          <div className="stage__frame">
            {fit.isPending ? <p className="muted" role="status">Fazendo a conta da semana…</p>
              : fit.isError ? <p role="alert">Não foi possível fazer a conta da semana. <Button variant="ghost" onClick={() => void fit.refetch()}>Tentar de novo</Button></p>
                : items.length ? <>
                  <p className="visually-hidden">
                    {`${asked === null ? "Tempo informado (parcial)" : `As metas pedem ${hours(asked)} por semana`}: ${items.map((item) => `${item.goal.title} ${hours(item.minutes)}`).join(", ")}.`}
                    {free !== null ? ` Livres para metas, ${hours(Math.max(free, 0))}.` : " As horas livres dependem dos horários do dia."}
                  </p>
                  {asked === null && <p className="muted">Tempo informado (parcial). Falta estimar uma ou mais metas.</p>}
                  <Capacity items={items} free={free === null ? null : Math.max(free, 0)} />
                </> : <p className="muted">{asked === null ? "Falta estimar o tempo das metas." : "Nenhuma meta ativa pede horas por semana."}</p>}
          </div>
          <div className="stage__foot">
            {moneyPill(month)}
            <p className="cap-money">
              {contributions === null ? "Falta informar o custo mensal de uma ou mais metas." : contributions === 0 ? "Nenhuma meta pede dinheiro por mês." : <>Pedem <b>{money(contributions)}</b> por mês.</>}
              {contributions !== null && month?.remaining_cents != null && <> A sobra prevista do mês é <b>{money(month.remaining_cents + contributions)}</b>.</>}
            </p>
            {week && week.available_minutes !== null && !fit.data?.calendar_coverage && (
              <p className="cap-note">Horas livres pelos horários de Ajustes, sem a agenda do Google.</p>
            )}
            <details className="table-view cap-table">
              <summary>Ver em tabela</summary>
              <div className="table-scroll">
                <table>
                  <caption className="visually-hidden">Quanto cada meta ativa pede</caption>
                  <thead><tr><th scope="col">Meta</th><th scope="col">Área</th><th scope="col" className="num">Por semana</th><th scope="col" className="num">Por mês</th></tr></thead>
                  <tbody>
                    {active.map((goal) => {
                      const weekly = weeklyMinutes(goal);
                      return (
                        <tr key={goal.id}>
                          <th scope="row">{goal.title}</th>
                          <td>{areaById.get(goal.area_id)?.name ?? "Sem área"}</td>
                          <td className="num">{weekly === null ? "sem estimativa" : hours(weekly)}</td>
                          <td className="num">{goal.contribution_cents == null ? "não informado" : money(goal.contribution_cents)}</td>
                        </tr>
                      );
                    })}
                    <tr>
                      <th scope="row">Total</th><td />
                      <td className="num">{asked === null ? "sem estimativa" : hours(asked)}{free !== null ? ` (livres: ${hours(Math.max(free, 0))})` : ""}</td>
                      <td className="num">{contributions === null ? "não informado" : money(contributions)}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </details>
          </div>
        </section>
      )}
      {!narrow && nextStep}
      <div className="areas" id="metas-por-area">
        {groups.map(({ area, goals: list }) => {
          const slug = areaSlug(area.name);
          return (
            <section key={area.id} aria-labelledby={`area-${area.id}`} data-cat={slug ?? undefined}>
              <div className="area__head">
                <GoalIcon name={areaIcon(slug)} />
                <h2 id={`area-${area.id}`}>{area.archived ? `${area.name} (arquivada)` : area.name}</h2>
                <span className="area__count">{list.length} {list.length === 1 ? "meta" : "metas"}</span>
              </div>
              <ul className="goal-list">
                {list.map((goal) => (
                  <li key={goal.id}>
                    <GoalRow goal={goal} slug={slug} today={today} pace={paceById.get(goal.id)} since={sinceById.get(goal.id)}
                      room={goalRoom(goal)} reserve={goal.id === reserveId} />
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
        <div className="areas__new">
          <Button ref={newGoal} variant="ghost" onClick={() => setFormOpen(true)}><GoalIcon name="mais" />Nova meta</Button>
        </div>
        {areasLink}
        {closed.length > 0 && (
          <details className="done-list">
            <summary>Concluídas e encerradas ({closed.length})</summary>
            <ul>
              {closed.map((goal) => {
                const pill = status({ status: goal.state === "concluida" ? "concluida" : "desisti" }, goal.unit, sinceById.get(goal.id));
                return (
                  <li key={goal.id}>
                    <Link to={`/metas/${goal.id}`}>{goal.title}</Link>
                    <span className={`status-pill status-pill--${pill.tone}`}><GoalIcon name={pill.icon} />{pill.text}</span>
                  </li>
                );
              })}
            </ul>
          </details>
        )}
      </div>
      <p className="footnote">Pausadas, concluídas e encerradas ficam fora da conta. O sono é hábito, não meta.</p>
      {form}
    </>
  );
}
