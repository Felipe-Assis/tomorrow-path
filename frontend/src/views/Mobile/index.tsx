import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import Button from "../../components/Button";
import PageHeader from "../../components/PageHeader";
import EmptyState from "../../components/EmptyState";
import { ApiError, request } from "../../api/client";
import { isAccountDenied } from "../../api/accountAccess";
import type { components } from "../../api/types";
import { changeMark, discard, enqueue, flush, forgetOlderMarks, readQueue as storedQueue, type RejectedOperation } from "../../offline/queue";
import { projectToday, type Operation, type MobileToday } from "../../offline/model";
import { hm, shortDate } from "../Hoje/model";
import { focusHeading } from "../Hoje/shared";
import { SkyScene, useLiveSky } from "../Hoje/Ceu";
import { FreeLine } from "../Hoje/Support";
import Capture from "./Capture";
import { IconSprite } from "../../app/Icons";
import RoomWritingEntry from "./RoomWritingEntry";
import { denySession, markForDenial } from "./roomWritingOwner";
import Upload from "./Upload";
import "../../app/AppShell/AppShell.css";
import "../Hoje/Hoje.css";
import "./Mobile.css";

type MarkResult = "feito" | "minimo" | null;
type MarkIntent = { result: MarkResult };

async function readToday() {
  const raw = await request<components["schemas"]["TodayView"] & { read_at?: string; offline?: boolean }>("/api/rituals/today");
  // Dinheiro não vai ao snapshot offline (05 §2.6, GC §3): o livre só aparece com o PC respondendo.
  return { view: projectToday(raw, raw.read_at ?? new Date().toISOString()), offline: raw.offline === true, destinations: raw.offline ? [] : raw.upload_destinations ?? [], free: raw.offline ? null : raw.free_today ?? null };
}

function rejectionMessage(kind: Operation["kind"], code: string) {
  if (kind === "task") return "Esta tarefa não entrou. Confira as tarefas no PC.";
  if (code === "habit_archived") return "O hábito foi arquivado no PC. Esta marcação não entrou.";
  if (code === "habit_not_found") return "O hábito não existe mais no PC. Esta marcação não entrou.";
  if (code === "future_date") return "A data ainda não chegou. Esta marcação não entrou.";
  if (code === "before_start") return "A data vem antes do início do hábito. Esta marcação não entrou.";
  return "Esta marcação não entrou. Confira o hábito no PC.";
}

function Day({ view }: { view: MobileToday }) {
  const sky = useLiveSky(view.date, new Date(view.read_at), undefined);
  return <section className="stage" aria-label="Linha do dia">
    <div className="mobile__sky day-line live-sky" style={sky.style}><SkyScene sky={sky} /></div>
    <div className="mobile__agenda"><h2>Agenda de {shortDate(view.date)}</h2>
      {view.events.length ? <ul className="mobile__list">{view.events.map((e, i) => <li key={i}><time>{e.all_day ? "Dia inteiro" : hm(e.start)}</time> · {e.title}</li>)}</ul> : <p>Nenhum compromisso na agenda hoje.</p>}
    </div>
  </section>;
}

export default function Mobile() {
  const today = useQuery({ queryKey: ["mobile", "today"], queryFn: readToday, enabled: false, retry: false, networkMode: "always" });
  const [queue, setQueue] = useState<Operation[]>([]);
  const [owned, setOwned] = useState<Extract<Operation, { kind: "habit" }>[]>([]);
  const [refused, setRefused] = useState<RejectedOperation[]>([]);
  const [connected, setConnected] = useState(navigator.onLine);
  const [notice, setNotice] = useState("");
  const [habitNotice, setHabitNotice] = useState("");
  const [error, setError] = useState("");
  const [denied, setDenied] = useState(false);
  const [writingOpen, setWritingOpen] = useState(false);
  const [markIntents, setMarkIntents] = useState(() => new Map<string, MarkIntent>());
  const latestMarkIntents = useRef(markIntents);
  const busy = useRef(false);
  // Pedido que chegou durante um envio: roda de novo ao terminar, para não esperar o ciclo de 15 s.
  const again = useRef(false);
  const markWrites = useRef(Promise.resolve());
  const refreshButton = useRef<HTMLButtonElement>(null);
  const writingShortcut = useRef<HTMLButtonElement>(null);
  const writingHeading = useRef<HTMLHeadingElement>(null);
  const habitsHeading = useRef<HTMLHeadingElement>(null);
  const focusedHabit = useRef<HTMLButtonElement | null>(null);
  async function readQueue() {
    const snapshot = await storedQueue();
    setQueue(snapshot.pending);
    setRefused(snapshot.rejected);
    setOwned(snapshot.owned);
  }
  async function refreshToday() {
    const seen = markForDenial();
    const result = await today.refetch();
    const deniedToday = isAccountDenied(result.error);
    const live = !result.error && !!result.data && !result.data.offline && navigator.onLine;
    if (deniedToday) denySession(seen);
    setConnected(live);
    setDenied(deniedToday);
    return live ? result.data.view : undefined;
  }
  async function refresh() {
    if (busy.current) { again.current = true; return; }
    busy.current = true;
    try {
      await readQueue();
      const liveView = await refreshToday();
      if (!liveView) return;
      const sent = await flush();
      const accepted = sent.results.filter(r => r.status === "applied" || r.status === "duplicate").length;
      const kept = sent.results.filter(r => r.status === "kept").length;
      const refusedCount = sent.results.filter(r => r.status === "rejected").length;
      const messages = [];
      if (accepted) messages.push(`${accepted} ${accepted === 1 ? "item do celular entrou." : "itens do celular entraram."}`);
      if (kept) messages.push("As marcações do PC foram mantidas.");
      if (refusedCount) messages.push(`${refusedCount} ${refusedCount === 1 ? "item não entrou." : "itens não entraram."} Confira abaixo o motivo.`);
      if (messages.length) setNotice(messages.join(" "));
      setError("");
      // Uma correção feita no dia exibido pode ainda precisar do recibo antigo.
      await markWrites.current;
      await forgetOlderMarks(liveView.date);
      await readQueue();
      if (sent.results.length) await refreshToday();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Não foi possível ler ou enviar a fila. Tente de novo.");
    } finally {
      busy.current = false;
      if (again.current) { again.current = false; void refresh(); }
    }
  }
  useEffect(() => {
    void refresh();
    const online = () => void refresh();
    const offline = () => setConnected(false);
    const timer = window.setInterval(() => { if (navigator.onLine && !document.hidden) void refresh(); }, 15000);
    window.addEventListener("online", online); window.addEventListener("offline", offline);
    return () => { clearInterval(timer); window.removeEventListener("online", online); window.removeEventListener("offline", offline); };
  }, []);
  async function save(item: Operation) {
    await enqueue(item);
    await readQueue();
    if (navigator.onLine) void refresh();
  }
  async function removeRejected(clientId: string, kind: Operation["kind"]) {
    try {
      await discard(clientId);
      await readQueue();
      setNotice(kind === "task" ? "Tarefa removida deste celular." : "Marcação removida deste celular.");
      refreshButton.current?.focus();
    } catch { setError("Não foi possível remover a marcação deste celular. Tente de novo."); }
  }
  function showMarkIntent(key: string, intent?: MarkIntent) {
    const next = new Map(latestMarkIntents.current);
    if (intent) next.set(key, intent);
    else next.delete(key);
    latestMarkIntents.current = next;
    setMarkIntents(next);
  }
  function mark(habit: MobileToday["habits"][number], day: string, current: MobileToday["habits"][number]["result"], result: MarkResult, button: HTMLButtonElement) {
    const key = `${day}:${habit.id}`;
    const previous = latestMarkIntents.current.get(key);
    if ((previous ? previous.result : current) === result) return;
    const intent = { result };
    showMarkIntent(key, intent);
    // A intenção muda os controles; o resultado só aparece depois da gravação.
    markWrites.current = markWrites.current.then(async () => {
      setError("");
      setHabitNotice("");
      try {
        const queued = await changeMark(habit.id, day, result);
        if (result === null && button === document.activeElement) {
          button.closest("li")?.querySelector("button")?.focus();
        }
        await readQueue();
        const message = result === null ? `Marcação de “${habit.name}” desfeita neste celular.` : `Hábito “${habit.name}” marcado como ${result === "feito" ? "feito" : "mínimo feito"} neste celular.`;
        setNotice(message + (queued ? " Pendente de envio." : ""));
        if (navigator.onLine) void refresh();
      }
      catch { setError("Não foi possível guardar neste celular. Tente de novo."); }
      finally {
        if (latestMarkIntents.current.get(key) === intent) showMarkIntent(key);
      }
    });
  }
  const view = denied ? undefined : today.data?.view;
  const forbiddenToday = today.error instanceof ApiError && today.error.status === 403;
  const tasks = view?.tasks.filter(t => t.state === "aberta") ?? [];
  const localTasks = view ? queue.filter((i): i is Extract<Operation, { kind: "task" }> => i.kind === "task" && i.planned_on === view.date) : [];
  const otherPending = queue.filter(i => i.kind !== "task" || i.planned_on !== view?.date);
  const taskCount = tasks.length + localTasks.length;
  const next = view?.events.find(e => Date.parse(e.start) >= Date.parse(view.read_at));
  const title = taskCount ? `${taskCount} ${taskCount === 1 ? "tarefa" : "tarefas"} para hoje.` : "Nenhuma tarefa para hoje.";
  // Sem tarefa, compromisso nem hábito a tela só teria "nenhum"; a linha diz onde o resto acontece.
  const blank = !!view && !view.tasks.length && !localTasks.length && !view.events.length && !view.habits.length;
  useEffect(() => {
    const button = focusedHabit.current;
    if (!button || button.isConnected) return;
    focusedHabit.current = null;
    if (document.activeElement !== document.body || !habitsHeading.current) return;
    focusHeading(habitsHeading.current);
    setHabitNotice("A lista de hábitos mudou no PC.");
  }, [view]);
  useEffect(() => {
    if (writingOpen) writingHeading.current?.focus();
  }, [writingOpen]);
  return <main className="page mobile" id="conteudo">
    <IconSprite />
    <PageHeader kicker={<><b>Hoje</b>{view && <> · {shortDate(view.date)} · <time>{hm(view.read_at)}</time></>}</>} title={view ? title : "Hoje"} />
    {blank && <p className="mobile__welcome">Configure as contas e a rotina no PC; aqui ficam o dia e a captura.</p>}
    <section className="mobile__next" aria-labelledby={view ? "mobile-next" : undefined} aria-label={view ? undefined : "Anotar tarefa"}>
      {view && <h2 id="mobile-next">{next ? `${next.title} às ${hm(next.start)}` : tasks[0]?.title ?? localTasks[0]?.title ?? "Anotar tarefa"}</h2>}
      <Capture save={save} />
      <Button ref={writingShortcut} className="mobile__writing-shortcut" variant="ghost"
        aria-controls="mobile-writing-panel" aria-expanded={writingOpen}
        onClick={() => { if (writingOpen) writingHeading.current?.focus(); else setWritingOpen(true); }}>
        Escrever nas salas
      </Button>
    </section>
    {!connected && <p className="mobile__connection" role="status">{view ? `Sem conexão com o PC. Mostrando o Hoje das ${hm(view.read_at)}.` : "Sem conexão com o PC."}</p>}
    {denied && <p role="alert">{today.error?.message}</p>}
    {!view && today.isFetching && <p role="status">Carregando o Hoje…</p>}
    {(!view || forbiddenToday) && today.isError && !denied && <p role="alert">Não foi possível ler o Hoje. Tente de novo quando o PC responder.</p>}
    <div role="status" aria-atomic="true">{notice}{habitNotice && <> {habitNotice}</>}</div>
    <div role="alert">{error}</div>
    {view && <Day view={view} />}
    {view && connected && today.data?.free && <section className="support__block" aria-labelledby="mobile-money"><h2 id="mobile-money">Dinheiro</h2><FreeLine free={today.data.free} /></section>}
    {view && <>
    <section className="support__block" aria-labelledby="mobile-tasks"><h2 id="mobile-tasks">Tarefas de hoje</h2>
      {view.tasks.length + localTasks.length > 0 ? <ul className="mobile__list">
        {view.tasks.map(t => <li key={t.id}><span aria-hidden="true">{t.state === "feita" ? "✓" : "○"}</span> {t.title} · {t.state === "feita" ? "Feita" : "Aberta"}</li>)}
        {localTasks.map(t => <li key={t.client_id}><span>{t.title}</span><p>◷ Pendente de envio</p></li>)}
      </ul> : <EmptyState art="01-hoje-dia-livre" title="Nenhuma tarefa para hoje">Anote uma tarefa para começar.</EmptyState>}
    </section>
    <section className="support__block" aria-labelledby="mobile-habits"
      onFocusCapture={event => { focusedHabit.current = event.target instanceof HTMLButtonElement ? event.target : null; }}
      onBlurCapture={event => { if (event.relatedTarget) focusedHabit.current = null; }}>
      <h2 ref={habitsHeading} id="mobile-habits">Hábitos</h2>
      {!view.habits.length && <p>Nenhum hábito ainda. Crie os hábitos no PC.</p>}
      <ul className="mobile__list">{view.habits.map(h => {
        const queued = queue.find((i): i is Extract<Operation, { kind: "habit" }> => i.kind === "habit" && i.habit_id === h.id && i.day === view.date);
        const own = owned.some(i => i.habit_id === h.id && i.day === view.date && i.result === h.result);
        const current = queued ? queued.result : h.result;
        const editable = !!queued || own || h.result === null;
        const intent = markIntents.get(`${view.date}:${h.id}`);
        const choice = intent ? intent.result : current;
        const choose = (result: MarkResult, button: HTMLButtonElement) => {
          if (editable) mark(h, view.date, current, result, button);
        };
        const state = current === "feito" ? "✓ Feito" : current === "minimo" ? "✓ Mínimo feito" : current === "falta" ? "Não feito" : "Sem marca";
        return <li key={h.id} className="mobile__habit"><div><b>{h.name}</b><p>{h.paused ? "Pausado" : state}{queued && " · ◷ Pendente de envio"}</p></div>
          {!h.paused && <div className="mobile__actions"><Button aria-label={`Marcar feito · ${h.name}`} aria-disabled={!editable || choice === "feito"} onClick={event => choose("feito", event.currentTarget)}>Marcar feito</Button>{h.minimum && <Button aria-label={`Marcar mínimo de ${h.name} · ${h.minimum}`} aria-disabled={!editable || choice === "minimo"} onClick={event => choose("minimo", event.currentTarget)}>{h.minimum}</Button>}
            {editable && current !== null && <Button aria-label={`Desfazer marcação · ${h.name}`} aria-disabled={choice === null} onClick={event => choose(null, event.currentTarget)}>Desfazer marcação</Button>}</div>}
        </li>;
      })}</ul>
    </section>
    </>}
    {otherPending.length > 0 && <section className="support__block" aria-labelledby="mobile-queue"><h2 id="mobile-queue">{otherPending.length} {otherPending.length === 1 ? "pendente de envio" : "pendentes de envio"}</h2><ul className="mobile__list">{otherPending.map(i => <li key={i.client_id}><span>{i.kind === "task" ? i.title : `Hábito · ${shortDate(i.day)}`}</span><p>◷ Pendente de envio</p></li>)}</ul></section>}
    {refused.length > 0 && <section className="support__block" aria-labelledby="mobile-refused"><h2 id="mobile-refused">Não foi enviado</h2><p>Estes itens ficam neste celular até serem removidos. Não serão enviados de novo.</p><ul className="mobile__list">{refused.map(({ item, rejection }) => <li key={item.client_id}><b>{item.kind === "habit" ? `${view?.habits.find(h => h.id === item.habit_id)?.name ?? "Hábito"} · ${shortDate(item.day)}` : item.title}</b><p>{rejectionMessage(item.kind, rejection)}</p><Button onClick={() => void removeRejected(item.client_id, item.kind)}>{item.kind === "task" ? "Remover tarefa" : "Remover marcação"}</Button></li>)}</ul></section>}
    <div className="support__block">
      <p id="mobile-sync-scope">Tarefas e hábitos são enviados automaticamente quando o PC responde. Textos das salas só vão quando você toca em Enviar.</p>
      <Button ref={refreshButton} aria-describedby="mobile-sync-scope" aria-disabled={today.isFetching} onClick={() => { if (!today.isFetching) void refresh(); }}>Atualizar e enviar pendentes</Button>
    </div>
    <RoomWritingEntry connected={connected} open={writingOpen} heading={writingHeading}
      onReturn={() => writingShortcut.current?.focus()}
      onClose={() => { setWritingOpen(false); writingShortcut.current?.focus(); }} />
    <Upload destinations={connected ? today.data?.destinations ?? [] : []} connected={connected && !denied} />
  </main>;
}
