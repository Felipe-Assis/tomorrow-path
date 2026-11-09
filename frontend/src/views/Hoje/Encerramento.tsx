// Encerramento do dia (F-22; narrativa §3.2; draft hoje-encerramento.html). Amanhã, outro dia ou
// deixar de lado são aplicados de uma vez no servidor (03 §4.2); reabrir devolve as tarefas que
// ninguém mexeu depois e diz quais ficaram como estão (03 §6).
import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { ApiError, request } from "../../api/client";
import Button, { ButtonLink } from "../../components/Button";
import ErrorState from "../../components/ErrorState";
import ActionLink from "../../components/ActionLink";
import PageHeader from "../../components/PageHeader";
import type { components } from "../../api/types";
import { useHabits } from "../Tempo/Habitos/api";
import { isFirstStone, journalKey } from "../Diario/api";
import { AreaChip } from "./Glyph";
import { refreshDay, reopenDay, saveClose, useClose, useNow, useToday, type CloseIn } from "./api";
import { addDays, closeHeadline, formatMinutes, hm, MOODS, shortDate, type CloseOut, type Mood, type TodayTask } from "./model";
import { DateLabel, DayLine, Toast, WeatherChip } from "./parts";
import { AgendaFoot, Loading, StaleNote, eventBlocks, focusHeading, lineLabel, useNarrow } from "./shared";
import { Habits } from "./Support";
import "./Hoje.css";
import "./Encerramento.css";

type Action = "amanha" | "outro" | "largar";
interface Choice { action: Action; date: string }
interface Notice { text: string; reopen?: boolean }

const ACTIONS: [Action, string][] = [["amanha", "Amanhã"], ["outro", "Outro dia"], ["largar", "Deixar de lado"]];
const weekday = new Intl.DateTimeFormat("pt-BR", { weekday: "long", timeZone: "UTC" });

function movedText(close: CloseOut, today: string): string {
  return close.moved.map((item) => item.action === "largar" ? `${item.title} ficou de lado, no histórico.`
    : item.planned_on === addDays(today, 1) ? `${item.title} vai para amanhã.` : `${item.title} vai para ${shortDate(item.planned_on!)}.`).join(" ");
}

function closeToast(close: CloseOut): string {
  const tomorrow = close.moved.filter((item) => item.action === "amanha").length;
  const bits = [];
  if (tomorrow) bits.push(`${tomorrow} ${tomorrow === 1 ? "tarefa" : "tarefas"} para amanhã`);
  close.moved.filter((item) => item.action === "outro").forEach((item) => bits.push(`1 para ${shortDate(item.planned_on!)}`));
  const aside = close.moved.filter((item) => item.action === "largar").length;
  if (aside) bits.push(`${aside} de lado`);
  return bits.length ? `Dia encerrado. ${bits.join(", ")}.` : "Dia encerrado.";
}

function Decision({ task, choice, today, onChange }: { task: TodayTask; choice: Choice; today: string; onChange: (choice: Choice) => void }) {
  const dateId = `quando-${task.id}`;
  const day = new Date(`${choice.date}T12:00:00Z`);
  return (
    <li className="hoje-decision">
      <div className="hoje-decision__head">
        <span className="hoje-decision__title">{task.title}</span>
        {task.area_name && <AreaChip name={task.area_name} />}
        {task.estimate_min && <span className="hoje-muted">{formatMinutes(task.estimate_min)}</span>}
      </div>
      <fieldset className="segmented hoje-decision__choice">
        <legend className="visually-hidden">Destino de “{task.title}”</legend>
        {ACTIONS.map(([action, label]) => (
          <button key={action} type="button" className="segmented__option" aria-pressed={choice.action === action}
            onClick={() => onChange({ ...choice, action })}>{label}</button>
        ))}
      </fieldset>
      {choice.action === "outro" && (
        <div className="hoje-decision__when">
          <label htmlFor={dateId}>Em que dia</label>
          <input className="field__control tabular-nums" id={dateId} type="date" min={addDays(today, 2)} value={choice.date}
            onChange={(event) => onChange({ ...choice, date: event.target.value })} />
          {choice.date && <span className="hoje-muted">{weekday.format(day)}</span>}
        </div>
      )}
    </li>
  );
}

/** Resposta ao gesto de encerrar: a pedra pousa uma vez. O primeiro encerramento da vida ganha a ilustração. */
function StoneLanding({ first }: { first: boolean }) {
  if (first) {
    return (
      <div className="hoje-pedra hoje-pedra--primeira">
        <img src="/ilustracoes/11-primeira-pedra.png" width={501} height={640} alt="" />
      </div>
    );
  }
  return (
    <svg className="hoje-pedra" viewBox="0 0 240 64" aria-hidden="true" focusable="false">
      <path className="hoje-pedra__road" d="M0 48C60 28 130 64 240 42" />
      <path className="hoje-pedra__stone" d="M116 42c-3-8 3-16 16-16s22 7 19 15-9 5-19 5-14 3-16-4z" />
    </svg>
  );
}

function useTomorrowCount(today: string, version: number) {
  return useQuery({
    queryKey: ["time", "tasks", "amanha", today, version],
    queryFn: () => request<components["schemas"]["TaskPage"]>(`/api/time/tasks?planned_on=${addDays(today, 1)}&state=aberta&limit=1`),
  });
}

export default function Encerramento() {
  const client = useQueryClient();
  const navigate = useNavigate();
  const narrow = useNarrow();
  const now = useNow();
  const today = useToday();
  const date = today.data?.date;
  const close = useClose(date);
  const habits = useHabits();
  const [choices, setChoices] = useState<Record<number, Choice>>({});
  const [draft, setDraft] = useState<{ text: string; base: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const writing = useRef(false);
  const [savedAt, setSavedAt] = useState<Date | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [landing, setLanding] = useState<"pedra" | "primeira" | null>(null);
  const closeRun = useRef(0);
  const [error, setError] = useState("");
  const [moodError, setMoodError] = useState("");
  const title = useRef<HTMLHeadingElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const laterButton = useRef<HTMLButtonElement>(null);
  const diaryField = useRef<HTMLTextAreaElement>(null);
  const moodGroup = useRef<HTMLFieldSetElement>(null);
  const data = close.data;
  const remoteDiary = data?.diary ?? "";
  const diary = draft?.text ?? remoteDiary;
  const diaryConflict = !!draft && draft.base !== remoteDiary && draft.text !== remoteDiary;
  const tomorrow = useTomorrowCount(date ?? "", data?.revision ?? 0);
  const heading = data ? closeHeadline(data.open_tasks.length, data.closed_at ?? null) : "Encerramento do dia";
  // A casca dá o título ao chegar; a manchete muda quando o dia carrega e quando encerra (WCAG 2.4.2).
  useEffect(() => { document.title = `${heading} · TomorrowPath`; }, [heading]);

  if (today.isPending || (date && close.isPending)) return <><PageHeader kicker={<b>Encerramento do dia</b>} title="Encerramento do dia" /><Loading label="Carregando o encerramento" /></>;
  if (!date || !data) {
    return (
      <>
        <PageHeader kicker={<b>Encerramento do dia</b>} title="Encerramento do dia" />
        <ErrorState title="Não foi possível abrir o encerramento" onRetry={() => { void today.refetch(); void close.refetch(); }}>
          O servidor local não respondeu. Nada foi mudado nas tarefas.
        </ErrorState>
      </>
    );
  }
  const view = today.data!;
  const closed = data.state === "encerrado";
  const tasks = data.open_tasks;
  const saved = new Map(data.decisions.map((decision) => [decision.task_id, decision]));
  const choiceFor = (task: TodayTask): Choice => choices[task.id] ?? {
    action: saved.get(task.id)?.action ?? "amanha",
    date: saved.get(task.id)?.planned_on ?? addDays(date, 7),
  };
  const decisions = () => tasks.map((task) => {
    const choice = choiceFor(task);
    return { task_id: task.id, expected_revision: task.revision, action: choice.action, planned_on: choice.action === "outro" ? choice.date : null };
  });

  async function put(body: CloseIn, fromMood = false) {
    if (diaryConflict || writing.current) return null;
    writing.current = true;
    setSaving(true);
    setError("");
    setMoodError("");
    try {
      const result = await saveClose(date!, body);
      client.setQueryData(["ritual", "close", date], result);
      // Uma edição feita enquanto o pedido estava em curso continua como rascunho.
      setDraft((current) => current === draft ? null : current ? { ...current, base: result.diary ?? "" } : null);
      void client.invalidateQueries({ queryKey: journalKey });
      return result;
    } catch (failure) {
      // O humor também muda com o dia encerrado: o erro fica junto da escolha e não fala em encerrar.
      if (fromMood) setMoodError(failure instanceof ApiError && failure.status === 409
        ? "O dia mudou em outro aparelho. A tela foi atualizada; toque de novo."
        : failure instanceof ApiError && failure.status === 422 ? "Escolha um dia depois de amanhã em Outro dia." : "Não foi possível falar com o servidor local. Nada foi mudado.");
      else setError(failure instanceof ApiError && failure.status === 409
        ? "Uma tarefa ou o encerramento mudou em outro lugar. A tela foi atualizada; confira e encerre de novo."
        : failure instanceof ApiError && failure.status === 422 ? "Escolha um dia depois de amanhã em Outro dia." : "Não foi possível falar com o servidor local. Nada foi mudado.");
      await refreshDay(client);
      return null;
    } finally {
      writing.current = false;
      setSaving(false);
    }
  }

  async function finish() {
    const result = await put({ expected_revision: data!.revision, decisions: decisions(), diary: diary || null, close: true });
    if (!result) return;
    setChoices({});
    await refreshDay(client);
    const run = ++closeRun.current;
    // Sem resposta do Diário, cai na pedra comum: a ilustração não vale uma falha na tela.
    const first = await isFirstStone().catch(() => false);
    if (run !== closeRun.current) return; // desfez enquanto o Diário respondia
    setLanding(first ? "primeira" : "pedra");
    setNotice({ text: closeToast(result), reopen: true });
    focusHeading(title.current);
  }

  async function later() {
    const result = await put({ expected_revision: data!.revision, decisions: decisions(), diary: diary || null, close: false });
    if (result) navigate("/hoje");
  }

  async function saveDiary() {
    if ((diary ?? "") === (data!.diary ?? "")) return;
    const result = await put({ expected_revision: data!.revision, decisions: closed ? [] : decisions(), diary: diary || null, close: false });
    if (result) setSavedAt(new Date());
  }

  // Um toque grava; tocar de novo na opção marcada apaga. Fica opcional, mesmo depois de encerrar.
  async function saveMood(mood: Mood) {
    await put({ expected_revision: data!.revision, decisions: closed ? [] : decisions(), diary: diary || null, mood: data!.mood === mood ? null : mood, close: false }, true);
  }

  async function reopen() {
    closeRun.current += 1;
    setNotice(null);
    setLanding(null);
    try {
      const result = await reopenDay(date!, data!.revision);
      client.setQueryData(["ritual", "close", date], result.close);
      void client.invalidateQueries({ queryKey: journalKey });
      setChoices({});
      await refreshDay(client);
      const back = result.restored.length;
      const parts = ["Dia reaberto."];
      if (back) parts.push(back === 1 ? `${result.restored[0]} voltou para hoje.` : `As ${back} tarefas voltaram para hoje.`);
      result.kept.forEach((name) => parts.push(`${name} mudou depois do encerramento e ficou como está.`));
      setNotice({ text: parts.join(" ") });
      window.setTimeout(() => closeButton.current?.focus());
    } catch {
      setError("Não foi possível reabrir o dia. Atualize a tela e tente de novo.");
      await refreshDay(client);
    }
  }

  const doneTasks = data.done_tasks;
  // Subtítulo com até 3 itens (P5): tarefas, um hábito e, encerrado, o que foi levado.
  const habitBits = (habits.data?.habits ?? []).filter((habit) => !habit.archived && !habit.paused).slice(0, closed && data.moved.length ? 1 : 2).map((habit) => {
    const mark = habit.days.find((day) => day.date === date)?.result;
    // "com registro" em vez de "feito/feita": o nome do hábito não diz o gênero (decisão da 2.4).
    return `${habit.name} ${mark === "feito" || mark === "minimo" ? "com registro" : "sem registro"}`;
  });
  const sub = [
    doneTasks.length ? `${doneTasks.length} ${doneTasks.length === 1 ? "tarefa feita" : "tarefas feitas"}` : "Nenhuma tarefa feita",
    ...habitBits,
    ...(closed && data.moved.length ? [`${data.moved.length} ${data.moved.length === 1 ? "tarefa levada" : "tarefas levadas"}`] : []),
  ].join(" · ");
  const firstDone = doneTasks.find((task) => task.done_at);
  const doneLine = firstDone ? `${firstDone.title} foi marcada como feita às ${hm(firstDone.done_at!)}.` : "Nenhuma tarefa foi marcada como feita hoje.";
  const cardTitle = closed ? "Dia encerrado" : tasks.length === 0 ? "Nada ficou aberto hoje"
    : tasks.length === 1 ? `Para quando fica ${tasks[0].title.charAt(0).toLocaleLowerCase("pt-BR")}${tasks[0].title.slice(1)}?` : `Para quando ficam as ${tasks.length} tarefas?`;
  const tomorrowTasks = tomorrow.data?.total;
  const stale = close.isError || today.isError ? <StaleNote when={new Date(close.dataUpdatedAt)} onRetry={() => { void today.refetch(); void close.refetch(); }} /> : null;

  const card = (
    <section className="next-step next-step--stacked" aria-labelledby="h-decisao">
      <div className="next-step__body">
        <h2 className="next-step__title" id="h-decisao" ref={title}>{cardTitle}</h2>
        <p className="next-step__meta">{closed ? movedText(data, date) || "Nenhuma tarefa precisou mudar de dia." : doneLine}</p>
        {!closed && tasks.length > 0 && (
          <ul className="hoje-decisions">
            {tasks.map((task) => <Decision key={task.id} task={task} today={date} choice={choiceFor(task)}
              onChange={(choice) => setChoices((current) => ({ ...current, [task.id]: choice }))} />)}
          </ul>
        )}
        {error && <p className="next-step__meta" role="alert">{error}</p>}
        {landing && <StoneLanding first={landing === "primeira"} />}
      </div>
      <div className="next-step__actions">
        {!closed && <Button variant="primary" ref={closeButton} disabled={saving || diaryConflict} onClick={() => void finish()}>Encerrar o dia</Button>}
        {!closed && <Button variant="ghost" ref={laterButton} disabled={saving || diaryConflict} onClick={() => void later()}>Deixar para depois</Button>}
        {closed && <ButtonLink variant="primary" to="/hoje">Voltar para o Hoje</ButtonLink>}
        {closed && <ActionLink icon="i-diario" to="/diario">Ver o Diário</ActionLink>}
        {closed && <Button variant="ghost" onClick={() => void reopen()}>Desfazer: encerrar o dia</Button>}
        {!closed && tasks.length > 0 && <span className="next-step__note">Deixar de lado tira da lista e guarda no histórico.</span>}
      </div>
    </section>
  );

  return (
    <>
      <PageHeader
        long
        kicker={<><span><b>Encerramento do dia</b> · <DateLabel date={date} /> · <span className="tabular-nums">{hm(now)}</span></span><WeatherChip at={`${date}T22:00:00-03:00`} night /></>}
        title={heading}
        sub={sub}
      />
      {stale}
      {narrow && card}
      <DayLine view={view} now={now} label={lineLabel(view, now)} foot={<AgendaFoot view={view} />} weatherAt={`${date}T22:00:00-03:00`}
        blocks={eventBlocks(view).map((block) => ({ ...block, done: (block.end ?? block.start) <= now }))} />
      <div className="hoje-close">
        {!narrow && card}
        <div className="hoje-close__aside">
          <Habits today={date} title="Hábitos de hoje" />
          <section className="support__block" aria-labelledby="h-amanha">
            <h2 id="h-amanha">Amanhã, <DateLabel date={addDays(date, 1)} /></h2>
            <ul className="hoje-tomorrow">
              <li>{tomorrowTasks === undefined ? "Contando as tarefas…" : tomorrowTasks === 0 ? "Nenhuma tarefa ainda" : `${tomorrowTasks} ${tomorrowTasks === 1 ? "tarefa" : "tarefas"} para amanhã`}</li>
              <li>{view.calendar_connected ? "Agenda conectada" : "Agenda não conectada"}</li>
            </ul>
          </section>
        </div>
        <section className="support__block hoje-mood" aria-labelledby="h-humor">
          <h2 id="h-humor">Como foi o dia</h2>
          <fieldset className="segmented hoje-mood__choice" ref={moodGroup} onBlur={(event) => {
            // O toque já leva o diário; se o foco sai daqui sem tocar, o diário pendente é guardado.
            if (!moodGroup.current?.contains(event.relatedTarget) && event.relatedTarget !== diaryField.current) void saveDiary();
          }}>
            <legend className="visually-hidden">Como foi o dia, opcional</legend>
            {MOODS.map(([mood, label]) => (
              // aria-disabled em vez de disabled: botão desabilitado perde o foco no meio da gravação.
              <button key={mood} type="button" className="segmented__option" aria-pressed={data.mood === mood}
                aria-disabled={saving || diaryConflict} onClick={() => void saveMood(mood)}>{label}</button>
            ))}
          </fieldset>
          {moodError && <p className="hoje-mood__error" role="alert">{moodError}</p>}
        </section>
        <section className="support__block hoje-diary" aria-labelledby="h-diario">
          <h2 id="h-diario">Uma linha sobre hoje</h2>
          <details open={!!data.diary || diaryConflict || undefined}>
            <summary>Escrever uma linha</summary>
            <div className="field">
              <label className="field__label" htmlFor="diario">Opcional. Fica guardada com o dia.</label>
              <textarea className="field__control" id="diario" ref={diaryField} rows={2} maxLength={500} value={diary ?? ""}
                onChange={(event) => {
                  const text = event.target.value;
                  setSavedAt(null);
                  setDraft((current) => text === remoteDiary && !writing.current ? null : { text, base: current?.base ?? remoteDiary });
                }} onBlur={(event) => {
                  // Essas ações já enviam o diário junto: salvar aqui ocuparia a gravação e o toque se perderia.
                  const next = event.relatedTarget;
                  if (next !== closeButton.current && next !== laterButton.current && !moodGroup.current?.contains(next)) void saveDiary();
                }} />
            </div>
            {diaryConflict && (
              <div className="hoje-diary__conflict">
                <p role="alert">Esta anotação mudou em outro aparelho.</p>
                <p className="hoje-diary__remote">{remoteDiary}</p>
                <div className="hoje-decision__when">
                  <Button onClick={() => { setDraft(null); setError(""); diaryField.current?.focus(); }}>Usar a versão nova</Button>
                  <Button variant="ghost" onClick={() => { setDraft({ text: diary, base: remoteDiary }); setError(""); diaryField.current?.focus(); }}>Manter a minha</Button>
                </div>
              </div>
            )}
            <p className="hoje-muted" aria-live="polite">{savedAt && !draft ? `Guardada às ${hm(savedAt)}.` : ""}</p>
          </details>
        </section>
      </div>
      <div className="hoje-toast-region" role="status">
        {notice && <Toast text={notice.text} onUndo={notice.reopen ? () => void reopen() : undefined} onDone={() => setNotice(null)} />}
      </div>
    </>
  );
}
