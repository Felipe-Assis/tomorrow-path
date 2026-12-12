// Metas, detalhe (WP 3.7; draft metas-detalhe.html; N1 §3.8; V§6 6.4). Pergunta: estou no ritmo? Cabe
// no resto da vida? Pausar e desistir ficam visíveis em "Mais ações", sem vermelho (01 Princípio 4).
import { useRef, useState, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";
import { ApiError, patchJson, postJson, request } from "../../api/client";
import type { components } from "../../api/types";
import { useSettings } from "../../api/settings";
import { Icon } from "../../app/Icons";
import Button, { ButtonLink } from "../../components/Button";
import EmptyState from "../../components/EmptyState";
import ErrorState from "../../components/ErrorState";
import PageHeader from "../../components/PageHeader";
import Propostas from "../Propostas";
import { goalKeys, lastEvent, useAreas, useGoal, useGoals, useHistory, useWeekFit } from "./api";
import DocTitle from "./DocTitle";
import GoalForm, { parseNumber } from "./GoalForm";
import { GoalIcon } from "./icons";
import { goalRoom, moneyPill, roomSource, timePill } from "./pills";
import Path from "./Path";
import Sheet, { closeSheet } from "./Sheet";
import {
  adjustment, amountText, civilToday, count, daysBetween, detailHeadline, hours, money, shortDate, unitWord, weeksText,
  weeklyMinutes, weeklyProgress, milestoneReached, type Goal, type GoalFit,
} from "./model";
import "./Kit.css";
import "./Metas.css";
import useNarrow from "./useNarrow";
import { useHabits } from "../Tempo/Habitos/api";
import { percent } from "../Tempo/Habitos/model";
import GoalAllocations from "../Investimentos/GoalAllocation";

type Summary = components["schemas"]["CachedSummary"];
type GoalPatch = components["schemas"]["GoalPatch"];
type Restore = { due_date: Goal["due_date"] } | { state: Goal["state"]; operation_id: string };

export default function Detail() {
  const id = Number(useParams().id);
  const goals = useGoals();
  // A existência vem da lista: meta inexistente vira estado vazio, sem um 404 no console.
  if (!Number.isSafeInteger(id) || id < 1 || (goals.data && !goals.data.some((goal) => goal.id === id))) return <Missing />;
  if (goals.isPending) return <><DocTitle text="Meta" /><PageHeader kicker={<Link to="/metas">Metas</Link>} title="Meta" /><p className="muted" role="status">Carregando a meta…</p></>;
  return <GoalDetailView key={id} id={id} />;
}

function Missing() {
  return (
    <>
      <DocTitle text="Esta meta não existe." />
      <PageHeader kicker={<Link to="/metas">Metas</Link>} title="Esta meta não existe." />
      <EmptyState art="03-metas-sem-meta" title="Nenhuma meta neste endereço" action={{ label: "Ver as metas", to: "/metas" }}>
        Ela pode ter sido apagada, ou o endereço está incompleto.
      </EmptyState>
    </>
  );
}

function GoalDetailView({ id }: { id: number }) {
  const today = civilToday();
  const narrow = useNarrow();
  const client = useQueryClient();
  const goal = useGoal(id);
  const areas = useAreas();
  const goals = useGoals();
  const history = useHistory(id);
  const settings = useSettings();
  const pace = useQuery({
    queryKey: goalKeys.fit(id, today, today),
    queryFn: () => request<GoalFit>(`/api/goals/${id}/fit?from=${today}&to=${today}`),
  });
  const active = (goals.data ?? []).filter((item) => item.state === "ativa");
  const week = useWeekFit(active[0], today);
  const room = goal.data ? goalRoom(goal.data) : null;
  const summary = useQuery({
    queryKey: ["rooms", "summary", room],
    queryFn: () => request<Summary>(`/api/rooms/${room === "gaming-room" ? "gaming" : "reading"}/summary`),
    enabled: room === "reading-room" || room === "gaming-room",
  });
  const [editing, setEditing] = useState(false);
  const [recording, setRecording] = useState(false);
  const [undo, setUndo] = useState<{ text: string; restore: Restore; revision: number } | null>(null);
  const nextTitle = useRef<HTMLHeadingElement>(null);
  const sourceTitle = useRef<HTMLHeadingElement>(null);
  const habits = useHabits();
  // Ligar à sala (WP 3.6): o vínculo tira a contagem do cache, e uma consulta não forçada completa.
  const linkRoom = useMutation({
    mutationFn: async (target: NonNullable<ReturnType<typeof roomSource>> & { year: number }) => {
      await postJson(`/api/goals/${id}/links`, { kind: "resumo_sala", room: target.room, measure: target.measure, role: "progresso" });
      await postJson(`/api/rooms/${target.room}/refresh?year=${target.year}`).catch(() => null);
    },
    onSuccess: () => requestAnimationFrame(() => sourceTitle.current?.focus()),
    onSettled: () => Promise.all([client.invalidateQueries({ queryKey: goalKeys.all }), client.invalidateQueries({ queryKey: ["rooms"] })]),
  });
  const more = useRef<HTMLDetailsElement>(null);

  const change = useMutation({
    mutationFn: (body: GoalPatch) => patchJson<Goal>(`/api/goals/${id}`, body),
    onSettled: () => client.invalidateQueries({ queryKey: goalKeys.all }),
  });

  if (goal.isPending) return <><DocTitle text="Meta" /><PageHeader kicker={<Link to="/metas">Metas</Link>} title="Meta" /><p className="muted" role="status">Carregando a meta…</p></>;
  if (goal.isError && goal.error instanceof ApiError && goal.error.status === 404) return <Missing />;
  if (goal.isError || !goal.data) {
    return (
      <>
        <DocTitle text="Meta" />
        <PageHeader kicker={<Link to="/metas">Metas</Link>} title="Meta" />
        <ErrorState title="Não foi possível carregar a meta" onRetry={() => void goal.refetch()}>Nada foi perdido. Tente de novo em alguns segundos.</ErrorState>
      </>
    );
  }
  const data = goal.data;
  const area = areas.data?.find((item) => item.id === data.area_id);
  const result = pace.data?.pace;
  const current = result?.current != null ? Number(result.current) : data.current_progress?.value != null ? Number(data.current_progress.value) : null;
  const remaining = current === null ? null : Math.max(0, Number(data.target) - current);
  const weeksLeft = data.due_date ? Math.max(0, Math.ceil(daysBetween(today, data.due_date) / 7)) : null;
  const behind = result?.difference != null ? Math.ceil(Math.abs(Number(result.difference))) : 0;
  const behindText = `${data.unit === "BRL" ? money(behind) : behind}${unitWord(data.unit, behind) ? ` ${unitWord(data.unit, behind)}` : ""}`;
  const status = data.state !== "ativa" ? data.state : !data.due_date ? "sem_ritmo" : result?.status ?? "dados_insuficientes";
  const title = remaining === null
    ? data.state === "ativa" ? "Ainda sem registro de progresso." : detailHeadline({ status, remaining: data.target, unit: data.unit, weeksLeft: null })
    : detailHeadline({ status, remaining: String(remaining), unit: data.unit, weeksLeft, behind: behindText });
  const weekly = weeklyMinutes(data);
  const weekFit = week.data?.weeks[0];
  const month = week.data?.months.find((item) => item.month === today.slice(0, 7)) ?? week.data?.months[0];
  const since = (state: string) => {
    const at = lastEvent(history.data, state);
    return at ? shortDate(civilToday(new Date(at)), today) : null;
  };
  const observations = (history.data?.observations ?? [])
    .filter((item) => item.source === data.progress_source && item.value !== null)
    .map((item) => ({ at: civilToday(new Date(item.observed_at)), value: Number(item.value) }));
  const reserve = settings.data?.reserve_goal_id === data.id;
  const roomLink = data.links.find(link => link.kind === "resumo_sala" && link.role === "progresso");
  const now = room !== "reading-room" || roomLink?.room_reader === String(summary.data?.reader_id)
    ? summary.data?.payload?.now[0] : undefined;
  const habitLinks = data.links.filter((link) => link.kind === "habito");
  const startYear = Number(data.start_date.slice(0, 4));
  const countable = roomSource(data.unit);
  const canLinkRoom = data.progress_source === "manual" && data.state === "ativa" && countable !== null
    && (!data.due_date || Number(data.due_date.slice(0, 4)) === startYear);
  const focusNext = () => requestAnimationFrame(() => nextTitle.current?.focus());
  const focusMore = () => requestAnimationFrame(() => more.current?.querySelector("summary")?.focus());
  const offerUndo = (text: string, restore: Restore, revision: number) => {
    setUndo({ text, restore, revision });
    focusMore();
  };
  // O operation_id do desfazer nasce com a oferta: repetir depois de uma falha de rede não cria
  // um segundo evento de estado se o primeiro envio chegou ao servidor.
  const setState = (state: Goal["state"], text: string) => change.mutate(
    { expected_revision: data.revision, state, operation_id: crypto.randomUUID() },
    { onSuccess: (saved) => offerUndo(text, { state: data.state, operation_id: crypto.randomUUID() }, saved.revision) },
  );

  let next: { title: string; meta: ReactNode; actions: ReactNode };
  const suggestion = weekFit?.status === "nao_cabe" ? adjustment(active, weekFit.missing_minutes ?? 0, weekFit.goal_task_minutes, weekFit.goal_effort_minutes) : null;
  if (data.state === "pausada") {
    next = {
      title: `Pausada${since("pausada") ? ` desde ${since("pausada")}` : ""}`,
      meta: "Pausada, ela fica fora da conta do tempo e do dinheiro. O que já foi feito continua aqui.",
      actions: <Button variant="primary" disabled={change.isPending} onClick={() => setState("ativa", "Meta retomada.")}>Retomar a meta</Button>,
    };
  } else if (data.state !== "ativa") {
    next = {
      title: data.state === "concluida" ? `Concluída${since("concluida") ? ` em ${since("concluida")}` : ""}` : `Encerrada${since("desisti") ? ` em ${since("desisti")}` : ""}`,
      meta: "Ela fica no histórico e fora da conta das metas ativas.",
      actions: <ButtonLink to="/metas">Ver as metas</ButtonLink>,
    };
  } else if (weekFit?.status === "nao_cabe" && suggestion?.goal.id === data.id) {
    const gap = hours(weekFit.missing_minutes ?? 0);
    next = {
      title: `Faltam ${gap} por semana para todas as metas`,
      meta: suggestion
        ? `Tirar ${gap} de ${suggestion.goal.title} resolve.${suggestion.weeksAfter ? ` A meta leva ${weeksText(suggestion.weeksAfter)} em vez de ${suggestion.weeksBefore}.` : ""}`
        : "Diminua as horas de uma meta ou pause uma delas.",
      actions: suggestion
        ? <Button variant="primary" disabled={change.isPending} onClick={() => {
          change.mutate({ expected_revision: data.revision, effort_minutes: suggestion.effortMinutes }, { onSuccess: focusNext });
        }}>Ajustar {gap}</Button>
        : <ButtonLink to="/metas">Ver as metas</ButtonLink>,
    };
  } else if (weekFit?.missing.includes("calendar_capacity")) {
    next = {
      title: "Faltam os horários do dia",
      meta: "Com a janela de cada dia em Ajustes, a conta compara as horas pedidas com as livres.",
      actions: <ButtonLink variant="primary" to="/ajustes/horarios">Abrir os horários</ButtonLink>,
    };
  } else if (data.progress_source === "manual") {
    next = {
      title: "Registre o progresso quando avançar",
      meta: `Hoje: ${count(current === null ? null : String(current), data.target, data.unit)}.`,
      actions: <Button variant="primary" onClick={() => setRecording(true)}>Registrar o progresso</Button>,
    };
  } else {
    next = {
      title: weekFit?.status === "cabe" ? "Cabe nesta semana" : "A conta da semana ainda não fecha",
      meta: weekFit?.status === "cabe" ? `As metas ativas pedem ${hours(weekFit.demand_minutes ?? 0)} de ${hours(weekFit.available_minutes ?? 0)} livres.` : "Falta dado de outra meta ou de tarefas da semana.",
      actions: <ButtonLink to="/metas">Ver as metas</ButtonLink>,
    };
  }

  const nextStep = data.state === "ativa" && data.progress_source !== "manual" && weekFit?.status === "nao_cabe" && suggestion?.goal.id !== data.id ? null : (
    <section className="next-step" aria-labelledby="next-titulo">
        <div className="next-step__body">
          <h2 className="next-step__title" id="next-titulo" ref={nextTitle} tabIndex={-1}>{next.title}</h2>
          <p className="next-step__meta">{next.meta}</p>
        </div>
        <div className="next-step__actions">{next.actions}</div>
      </section>
  );

  const source = data.progress_source === "sala"
    ? <><span className="room-dot" data-room={room ?? undefined} aria-hidden="true" />{room === "gaming-room" ? "Gaming Room" : "Reading Room"}</>
    : data.progress_source === "carteira" ? <>Investimentos · <Link to="/dinheiro/investimentos">Ver os investimentos</Link></>
      : data.progress_source === "lista" ? "Lista ligada" : "Você registra";

  return (
    <>
      <DocTitle text={title} />
      <PageHeader
        long
        kicker={<span><Link to="/metas">Metas</Link> · {area?.name ?? "Sem área"} · {data.title}</span>}
        title={title}
        sub={<>
          <span className="nowrap">{count(current === null ? null : String(current), data.target, data.unit)}</span>
          {" · "}<span className="nowrap">{data.due_date ? `até ${shortDate(data.due_date, today)}` : "sem prazo"}</span>
          {weekly ? <>{" · "}<span className="nowrap">cerca de <b>{hours(weekly)}</b> por semana</span></> : null}
        </>}
      />
      {!data.due_date && data.state === "ativa" && <p className="status-pill status-pill--neutral"><GoalIcon name="circulo" />{weeklyProgress(data, today, history.data?.observations)}</p>}
      {(goal.isError || pace.isError) && <p className="notice" role="status">Não foi possível atualizar. Mostrando a última leitura.</p>}
      {narrow && nextStep}
      {weekFit?.status === "nao_cabe" && suggestion?.goal.id !== data.id && <p className="muted">Falta tempo para as metas desta semana. <Link to="/metas">Ver em Metas</Link></p>}
      <section className="stage" aria-labelledby="caminho-titulo">
        <h2 className="visually-hidden" id="caminho-titulo">Percurso da meta</h2>
        <p className="visually-hidden">
          {`${count(current === null ? null : String(current), data.target, data.unit)}`}
          {data.due_date && result?.expected != null && data.state === "ativa" ? `, esperado hoje ${amountText(String(Math.round(Number(result.expected) * 10) / 10), data.unit)}` : ""}
          {data.due_date ? `, até ${shortDate(data.due_date, today)}.` : ", sem prazo."}
        </p>
        <Path goal={data} today={today} current={current} expected={data.due_date && result?.expected != null ? Number(result.expected) : null} observations={observations} />
        <div className="stage__foot">
          <ul className="path-key" aria-label="Legenda do percurso">
            <li><i className="path-key__done" />Feito</li>
            <li><i className="path-key__ahead" />Falta</li>
            {data.milestones.length > 0 && <li><i className="path-key__stone" />Etapa</li>}
          </ul>
          <details className="table-view path-table">
            <summary>Percurso em tabela</summary>
            <div className="table-scroll">
              <table>
                <caption className="visually-hidden">{`Etapas e ritmo da meta ${data.title}`}</caption>
                <thead><tr><th scope="col">Ponto</th><th scope="col" className="num">Valor</th><th scope="col">Data</th></tr></thead>
                <tbody>
                  <tr><th scope="row">Início</th><td className="num">{amountText(data.initial_value, data.unit)}</td><td>{shortDate(data.start_date, today)}</td></tr>
                  {data.milestones.map((stone) => (
                    <tr key={stone.id}><th scope="row">{`Etapa: ${stone.title}`}</th><td className="num">{stone.target == null ? "—" : amountText(String(stone.target), data.unit)}</td>
                      <td>{stone.done_at ? `feita em ${shortDate(civilToday(new Date(stone.done_at)), today)}` : milestoneReached(stone, current) ? "alcançada, sem data registrada" : stone.due_date ? `até ${shortDate(stone.due_date, today)}` : "sem data"}</td></tr>
                  ))}
                  <tr><th scope="row">Hoje</th>
                    <td className="num">{current === null ? "sem registro" : amountText(String(current), data.unit)}
                      {data.due_date && result?.expected != null && data.state === "ativa" ? ` (esperado ${amountText(String(Math.round(Number(result.expected) * 10) / 10), data.unit)})` : ""}</td>
                    <td>{shortDate(today, today)}</td></tr>
                  <tr><th scope="row">Horizonte</th><td className="num">{amountText(data.target, data.unit)}</td><td>{data.due_date ? shortDate(data.due_date, today) : "sem prazo"}</td></tr>
                </tbody>
              </table>
            </div>
          </details>
        </div>
      </section>
      {!narrow && nextStep}
      <Propostas kind="partes_da_meta" goalId={id} />
      <div className="apoio">
        {now && (
          <section className="apoio__item reading-now" aria-labelledby="agora">
            <h2 id="agora">{room === "gaming-room" ? "Jogando agora" : "Lendo agora"}</h2>
            <div className="reading-now__row" data-room={room ?? undefined}>
              <span className="room-cover room-cover--plate" aria-hidden="true" />
              <p><b>{now.title}</b><br />{nowText(now)}{room === "gaming-room" ? ", pelo Gaming Room" : ", pelo Reading Room"}</p>
            </div>
          </section>
        )}
        <section className="apoio__item" aria-labelledby="pede">
          <h2 id="pede">Quanto pede</h2>
          <dl className="asks">
            <div><dt>Tempo</dt><dd>{weekly === null ? <small>sem estimativa</small> : <>{hours(weekly)} <small>por semana</small></>}</dd></div>
            <div><dt>Dinheiro</dt><dd>{data.contribution_cents == null ? <small>não informado</small> : <>{money(data.contribution_cents)} <small>por mês</small></>}</dd></div>
          </dl>
          {data.state === "ativa" && <ul className="fits"><li>{timePill(weekFit)}</li><li>{moneyPill(month)}</li></ul>}
          {data.state === "ativa" && weekFit?.demand_minutes != null && (
            <details className="table-view more-calc">
              <summary>Ver a conta</summary>
              <p>{`Somadas, as metas ativas pedem ${hours(weekFit.demand_minutes)} por semana`}{weekFit.available_minutes != null ? `, e há ${hours(weekFit.available_minutes)} livres pelos horários de Ajustes, sem a agenda do Google.` : "."}</p>
              {month?.remaining_cents != null && <p>{`Depois das metas, a previsão do mês deixa ${money(month.remaining_cents)}.`}</p>}
            </details>
          )}
        </section>
        <section className="apoio__item" aria-labelledby="vem">
          <h2 id="vem" ref={sourceTitle} tabIndex={-1}>De onde vem</h2>
          <dl className="rows">
            <div><dt>Contagem</dt><dd>{source}</dd></div>
            {habitLinks.map((link) => {
              const habit = habits.data?.habits.find((item) => item.id === link.habit_id);
              return <div key={link.id}><dt>Hábito ligado</dt><dd>{habit ? `${habit.name}, ${habit.paused ? "pausado" : `força ${percent(habit.strength)}`}` : habits.isPending ? "carregando…" : "hábito indisponível"}</dd></div>;
            })}
            {reserve && <div><dt>Reserva de emergência</dt><dd>a meta conta o guardado</dd></div>}
            <div><dt>Conta como no ritmo</dt><dd>{Number(data.tolerance) ? `até ${amountText(data.tolerance, data.unit)} ${unitWord(data.unit, Number(data.tolerance))} para cada lado`.trim() : "só no valor esperado"}</dd></div>
            <div><dt>Começou</dt><dd>{shortDate(data.start_date, today)}</dd></div>
          </dl>
          {data.unit === "BRL" && <GoalAllocations goalId={data.id} canLink={data.state === "ativa" || data.state === "pausada"} />}
          {canLinkRoom && countable && (
            <Button variant="ghost" aria-disabled={linkRoom.isPending || undefined}
              onClick={() => { if (!linkRoom.isPending) linkRoom.mutate({ ...countable, year: startYear }); }}>
              Contar pelo {countable.name}
            </Button>
          )}
          {linkRoom.isError && <p className="muted" role="alert">Não foi possível ligar a meta ao {countable?.name ?? "resumo da sala"}. Tente de novo.</p>}
          {data.progress_source === "manual" && data.state === "ativa" && next.title !== "Registre o progresso quando avançar" && (
            <Button variant="ghost" onClick={() => setRecording(true)}>Registrar o progresso</Button>
          )}
        </section>
        {data.milestones.length > 0 && (
          <section className="apoio__item marks" aria-labelledby="etapas">
            <h2 id="etapas">Etapas</h2>
            <ol>
              {data.milestones.map((stone) => (
                <li key={stone.id}>
                  <GoalIcon name={milestoneReached(stone, current) ? "concluido" : "circulo"} />
                  <span>{stone.title}</span>
                  <span className="muted">{stone.done_at ? shortDate(civilToday(new Date(stone.done_at)), today) : milestoneReached(stone, current) ? "Alcançada" : stone.due_date ? `até ${shortDate(stone.due_date, today)}` : ""}</span>
                </li>
              ))}
            </ol>
          </section>
        )}
      </div>
      <div className="goal-actions">
        <Button onClick={() => setEditing(true)}>Mudar a meta</Button>
        <details className="goal-more" ref={more}>
          <summary>Mais ações</summary>
          <ul>
            {data.due_date && data.state === "ativa" && (
              <li><Button variant="ghost" aria-disabled={change.isPending || undefined} onClick={() => !change.isPending && change.mutate(
                { expected_revision: data.revision, due_date: null },
                { onSuccess: (saved) => offerUndo("Prazo retirado.", { due_date: data.due_date }, saved.revision) },
              )}>Tirar o prazo</Button></li>
            )}
            {data.state === "ativa" && <li><Button variant="ghost" disabled={change.isPending} onClick={() => setState("pausada", "Meta pausada.")}><GoalIcon name="pausa" />Pausar a meta</Button></li>}
            {data.state === "pausada" && <li><Button variant="ghost" disabled={change.isPending} onClick={() => setState("ativa", "Meta retomada.")}><GoalIcon name="andamento" />Retomar a meta</Button></li>}
            {(data.state === "ativa" || data.state === "pausada") && <li><Button variant="ghost" disabled={change.isPending} onClick={() => setState("desisti", "Meta encerrada. Ela fica no histórico.")}><GoalIcon name="desistir" />Desistir da meta</Button></li>}
            {data.state === "desisti" && <li><Button variant="ghost" disabled={change.isPending} onClick={() => setState("ativa", "Meta reaberta.")}>Reabrir a meta</Button></li>}
          </ul>
        </details>
      </div>
      <p className="goal-undo" role="status">
        {undo && undo.revision === data.revision && <>{undo.text} <Button variant="ghost" aria-disabled={change.isPending || undefined} onClick={() => {
          if (change.isPending) return;
          change.mutate({ ...undo.restore, expected_revision: undo.revision }, { onSuccess: () => { setUndo(null); focusMore(); } });
        }}>Desfazer</Button></>}
      </p>
      {change.isError && <p className="notice notice--attention" role="alert"><Icon name="i-erro" />{change.error instanceof ApiError && change.error.status === 409
        ? "Não foi possível mudar a meta. Ela mudou em outra tela. Confira a versão atual."
        : "Não foi possível mudar a meta. Confira os dados antes de tentar de novo."}</p>}
      <GoalForm open={editing} areas={areas.data ?? []} goal={data} onClose={() => setEditing(false)} />
      <Progress open={recording} goal={data} onClose={() => setRecording(false)} />
    </>
  );
}

function nowText(item: NonNullable<Summary["payload"]>["now"][number]): string {
  const measure = (key: string) => item.measures.find((m) => m.key === key)?.value ?? null;
  const progress = measure("progress");
  if (progress !== null) return `${Math.round(Number(progress) * 100)}%`;
  const minutes = measure("playtime");
  return minutes !== null ? hours(Number(minutes)) : "em andamento";
}

function Progress({ open, goal, onClose }: { open: boolean; goal: Goal; onClose: () => void }) {
  const client = useQueryClient();
  const [value, setValue] = useState("");
  const [invalid, setInvalid] = useState(false);
  // Cada fechamento encerra a sessão: a resposta atrasada não fecha a folha aberta de novo.
  const session = useRef(0);
  const save = useMutation({
    mutationFn: ({ amount }: { amount: string; session: number }) => postJson(`/api/goals/${goal.id}/progress`, {
      observed_at: new Date().toISOString(), value: amount, unit: goal.unit, source: "manual", quality: "measured",
      source_key: `manual-${crypto.randomUUID()}`,
    }),
    onSuccess: (_saved, variables) => {
      void client.invalidateQueries({ queryKey: goalKeys.all });
      if (variables.session === session.current) document.getElementById(`progress-${goal.id}`)?.closest("dialog")?.close();
    },
  });
  return (
    <Sheet open={open} title="Registrar o progresso" onClose={() => { session.current += 1; onClose(); setValue(""); setInvalid(false); if (!save.isPending) save.reset(); }} busy={save.isPending} onSubmit={() => {
      const parsed = parseNumber(value, goal.unit);
      if (!parsed) { setInvalid(true); return; }
      save.mutate({ amount: parsed, session: session.current });
    }}>
      <div className="field">
        <label className="field__label" htmlFor={`progress-${goal.id}`}>{goal.unit === "BRL" ? "Quanto tem hoje (R$)" : "Quanto já fez até hoje"}</label>
        <input id={`progress-${goal.id}`} className="field__control" inputMode="decimal" value={value} autoComplete="off" readOnly={save.isPending}
          aria-invalid={invalid || undefined} aria-describedby={invalid ? `progress-${goal.id}-erro` : undefined}
          onChange={(event) => { setValue(event.target.value); setInvalid(false); }} />
        {invalid && <p className="field__error" id={`progress-${goal.id}-erro`}><Icon name="i-erro" />{goal.unit === "BRL" ? "Escreva um valor, como 1.400,50." : "Escreva um número, como 12 ou 1,5."}</p>}
      </div>
      {save.isError && <p className="notice notice--attention" role="alert">Não foi possível registrar. Tente de novo.</p>}
      <div className="sheet__actions">
        <Button variant="primary" type="submit" aria-disabled={save.isPending || undefined}>{save.isPending ? "Registrando…" : "Registrar"}</Button>
        <Button variant="ghost" aria-disabled={save.isPending || undefined} onClick={closeSheet}>Cancelar</Button>
      </div>
    </Sheet>
  );
}
