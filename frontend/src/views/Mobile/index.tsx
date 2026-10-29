import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import Button from "../../components/Button";
import PageHeader from "../../components/PageHeader";
import EmptyState from "../../components/EmptyState";
import { ApiError, request } from "../../api/client";
import type { components } from "../../api/types";
import { enqueue, flush, pending } from "../../offline/queue";
import { projectToday, type Operation, type MobileToday } from "../../offline/model";
import { hm, shortDate } from "../Hoje/model";
import { SkyScene, useLiveSky } from "../Hoje/Ceu";
import Capture from "./Capture";
import Upload from "./Upload";
import "../../app/AppShell/AppShell.css";
import "../Hoje/Hoje.css";
import "./Mobile.css";

async function readToday() {
  const raw = await request<components["schemas"]["TodayView"] & { read_at?: string; offline?: boolean }>("/api/rituals/today");
  return { view: projectToday(raw, raw.read_at ?? new Date().toISOString()), offline: raw.offline === true, destinations: raw.offline ? [] : raw.upload_destinations ?? [] };
}

function Day({ view }: { view: MobileToday }) {
  const sky = useLiveSky(view.date, new Date(view.read_at), undefined);
  return <section className="stage" aria-label="Linha do dia">
    <div className="mobile__sky day-line live-sky" style={sky.style}><SkyScene sky={sky} /></div>
    <div className="mobile__agenda"><h2>Agenda de {shortDate(view.date)}</h2>
      {view.events.length ? <ul className="mobile__list">{view.events.map((e, i) => <li key={i}><time>{hm(e.start)}</time> · {e.title}</li>)}</ul> : <p>Nenhum compromisso na agenda hoje.</p>}
    </div>
  </section>;
}

export default function Mobile() {
  const today = useQuery({ queryKey: ["mobile", "today"], queryFn: readToday, enabled: false, retry: false, networkMode: "always" });
  const [queue, setQueue] = useState<Operation[]>([]);
  const [connected, setConnected] = useState(navigator.onLine);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [denied, setDenied] = useState(false);
  const busy = useRef(false);
  const marking = useRef(false);
  async function refresh() {
    if (busy.current) return;
    busy.current = true;
    try {
      setQueue(await pending());
      const result = await today.refetch();
      const live = !result.error && !!result.data && !result.data.offline && navigator.onLine;
      setConnected(live);
      setDenied(result.error instanceof ApiError && [401, 403].includes(result.error.status));
      if (!live) return;
      const sent = await flush();
      const accepted = sent.results.filter(r => r.status === "applied" || r.status === "duplicate").length;
      const kept = sent.results.filter(r => r.status === "kept").length;
      if (accepted) setNotice(`${accepted} ${accepted === 1 ? "marcação do celular entrou." : "marcações do celular entraram."}`);
      if (kept) setNotice("As marcações do PC foram mantidas.");
      setError(sent.results.some(r => r.status === "rejected") ? "Uma marcação não entrou. Confira o hábito no PC e tente enviar de novo." : "");
      setQueue(await pending());
      if (sent.results.length) await today.refetch();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Não foi possível ler ou enviar a fila. Tente de novo.");
    } finally { busy.current = false; }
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
    setQueue(await pending());
    if (navigator.onLine) void refresh();
  }
  async function mark(id: number, result: "feito" | "minimo") {
    if (marking.current || !today.data) return;
    marking.current = true;
    try { await save({ kind: "habit", client_id: crypto.randomUUID(), habit_id: id, day: today.data.view.date, result }); }
    catch { setError("Não foi possível guardar neste celular. Tente de novo."); }
    finally { marking.current = false; }
  }
  const view = denied ? undefined : today.data?.view;
  const tasks = view?.tasks.filter(t => t.state === "aberta") ?? [];
  const next = view?.events.find(e => Date.parse(e.start) >= Date.parse(view.read_at));
  const title = tasks.length ? `${tasks.length} ${tasks.length === 1 ? "tarefa" : "tarefas"} para hoje.` : "Nenhuma tarefa para hoje.";
  return <main className="page mobile" id="conteudo">
    <PageHeader kicker={<><b>Hoje</b>{view && <> · {shortDate(view.date)} · <time>{hm(view.read_at)}</time></>}</>} title={view ? title : "Hoje"} />
    <section className="mobile__next" aria-labelledby="mobile-next">
      <div><p className="mobile__eyebrow">Próximo passo</p><h2 id="mobile-next">{next ? `${next.title} às ${hm(next.start)}` : tasks[0]?.title ?? "Anotar tarefa"}</h2></div>
      <Capture save={save} />
    </section>
    {!connected && <p className="mobile__connection" role="status">{view ? `Sem conexão com o PC. Mostrando o Hoje das ${hm(view.read_at)}. O que você marcar aqui fica guardado e vai quando o PC voltar.` : "Sem conexão com o PC."}</p>}
    {denied && <p role="alert">{today.error?.message}</p>}
    {!view && today.isFetching && <p role="status">Carregando o Hoje…</p>}
    {!view && today.isError && !denied && <p role="alert">Não foi possível ler o Hoje. Tente de novo quando o PC responder.</p>}
    <div role="status">{notice}</div>
    {error && <p role="alert">{error}</p>}
    {view && <Day view={view} />}
    <section className="support__block" aria-labelledby="mobile-tasks"><h2 id="mobile-tasks">Tarefas de hoje</h2>
      {view?.tasks.length ? <ul className="mobile__list">{view.tasks.map(t => <li key={t.id}><span aria-hidden="true">{t.state === "feita" ? "✓" : "○"}</span> {t.title} · {t.state === "feita" ? "Feita" : "Aberta"}</li>)}</ul> : <EmptyState art="01-hoje-dia-livre" title="Nenhuma tarefa para hoje">Anote uma tarefa para começar.</EmptyState>}
    </section>
    <section className="support__block" aria-labelledby="mobile-habits"><h2 id="mobile-habits">Hábitos</h2>
      {!view?.habits.length && <p>Nenhum hábito ainda. Crie os hábitos no PC.</p>}
      <ul className="mobile__list">{view?.habits.map(h => {
        const queued = queue.some(i => i.kind === "habit" && i.habit_id === h.id && i.day === view.date);
        const done = h.result !== null || queued;
        return <li key={h.id} className="mobile__habit"><div><b>{h.name}</b><p>{queued ? "◷ Pendente de envio" : h.paused ? "Pausado" : h.result === "feito" ? "✓ Feito" : h.result === "minimo" ? "✓ Mínimo feito" : h.result === "falta" ? "Não feito" : "Sem marca"}</p></div>
          {!done && !h.paused && <div className="mobile__actions"><Button aria-label={`Marcar ${h.name} como feito`} onClick={() => void mark(h.id, "feito")}>Marcar feito</Button>{h.minimum && <Button aria-label={`Marcar mínimo de ${h.name}`} onClick={() => void mark(h.id, "minimo")}>{h.minimum}</Button>}</div>}
        </li>;
      })}</ul>
    </section>
    {queue.length > 0 && <section className="support__block" aria-labelledby="mobile-queue"><h2 id="mobile-queue">{queue.length} {queue.length === 1 ? "pendente de envio" : "pendentes de envio"}</h2><ul className="mobile__list">{queue.map(i => <li key={i.client_id}><span>{i.kind === "task" ? i.title : `Hábito · ${shortDate(i.day)}`}</span><p>◷ Pendente de envio</p></li>)}</ul></section>}
    <Button onClick={() => void refresh()} disabled={today.isFetching}>Atualizar e enviar pendentes</Button>
    <Upload destinations={connected ? today.data?.destinations ?? [] : []} connected={connected && !denied} />
  </main>;
}
