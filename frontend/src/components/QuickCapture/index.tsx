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
import { fitLine } from "./fit";
import { enteredPrefix, lineError, pastedLines, saveLabel, toItems, type PastedTask } from "./lines";
import PastedList from "./PastedList";
import { MIN_TITLE, PAUSE_MS, suggestionLine } from "./suggest";
import "./QuickCapture.css";

type Area = components["schemas"]["Area"];
type TaskSuggestion = components["schemas"]["TaskSuggestion"];
type Shared = Pick<Parameters<typeof createTask>[0], "planned_on" | "estimate_min" | "area_id">;

export function plannedDate(when: "Hoje" | "Amanhã" | "Sem data", now = new Date()): string | null {
  if (when === "Sem data") return null;
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(now);
  const part = (name: string) => parts.find((item) => item.type === name)!.value;
  const day = new Date(`${part("year")}-${part("month")}-${part("day")}T12:00:00Z`);
  if (when === "Amanhã") day.setUTCDate(day.getUTCDate() + 1);
  return day.toISOString().slice(0, 10);
}

/** "N" só é anunciado quando o atalho de uma tecla está ligado em Ajustes. */
export function useKeysOn(): boolean {
  return useSettings().data?.keyboard_shortcuts ?? readKeysOn();
}

/** Teclas que só passam pelo select ou fecham a folha; não são escolha de área. */
const PASSING_KEYS = new Set(["Tab", "Shift", "Control", "Alt", "Meta", "Escape"]);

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
  const [title, setTitle] = useState("");
  const [when, setWhen] = useState<"Hoje" | "Amanhã" | "Sem data">("Hoje");
  // `undefined` = a pessoa ainda não escolheu; só aí a sugestão das tarefas parecidas entra.
  const [estimate, setEstimate] = useState<number | null | undefined>(undefined);
  // Área da vida da tarefa (task.area_id da 3.1), opcional; a lista vem das áreas de Metas.
  const [area, setArea] = useState<string | undefined>(undefined);
  const [pause, setPause] = useState("");
  const [notice, setNotice] = useState("");
  const [attempt, setAttempt] = useState<Parameters<typeof createTask>[0] | null>(null);
  // Várias linhas coladas viram uma lista; `locked` guarda os campos comuns de um envio de resultado incerto.
  const [items, setItems] = useState<PastedTask[] | null>(null);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [batchError, setBatchError] = useState("");
  const [locked, setLocked] = useState<Shared | null>(null);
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
  const typed = title.trim();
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
  const suggestedArea = area === undefined && found?.area_id != null
    ? (areas.data ?? []).find((item) => item.id === found.area_id && !item.archived) : undefined;
  const suggestedMinutes = estimate === undefined ? found?.estimate_min ?? null : null;
  const chosenEstimate = estimate === undefined ? suggestedMinutes : estimate;
  const chosenArea = area ?? (suggestedArea ? String(suggestedArea.id) : "");
  // Escolher a opção que já está marcada não dispara change. Tocar no select ou usar o teclado nele com
  // "Sem área" na tela fixa essa escolha, para uma sugestão que chega depois não trocá-la. Com a sugestão
  // já aplicada, nada muda: ela segue sendo sugestão e o "Desfazer" continua valendo.
  const keepNoArea = () => { if (area === undefined && !suggestedArea) setArea(""); };
  const suggestion = found && suggestionLine(found.based_on, suggestedMinutes, suggestedArea?.name ?? null);
  const ready = items?.filter((item) => !lineError(item.title)) ?? [];
  // Mesma chave do Hoje: aproveita o que a tela já buscou. Guardar invalida ["ritual"], então a Sobra
  // volta atualizada. Erro, outro dia ou dia sem janela: a linha some e a captura segue igual.
  const today = useQuery({
    queryKey: todayKey, queryFn: () => request<TodayView>("/api/rituals/today"),
    enabled: opened && when === "Hoje", staleTime: 5 * 60_000, retry: false,
  });
  const saldo = !today.isError && today.data?.date === plannedDate("Hoje") ? today.data.capacity?.saldo_min : null;
  const fit = when === "Hoje" && chosenEstimate !== null ? fitLine(saldo, chosenEstimate * (items ? ready.length : 1)) : null;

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
    setNotice("");
    const box = (opener.current ?? anchor())?.getBoundingClientRect();
    if (box) {
      dialog.current?.style.setProperty("--capture-top", `${box.bottom}px`);
      dialog.current?.style.setProperty("--capture-right", `${Math.max(0, innerWidth - box.right)}px`);
    }
    dialog.current?.showModal();
    setOpened(true);
    input.current?.focus();
  }

  function restoreFocus() {
    setOpened(false);
    // Esc, "Fechar sem guardar" e a troca de página descartam o rascunho do mesmo jeito (B10, B11);
    // só a tentativa de resultado incerto fica para repetir com o mesmo id.
    if (attempt === null && locked === null) {
      setTitle(""); setWhen("Hoje"); setEstimate(undefined); setArea(undefined); setPause("");
      setItems(null); setBatchError("");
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
    setTitle(""); setWhen("Hoje"); setEstimate(undefined); setArea(undefined); setPause(""); setAttempt(null);
    setItems(null); setBatchError(""); setLocked(null);
    mutation.reset();
    dialog.current?.close();
  }

  function paste(event: ClipboardEvent<HTMLInputElement>) {
    const lines = pastedLines(event.clipboardData.getData("text/plain"));
    if (!lines) return;
    event.preventDefault();
    setTitle(""); setItems(toItems(lines)); setBatchError(""); mutation.reset();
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
    const shared = locked ?? { planned_on: plannedDate(when), estimate_min: chosenEstimate, area_id: chosenArea ? Number(chosenArea) : null };
    const sent = new Set<string>();
    let failure: unknown = null;
    setBatchError(""); setLocked(shared);
    setProgress({ done: 0, total: ready.length });
    for (const item of ready) {
      try {
        await createTask({ client_id: item.client_id, title: item.title.trim(), ...shared });
      } catch (error) { failure = error; break; }
      sent.add(item.client_id);
      setProgress({ done: sent.size, total: ready.length });
    }
    if (sent.size) await refreshTasks(queryClient).catch(() => {});
    setProgress(null);
    if (failure === null) {
      setTitle(""); setWhen("Hoje"); setEstimate(undefined); setArea(undefined); setPause("");
      setItems(null); setLocked(null);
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
    if (mutation.isPending || !title.trim()) return;
    // Uma resposta perdida repete exatamente a captura anterior, inclusive ao reabrir a folha.
    const payload = attempt ?? { client_id: crypto.randomUUID(), title: title.trim(), planned_on: plannedDate(when), estimate_min: chosenEstimate, area_id: chosenArea ? Number(chosenArea) : null };
    setAttempt(payload);
    try {
      await mutation.mutateAsync(payload);
      await refreshTasks(queryClient);
      setTitle(""); setWhen("Hoje"); setEstimate(undefined); setArea(undefined); setPause(""); setAttempt(null);
      setNotice("Tarefa guardada.");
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
              ? <PastedList id="capture-list" items={items} onChange={setItems} onEmpty={backToSingle} escBack={!locked} />
              : <label className="quick-capture__field">Tarefa
                <input ref={input} value={title} onChange={(event) => setTitle(event.target.value)} onPaste={paste} maxLength={500} required autoComplete="off" />
              </label>}
            <fieldset className="quick-capture__choice"><legend>Para quando</legend>
              <div className="quick-capture__options">
                {(["Hoje", "Amanhã", "Sem data"] as const).map((value) => <Button key={value} aria-pressed={when === value} onClick={() => setWhen(value)}>{value}</Button>)}
              </div>
            </fieldset>
            <label className="quick-capture__field">Área da vida
              <select value={chosenArea} onChange={(event) => setArea(event.target.value)}
                onClick={keepNoArea} onKeyDown={(event) => { if (!PASSING_KEYS.has(event.key)) keepNoArea(); }} aria-describedby={areas.isError ? "capture-areas-error" : undefined}>
                <option value="">Sem área</option>
                {(areas.data ?? []).filter((item) => !item.archived).map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
              </select>
            </label>
            {areas.isError && <p id="capture-areas-error" className="quick-capture__hint">Não deu para carregar as áreas.</p>}
            <fieldset className="quick-capture__choice"><legend>Quanto tempo</legend>
              <div className="quick-capture__options quick-capture__options--four">
                {([{ value: 15, label: "15 min" }, { value: 30, label: "30 min" }, { value: 60, label: "1 h" }, { value: null, label: "Não sei" }]).map(({ value, label }) =>
                  <Button key={label} aria-pressed={chosenEstimate === value} onClick={() => setEstimate(value)}>{label}</Button>)}
              </div>
              <p className="muted quick-capture__fit" aria-live="polite">{fit && <><Icon name={fit.fits ? "i-concluido" : "i-atencao"} />{fit.text}</>}</p>
              <p className="muted quick-capture__suggest" aria-live="polite">{suggestion && <>{suggestion}
                <Button variant="ghost" onClick={() => { if (suggestedMinutes !== null) setEstimate(null); if (suggestedArea) setArea(""); input.current?.focus(); }}>Desfazer</Button></>}</p>
            </fieldset>
          </fieldset>
          {batchError && <p role="alert" ref={alert} tabIndex={-1}>{batchError}</p>}
          {!items && mutation.isError && <p role="alert" ref={alert} tabIndex={-1}>{isRejected(mutation.error) ? mutation.error.message : "Não foi possível confirmar se a tarefa foi guardada. Tente guardar de novo."}</p>}
          <div className="quick-capture__actions">
            {items
              ? <Button type="submit" variant="primary" disabled={busy || !ready.length}>{progress ? `Guardando ${Math.min(progress.done + 1, progress.total)} de ${progress.total} tarefas…` : saveLabel(ready.length)}</Button>
              : <Button type="submit" variant="primary" disabled={mutation.isPending || !title.trim()}>{mutation.isPending ? "Guardando tarefa…" : "Guardar tarefa"}</Button>}
            <Button onClick={() => attempt || locked ? dialog.current?.close() : discard()} disabled={busy}>{attempt || locked ? "Fechar" : "Fechar sem guardar"}</Button>
            {attempt && mutation.isError && <Button onClick={discard} disabled={mutation.isPending}>Descartar esta tarefa</Button>}
            {locked && !progress && batchError && <Button onClick={discard}>Descartar estas tarefas</Button>}
          </div>
        </form>
      </dialog>
    </div>
  );
}
