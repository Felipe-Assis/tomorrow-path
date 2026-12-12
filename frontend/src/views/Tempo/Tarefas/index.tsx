import { useEffect, useRef, useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
import Button from "../../../components/Button";
import PageHeader from "../../../components/PageHeader";
import Propostas from "../../Propostas";
import EmptyState from "../../../components/EmptyState";
import ErrorState from "../../../components/ErrorState";
import { ApiError, request } from "../../../api/client";
import type { components } from "../../../api/types";
import { listTasks, patchTask, refreshTasks, tasksKey, type Task, type TaskPatch } from "./api";
import { formatMinutes } from "./format";
import "./Tarefas.css";

type Area = components["schemas"]["Area"];

const states = { aberta: "Aberta", feita: "Feita", largada: "Deixada de lado" } as const;
const formatDate = (date: string) => date.split("-").reverse().join("/");

function TaskEditor({ task, areas, onClose, onSave }: { task: Task; areas: Area[] | undefined; onClose: () => void; onSave: (body: TaskPatch) => Promise<void> }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => { dialog.current?.showModal(); }, []);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = new FormData(event.currentTarget);
    const text = (name: string) => String(form.get(name) ?? "").trim();
    const minutes = (name: string) => text(name) === "" ? null : Number(text(name));
    const body: TaskPatch = { expected_revision: task.revision, title: text("title"), planned_on: text("planned_on") || null,
      due_on: text("due_on") || null, estimate_min: minutes("estimate_min"), actual_min: minutes("actual_min") };
    // Sem a lista de áreas o campo não aparece e a área atual fica como está.
    if (form.has("area_id")) body.area_id = text("area_id") ? Number(text("area_id")) : null;
    setBusy(true); setError("");
    try {
      await onSave(body);
      dialog.current?.close();
    } catch (failure) {
      setError(failure instanceof ApiError && failure.status === 409 ? failure.message : "Não foi possível salvar a tarefa. Tente de novo.");
    } finally { setBusy(false); }
  }

  return <dialog ref={dialog} className="tasks__dialog" aria-labelledby="edit-title" onClose={onClose} onCancel={(event) => { if (busy) event.preventDefault(); }}>
    <form onSubmit={save} className="tasks__editor">
      <h2 id="edit-title">Editar tarefa</h2>
      <label className="tasks__field">Tarefa<input name="title" defaultValue={task.title} required maxLength={500} disabled={busy} /></label>
      <label className="tasks__field">Para quando<input type="date" name="planned_on" defaultValue={task.planned_on ?? ""} disabled={busy} /></label>
      <label className="tasks__field">Prazo<input type="date" name="due_on" defaultValue={task.due_on ?? ""} disabled={busy} /></label>
      <label className="tasks__field">Quanto tempo (min)<input type="number" name="estimate_min" min="1" max="9007199254740991" step="1" defaultValue={task.estimate_min ?? ""} disabled={busy} /></label>
      {areas && <label className="tasks__field">Área da vida<select name="area_id" defaultValue={task.area_id ?? ""} disabled={busy}>
        <option value="">Sem área</option>
        {areas.filter((area) => !area.archived || area.id === task.area_id).map((area) =>
          <option key={area.id} value={area.id}>{area.archived ? `${area.name} (arquivada)` : area.name}</option>)}
      </select></label>}
      <label className="tasks__field">Tempo realizado (min) · autorrelato<input type="number" name="actual_min" min="0" max="9007199254740991" step="1" defaultValue={task.actual_min ?? ""} disabled={busy} /></label>
      {error && <p role="alert">{error}</p>}
      <Button type="submit" variant="primary" disabled={busy}>{busy ? "Guardando tarefa…" : "Guardar tarefa"}</Button>
      <Button disabled={busy} onClick={() => dialog.current?.close()}>Fechar sem guardar</Button>
    </form>
  </dialog>;
}

export default function TasksView() {
  const [params, setParams] = useSearchParams();
  const [editing, setEditing] = useState<Task | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [undo, setUndo] = useState<{ before: Task; after: Task } | null>(null);
  const [focusAfterSave, setFocusAfterSave] = useState<string | null>(null);
  const opener = useRef<HTMLElement | null>(null);
  const undoButton = useRef<HTMLButtonElement>(null);
  const filters = new URLSearchParams();
  for (const key of ["state", "planned_on", "due_on", "unscheduled", "offset"]) {
    const value = params.get(key);
    if (value) filters.set(key, value);
  }
  const queryString = filters.toString();
  // O offset só diz a página; filtro de verdade é o que muda quais tarefas entram.
  const filtered = [...filters.keys()].some((key) => key !== "offset");
  const client = useQueryClient();
  const query = useQuery({ queryKey: [...tasksKey, queryString], queryFn: () => listTasks(queryString), retry: false });
  const areas = useQuery({ queryKey: ["goals", "areas"], queryFn: () => request<Area[]>("/api/goals/areas"), retry: false });
  const areaName = (id: number | null) => areas.data?.find((area) => area.id === id)?.name;

  useEffect(() => {
    if (busy || focusAfterSave === null) return;
    const target = focusAfterSave === "undo" ? undoButton.current : document.getElementById(focusAfterSave);
    (target ?? document.querySelector<HTMLSelectElement>(".tasks__filters select"))?.focus();
    setFocusAfterSave(null);
  }, [busy, focusAfterSave]);

  function filter(name: string, value: string) {
    const next = new URLSearchParams(params);
    if (value) next.set(name, value); else next.delete(name);
    if (name !== "offset") next.delete("offset");
    if (name === "planned_on") next.delete("unscheduled");
    setParams(next);
  }

  function clearFilters() {
    setParams({});
    requestAnimationFrame(() => document.getElementById("task-state")?.focus());
  }

  function firstPage() {
    filter("offset", "");
    requestAnimationFrame(() => document.getElementById("task-state")?.focus());
  }

  async function changeState(task: Task, state: Task["state"]) {
    if (busy) return;
    setBusy(true); setError("");
    try {
      const updated = await patchTask(task.id, { expected_revision: task.revision, state });
      setUndo({ before: task, after: updated });
      await refreshTasks(client);
      setFocusAfterSave(params.get("state") && params.get("state") !== state ? "undo" : `task-${task.id}`);
    } catch (failure) {
      setError(failure instanceof ApiError ? failure.message : "Não foi possível salvar a tarefa. Tente de novo.");
    } finally { setBusy(false); }
  }

  async function undoState() {
    if (!undo || busy) return;
    setBusy(true); setError("");
    try {
      const { before, after } = undo;
      await patchTask(after.id, {
        expected_revision: after.revision,
        state: before.state,
        ...(before.state === "feita" && before.done_at ? { restore_done_at: before.done_at } : {}),
      });
      await refreshTasks(client);
      setUndo(null);
      setFocusAfterSave(`task-${undo.after.id}`);
    } catch (failure) {
      setError(failure instanceof ApiError ? failure.message : "Não foi possível desfazer. Tente de novo.");
    } finally { setBusy(false); }
  }

  useEffect(() => {
    function key(event: KeyboardEvent) {
      if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== "z" || event.shiftKey || event.repeat || !undo || busy || document.querySelector("dialog[open]")) return;
      if (event.target instanceof HTMLElement && (event.target.isContentEditable || event.target.closest("input,textarea,select"))) return;
      event.preventDefault(); void undoState();
    }
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  });

  return <>
    <PageHeader kicker="Tempo" title="Tarefas" />
    <Propostas kind="tarefa" />
    <section className="tasks" aria-label="Lista de tarefas">
      {/* Sem tarefa nenhuma não há o que filtrar. */}
      {(filtered || !query.data || query.data.total > 0) && <div className="tasks__filters">
        <div className="tasks__field"><label htmlFor="task-state">Estado</label><select id="task-state" value={params.get("state") ?? ""} onChange={(event) => filter("state", event.target.value)}>
          <option value="">Todas</option>{Object.entries(states).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </select></div>
        <label className="tasks__field">Para quando<input type="date" value={params.get("planned_on") ?? ""} onChange={(event) => filter("planned_on", event.target.value)} /></label>
        <label className="tasks__field">Prazo<input type="date" value={params.get("due_on") ?? ""} onChange={(event) => filter("due_on", event.target.value)} /></label>
        <Button onClick={() => setParams({})}>Limpar filtros</Button>
      </div>}
      {query.isPending && <p role="status">Carregando tarefas…</p>}
      {query.isError && <ErrorState title={query.data ? "Os dados podem estar desatualizados" : "Não foi possível carregar as tarefas"} onRetry={() => void query.refetch()}>Tente de novo para atualizar as tarefas.</ErrorState>}
      {error && <p role="alert">{error}</p>}
      {undo && <div className="tasks__notice"><span role="status">Tarefa {states[undo.after.state].toLowerCase()}.</span><Button ref={undoButton} disabled={busy} onClick={() => void undoState()}>Desfazer</Button></div>}
      {query.data?.items.length === 0 && (query.data.offset > 0 && query.data.total > 0
        // Página depois do fim (endereço antigo ou lista que encolheu): as tarefas estão nas anteriores.
        ? <EmptyState art="01-hoje-dia-livre" title="Esta página fica depois do fim da lista"
          action={{ label: "Ir para a primeira página", onClick: firstPage }}>
          {query.data.total === 1
            ? `A única tarefa${filtered ? " com esses filtros" : ""} está na primeira página.`
            : `As ${query.data.total.toLocaleString("pt-BR")} tarefas${filtered ? " com esses filtros" : ""} estão nas páginas anteriores.`}</EmptyState>
        : filtered
        // Com filtro, a lista vazia não quer dizer que não há tarefas; limpar devolve o foco ao filtro.
        ? <EmptyState art="01-hoje-dia-livre" title="Nenhuma tarefa com esses filtros"
          action={{ label: "Ver todas as tarefas", onClick: clearFilters }} />
        : <EmptyState art="01-hoje-dia-livre" title="Nenhuma tarefa ainda"
          action={{ label: "Anotar tarefa", onClick: () => document.dispatchEvent(new CustomEvent("tp:anotar")) }} />)}
      {query.data && query.data.items.length > 0 && <ul className="tasks__list">
        {query.data.items.map((task) => <li key={task.id} className="tasks__item" id={`task-${task.id}`} tabIndex={-1}>
          <div className="tasks__summary"><h2>{task.title}</h2><span className="tasks__state"><svg className="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="9" /><path d={task.state === "feita" ? "m7 12 3 3 7-7" : task.state === "largada" ? "M9 8v8M15 8v8" : "M12 7v5l3 2"} /></svg>{states[task.state]}</span></div>
          <dl className="tasks__facts">
            {task.source === "google_tasks" && <div><dt>Origem</dt><dd>Google Tasks</dd></div>}
            {task.planned_on && <div><dt>Para quando</dt><dd>{formatDate(task.planned_on)}</dd></div>}
            {task.due_on && <div><dt>Prazo</dt><dd>{formatDate(task.due_on)}</dd></div>}
            <div><dt>Quanto tempo</dt><dd>{task.estimate_min === null ? "Não sei" : formatMinutes(task.estimate_min)}</dd></div>
            {areaName(task.area_id) && <div><dt>Área da vida</dt><dd>{areaName(task.area_id)}</dd></div>}
            {task.actual_min !== null && <div><dt>Tempo realizado · autorrelato</dt><dd>{formatMinutes(task.actual_min)}</dd></div>}
          </dl>
          <div className="tasks__actions">
            <Button disabled={busy} onClick={(event) => { opener.current = event.currentTarget; setEditing(task); }}>Editar tarefa</Button>
            {task.state === "aberta" ? <>
              <Button disabled={busy} onClick={() => void changeState(task, "feita")}>Marcar como feita</Button>
              <Button disabled={busy} onClick={() => void changeState(task, "largada")}>Deixar de lado</Button>
            </> : <Button disabled={busy} onClick={() => void changeState(task, "aberta")}>Reabrir tarefa</Button>}
          </div>
        </li>)}
      </ul>}
      {query.data && query.data.total > query.data.limit && <nav className="tasks__pagination" aria-label="Páginas de tarefas">
        <Button disabled={query.data.offset === 0} onClick={() => filter("offset", String(Math.max(0, query.data!.offset - query.data!.limit)))}>Página anterior</Button>
        <Button disabled={query.data.offset + query.data.limit >= query.data.total} onClick={() => filter("offset", String(query.data!.offset + query.data!.limit))}>Próxima página</Button>
      </nav>}
    </section>
    {editing && <TaskEditor key={editing.id} task={editing} areas={areas.data} onClose={() => {
      setEditing(null);
      if (opener.current?.isConnected) opener.current.focus();
      else document.querySelector<HTMLSelectElement>(".tasks__filters select")?.focus();
    }} onSave={async (body) => { await patchTask(editing.id, body); await refreshTasks(client); }} />}
  </>;
}
