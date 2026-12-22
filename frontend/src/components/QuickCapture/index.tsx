import { useEffect, useRef, useState, type ClipboardEvent, type FormEvent, type MouseEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocation, useNavigationType } from "react-router-dom";
import Button from "../Button";
import { ApiError, request } from "../../api/client";
import type { components } from "../../api/types";
import { useSettings } from "../../api/settings";
import { readKeysOn } from "../../app/theme";
import { Icon } from "../../app/Icons";
import { createTask, refreshTasks } from "../../views/Tempo/Tarefas/api";
import { todayKey } from "../../views/Hoje/api";
import type { TodayView } from "../../views/Hoje/model";
import { mondayOf } from "../../views/Semana/model";
import { getWeek, weekKey } from "../../views/Semana/api";
import { civilToday } from "./day";
import DayPicker from "./DayPicker";
import { choose, dayShort, emptyDraft, resolve, savedNotice, saveTaskLabel, toggleMinutes, toggleOffer, typeText, type Draft } from "./draft";
import { dayLine, fitLine, fitReason } from "./fit";
import { enteredPrefix, lineError, lineView, pastedLines, saveLabel, toItems, type PastedTask } from "./lines";
import PastedList from "./PastedList";
import { MIN_TITLE, PAUSE_MS, SUGGESTION_REASON, suggestionLine } from "./suggest";
import Suggestions from "./Suggestions";
import "./QuickCapture.css";

type Area = components["schemas"]["Area"];
type TaskSuggestion = components["schemas"]["TaskSuggestion"];
type Payload = Parameters<typeof createTask>[0];

export { plannedDate } from "./day";

/** "N" só é anunciado quando o atalho de uma tecla está ligado em Ajustes. */
export function useKeysOn(): boolean {
  return useSettings().data?.keyboard_shortcuts ?? readKeysOn();
}

function isRejected(error: unknown): error is ApiError {
  return error instanceof ApiError && error.status >= 400 && error.status < 500;
}

export default function QuickCapture() {
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const openedAt = useRef<string | null>(null);
  const [opened, setOpened] = useState(false);
  const [today, setToday] = useState(civilToday);
  const [draft, setDraft] = useState<Draft>(emptyDraft);
  // Área da vida da tarefa (task.area_id da 3.1), opcional; a lista vem das áreas de Metas.
  const [area, setArea] = useState("");
  const [pause, setPause] = useState("");
  const [notice, setNotice] = useState("");
  const [attempt, setAttempt] = useState<Payload | null>(null);
  // Várias linhas coladas viram uma lista; `locked` guarda, por linha, o que um envio de resultado incerto pediu.
  const [items, setItems] = useState<PastedTask[] | null>(null);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [batchError, setBatchError] = useState("");
  const [locked, setLocked] = useState<Record<string, Payload> | null>(null);
  const focusSingle = useRef(false);
  const alert = useRef<HTMLParagraphElement>(null);
  const alertFocus = useRef(false);
  const queryClient = useQueryClient();
  const { pathname } = useLocation();
  const navigation = useNavigationType();
  const mutation = useMutation({ mutationFn: createTask, retry: false });
  const areas = useQuery({ queryKey: ["goals", "areas"], queryFn: () => request<Area[]>("/api/goals/areas"), enabled: opened, retry: false });
  const keysOn = useKeysOn();
  const busy = mutation.isPending || progress !== null;
  const view = resolve(draft, today);
  // No reenvio incerto a tela mostra o dia que já foi pedido, mesmo se a data virou.
  const planned = attempt ? attempt.planned_on ?? null : view.planned_on;
  const typed = view.title;
  // Com a folha aberta na virada do dia, "Hoje" e os dias da semana acompanham.
  useEffect(() => {
    if (!opened) return;
    const timer = setInterval(() => setToday(civilToday()), 15_000);
    return () => clearInterval(timer);
  }, [opened]);
  // Tarefas parecidas já feitas (GET /api/time/tasks/suggest). Lista colada não sugere; erro de rede,
  // nada na tela. Só vale para o título em que a pessoa parou de digitar.
  useEffect(() => {
    if (!opened || items) return;
    const timer = setTimeout(() => setPause(typed), PAUSE_MS);
    return () => clearTimeout(timer);
  }, [typed, opened, items]);
  const similar = useQuery({
    queryKey: ["time", "task-suggest", pause],
    queryFn: () => request<TaskSuggestion>(`/api/time/tasks/suggest?title=${encodeURIComponent(pause)}`),
    enabled: opened && !items && attempt === null && pause.length >= MIN_TITLE, staleTime: 5 * 60_000, retry: false,
  });
  const found = !items && pause === typed && typed.length >= MIN_TITLE && !similar.isError ? similar.data : undefined;
  // Só oferecidas: tempo e área das parecidas entram com um toque, e nunca no lugar do que já foi escolhido.
  const suggestedArea = area === "" && found?.area_id != null
    ? (areas.data ?? []).find((item) => item.id === found.area_id && !item.archived) : undefined;
  const suggestedMinutes = draft.estimate === null && !view.minutes ? found?.estimate_min ?? null : null;
  const suggestion = found && suggestionLine(found.based_on, suggestedMinutes, suggestedArea?.name ?? null);
  const shared = draft.when ?? "Hoje";
  const ready = items?.filter((item) => !lineError(item.title)) ?? [];
  const forToday = items ? ready.filter((item) => lineView(item, today, shared).planned_on === today).length : Number(planned === today);
  // Mesma chave do Hoje: aproveita o que a tela já buscou. Guardar invalida ["ritual"], então a Sobra
  // volta atualizada. Erro, outro dia ou dia sem janela: a linha some e a captura segue igual.
  const todayView = useQuery({
    queryKey: todayKey, queryFn: () => request<TodayView>("/api/rituals/today"),
    enabled: opened && forToday > 0, staleTime: 5 * 60_000, retry: false,
  });
  const capacity = !todayView.isError && todayView.data?.date === today ? todayView.data.capacity : null;
  const minutesToday = forToday && draft.estimate !== null ? draft.estimate * forToday : null;
  const fit = minutesToday === null ? null : fitLine(capacity?.saldo_min, minutesToday);
  // Noutro dia, só o que já está nele, com a leitura da Semana.
  const otherDay = !items && planned !== null && planned !== today ? planned : null;
  const week = useQuery({
    queryKey: weekKey(mondayOf(otherDay ?? today)), queryFn: () => getWeek(mondayOf(otherDay ?? today)),
    enabled: opened && otherDay !== null, staleTime: 5 * 60_000, retry: false,
  });
  const sheet = otherDay && !week.isError ? week.data?.sheet?.days?.find((item) => item.date === otherDay) : undefined;

  useEffect(() => {
    if (items === null && focusSingle.current) input.current?.focus();
    focusSingle.current = false;
  }, [items]);

  // No Hoje o "+ Anotar" fica na linha da data (M3 da 2.2) e chama esta folha por "tp:anotar".
  const anchor = () => trigger.current ?? document.querySelector<HTMLElement>("[aria-controls=quick-capture]");

  function open() {
    if (document.querySelector("dialog[open]")) return;
    opener.current = document.activeElement instanceof HTMLElement && document.activeElement !== document.body ? document.activeElement : anchor();
    openedAt.current = window.location.pathname;
    setNotice(""); setToday(civilToday());
    const box = (opener.current ?? anchor())?.getBoundingClientRect();
    if (box) {
      dialog.current?.style.setProperty("--capture-top", `${box.bottom}px`);
      dialog.current?.style.setProperty("--capture-right", `${Math.max(0, innerWidth - box.right)}px`);
    }
    dialog.current?.showModal();
    setOpened(true);
    input.current?.focus();
  }

  function clear() {
    setDraft(emptyDraft); setArea(""); setPause("");
    setItems(null); setBatchError(""); setAttempt(null); setLocked(null);
  }

  function restoreFocus() {
    setOpened(false);
    // Esc, "Fechar sem guardar" e a troca de página descartam o rascunho do mesmo jeito (B10, B11);
    // só a tentativa de resultado incerto fica para repetir com o mesmo id.
    if (attempt === null && locked === null) {
      clear();
      mutation.reset();
    }
    const target = opener.current;
    if (target?.isConnected && target !== document.body) target.focus();
    else anchor()?.focus();
  }

  useEffect(() => {
    function key(event: KeyboardEvent) {
      const target = event.target;
      if (event.defaultPrevented || event.repeat || event.isComposing || event.ctrlKey || event.altKey || event.metaKey ||
          event.key.toLowerCase() !== "n" || document.documentElement.dataset.keys === "off" ||
          (target instanceof HTMLElement && (target.isContentEditable || !!target.closest("input, textarea, select, [role=textbox]")))) return;
      if (document.querySelector("dialog[open]")) return;
      event.preventDefault();
      open();
    }
    // O app desktop avisa por este evento quando criou tarefa fora desta janela.
    const changed = () => void refreshTasks(queryClient);
    document.addEventListener("keydown", key);
    document.addEventListener("tp:anotar", open);
    window.addEventListener("tp:tarefas-mudaram", changed);
    return () => {
      document.removeEventListener("keydown", key);
      document.removeEventListener("tp:anotar", open);
      window.removeEventListener("tp:tarefas-mudaram", changed);
    };
  }, []);

  // Trocar de página fecha a folha. O endereço muda antes de a tela carregar: quem abriu nessa espera
  // já estava indo para cá e continua escrevendo. Redirecionamento do próprio app (REPLACE, como o da raiz)
  // também não é uma saída.
  // A confirmação "Tarefa guardada." não segue para a próxima página (B9).
  useEffect(() => {
    if (openedAt.current !== pathname && navigation !== "REPLACE") dialog.current?.close();
    openedAt.current = pathname;
    setNotice("");
    // Voltar antes de a outra tela chegar é desistir dela, mas o pathname daqui nem chega a mudar.
    function back() {
      if (window.location.pathname === pathname && openedAt.current !== pathname) dialog.current?.close();
    }
    window.addEventListener("popstate", back);
    return () => window.removeEventListener("popstate", back);
  }, [pathname]);
  const inline = pathname === "/hoje";

  // Clique no fundo escurecido: o alvo é o próprio dialog, fora da caixa desenhada.
  function clickOutside(event: MouseEvent<HTMLDialogElement>) {
    if (event.target !== dialog.current || busy) return;
    const box = dialog.current.getBoundingClientRect();
    if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) dialog.current.close();
  }

  function discard() {
    clear();
    mutation.reset();
    dialog.current?.close();
  }

  function paste(event: ClipboardEvent<HTMLInputElement>) {
    const lines = pastedLines(event.clipboardData.getData("text/plain"));
    if (!lines) return;
    event.preventDefault();
    setDraft(typeText(draft, "")); setItems(toItems(lines)); setBatchError(""); mutation.reset();
  }

  // O botão de guardar fica desabilitado no envio e perde o foco; depois da falha, o foco vai para o aviso
  // assim que ele estiver na tela.
  const [, rerender] = useState(0);
  const focusAlert = () => { alertFocus.current = true; rerender((n) => n + 1); };
  useEffect(() => {
    if (!alertFocus.current || !alert.current) return;
    alertFocus.current = false;
    alert.current.focus();
  });

  function backToSingle() {
    focusSingle.current = true;
    setItems(null); setBatchError("");
  }

  // Uma por uma, cada qual com o client_id da lista; para no primeiro erro e mantém só as que faltam.
  async function saveMany() {
    if (busy || !items || !ready.length) return;
    const now = civilToday();
    const payloads = locked ?? Object.fromEntries(ready.map((item) => {
      const { title, planned_on, due_on } = lineView(item, now, shared);
      return [item.client_id, { client_id: item.client_id, title, planned_on, due_on, estimate_min: draft.estimate, area_id: area ? Number(area) : null }];
    }));
    const sent = new Set<string>();
    let failure: unknown = null;
    setBatchError(""); setLocked(payloads);
    setProgress({ done: 0, total: ready.length });
    for (const item of ready) {
      try {
        await createTask(payloads[item.client_id]);
      } catch (error) { failure = error; break; }
      sent.add(item.client_id);
      setProgress({ done: sent.size, total: ready.length });
    }
    if (sent.size) await refreshTasks(queryClient).catch(() => {});
    setProgress(null);
    if (failure === null) {
      clear();
      setNotice(sent.size === 1 ? "Tarefa guardada." : `${sent.size} tarefas guardadas.`);
      dialog.current?.close();
      return;
    }
    setItems(items.filter((item) => !sent.has(item.client_id)));
    // Recusa definitiva libera a edição; sem resposta, a lista fica travada para repetir com os mesmos ids.
    if (isRejected(failure)) {
      setLocked(null);
      setBatchError(enteredPrefix(sent.size) + failure.message);
    } else setBatchError(enteredPrefix(sent.size) + "Não foi possível confirmar se a próxima foi guardada. Tente guardar de novo.");
    focusAlert();
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    if (items) return void saveMany();
    if (mutation.isPending || !typed) return;
    // Uma resposta perdida repete exatamente a captura anterior, inclusive ao reabrir a folha.
    const now = civilToday(), { title, planned_on, due_on, estimate_min, named } = resolve(draft, now);
    const payload = attempt ?? { client_id: crypto.randomUUID(), title, planned_on, due_on, estimate_min, area_id: area ? Number(area) : null };
    setAttempt(payload);
    try {
      await mutation.mutateAsync(payload);
      await refreshTasks(queryClient);
      clear();
      setNotice(savedNotice({ named, planned_on: payload.planned_on ?? null }, now));
      dialog.current?.close();
      mutation.reset();
    } catch (error) {
      // Só uma rejeição definitiva libera a edição; o resultado incerto conserva ID e payload.
      if (isRejected(error)) setAttempt(null);
      focusAlert();
    }
  }

  return (
    <div className="quick-capture">
      <div className={inline ? "quick-capture__bar quick-capture__bar--inline" : "quick-capture__bar"}>
        <span role="status">{notice}</span>
        {!inline && <Button ref={trigger} aria-keyshortcuts={keysOn ? "N" : undefined} aria-haspopup="dialog" aria-expanded={opened} aria-controls="quick-capture" onClick={open}>
          <svg className="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 5v14M5 12h14" /></svg>Anotar
        </Button>}
      </div>
      <dialog id="quick-capture" ref={dialog} className="quick-capture__dialog" aria-labelledby="capture-title" onClose={restoreFocus} onClick={clickOutside}
        onCancel={(event) => {
          if (busy) event.preventDefault();
          else if (items && !locked) { event.preventDefault(); backToSingle(); }
        }}>
        <form onSubmit={save} className="quick-capture__form">
          <h2 id="capture-title">Anotar tarefa</h2>
          <fieldset className="quick-capture__fields" disabled={attempt !== null || locked !== null}>
            {items
              ? <PastedList id="capture-list" items={items} onChange={setItems} onEmpty={backToSingle} escBack={!locked} today={today} shared={shared} sent={locked ?? undefined} />
              : <>
                <label className="quick-capture__field">Tarefa
                  <input ref={input} value={draft.text} onChange={(event) => setDraft(typeText(draft, event.target.value))} onPaste={paste} maxLength={500} required autoComplete="off" />
                </label>
                <Suggestions view={view} today={today} onOffer={(offer) => setDraft(toggleOffer(draft, offer, today))} onMinutes={(piece) => setDraft(toggleMinutes(draft, piece))} />
              </>}
            <DayPicker today={today} value={planned} onPick={(choice) => setDraft(choose(draft, choice))} days={!items} />
            {sheet && <p className="quick-capture__hint">{dayLine(sheet, dayShort(sheet.date, today))}</p>}
            <label className="quick-capture__field">Área da vida
              <select value={area} onChange={(event) => setArea(event.target.value)} aria-describedby={areas.isError ? "capture-areas-error" : undefined}>
                <option value="">Sem área</option>
                {(areas.data ?? []).filter((item) => !item.archived).map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
              </select>
            </label>
            {areas.isError && <p id="capture-areas-error" className="quick-capture__hint">Não deu para carregar as áreas.</p>}
            <fieldset className="quick-capture__choice"><legend>Quanto tempo</legend>
              <div className="quick-capture__options quick-capture__options--four">
                {([{ value: 15, label: "15 min" }, { value: 30, label: "30 min" }, { value: 60, label: "1 h" }, { value: null, label: "Não sei" }]).map(({ value, label }) =>
                  <Button key={label} aria-pressed={draft.estimate === value} onClick={() => setDraft({ ...draft, estimate: value, minutesKey: undefined })}>{label}</Button>)}
              </div>
              <p className="muted quick-capture__fit" aria-live="polite">{fit && <><Icon name={fit.fits ? "i-concluido" : "i-atencao"} />{fit.text}</>}</p>
              {fit && capacity && minutesToday !== null && <details className="quick-capture__how"><summary>Como calculamos</summary><p>{fitReason(capacity, minutesToday)}</p></details>}
              <p className="muted quick-capture__suggest" aria-live="polite">{suggestion && <>{suggestion}
                <Button variant="ghost" onClick={() => {
                  if (suggestedMinutes !== null) setDraft({ ...draft, estimate: suggestedMinutes, minutesKey: undefined });
                  if (suggestedArea) setArea(String(suggestedArea.id));
                  input.current?.focus();
                }}>Usar</Button></>}</p>
              {suggestion && <details className="quick-capture__how"><summary>De onde veio</summary><p>{SUGGESTION_REASON}</p></details>}
            </fieldset>
          </fieldset>
          {batchError && <p role="alert" ref={alert} tabIndex={-1}>{batchError}</p>}
          {!items && mutation.isError && <p role="alert" ref={alert} tabIndex={-1}>{isRejected(mutation.error) ? mutation.error.message : "Não foi possível confirmar se a tarefa foi guardada. Tente guardar de novo."}</p>}
          <div className="quick-capture__actions">
            {items
              ? <Button type="submit" variant="primary" disabled={busy || !ready.length}>{progress ? `Guardando ${Math.min(progress.done + 1, progress.total)} de ${progress.total} tarefas…` : saveLabel(ready.length)}</Button>
              : <Button type="submit" variant="primary" disabled={mutation.isPending || !typed}>{mutation.isPending ? "Guardando tarefa…" : saveTaskLabel({ named: view.named, planned_on: planned }, today)}</Button>}
            <Button onClick={() => attempt || locked ? dialog.current?.close() : discard()} disabled={busy}>{attempt || locked ? "Fechar" : "Fechar sem guardar"}</Button>
            {attempt && mutation.isError && <Button onClick={discard} disabled={mutation.isPending}>Descartar esta tarefa</Button>}
            {locked && !progress && batchError && <Button onClick={discard}>Descartar estas tarefas</Button>}
          </div>
        </form>
      </dialog>
    </div>
  );
}
