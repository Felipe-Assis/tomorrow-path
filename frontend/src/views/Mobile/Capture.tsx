import { useEffect, useRef, useState, type ClipboardEvent, type FormEvent } from "react";
import Button from "../../components/Button";
import { civilToday } from "../../components/QuickCapture/day";
import DayPicker from "../../components/QuickCapture/DayPicker";
import { choose, emptyDraft, resolve, savedNotice, saveTaskLabel, toggleMinutes, toggleOffer, typeText, type Draft } from "../../components/QuickCapture/draft";
import { lineError, lineView, pastedLines, phoneFailure, saveLabel, toItems, type PastedTask } from "../../components/QuickCapture/lines";
import PastedList from "../../components/QuickCapture/PastedList";
import Suggestions from "../../components/QuickCapture/Suggestions";
import type { Operation } from "../../offline/model";
import "../../components/QuickCapture/QuickCapture.css";

export default function Capture({ save }: { save: (item: Operation) => Promise<void> }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const [opened, setOpened] = useState(false);
  const [today, setToday] = useState(civilToday);
  const [draft, setDraft] = useState<Draft>(emptyDraft);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState("");
  // Várias linhas coladas: cada uma vira um item da fila, com o client_id gerado ao montar a lista.
  const [items, setItems] = useState<PastedTask[] | null>(null);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const focusSingle = useRef(false);
  const alert = useRef<HTMLParagraphElement>(null);
  const alertFocus = useRef(false);
  // O botão de guardar fica desabilitado no envio e perde o foco; depois da falha, o foco vai para o aviso
  // assim que ele estiver na tela.
  const [, rerender] = useState(0);
  const focusAlert = () => { alertFocus.current = true; rerender((n) => n + 1); };
  useEffect(() => {
    if (!alertFocus.current || !alert.current) return;
    alertFocus.current = false;
    alert.current.focus();
  });
  // A fila do celular não leva prazo: "até sexta" só sugere o dia.
  const view = resolve(draft, today, { keepDue: true });
  const shared = draft.when ?? "Hoje";
  useEffect(() => {
    if (!opened) return;
    const timer = setInterval(() => setToday(civilToday()), 15_000);
    return () => clearInterval(timer);
  }, [opened]);
  const ready = items?.filter(item => !lineError(item.title)) ?? [];
  useEffect(() => {
    if (items === null && focusSingle.current) input.current?.focus();
    focusSingle.current = false;
  }, [items]);
  function clear() { setDraft(emptyDraft); setItems(null); setError(""); }
  function backToSingle() { focusSingle.current = true; setItems(null); setError(""); }
  function paste(event: ClipboardEvent<HTMLInputElement>) {
    const lines = pastedLines(event.clipboardData.getData("text/plain"));
    if (!lines) return;
    event.preventDefault();
    setDraft(typeText(draft, "")); setError(""); setItems(toItems(lines));
  }
  async function submitMany() {
    if (!items || !ready.length) return;
    const now = civilToday();
    const done = new Set<string>();
    setBusy(true); setError(""); setProgress({ done: 0, total: ready.length });
    try {
      for (const item of ready) {
        const { title, planned_on } = lineView(item, now, shared, true);
        await save({ kind: "task", client_id: item.client_id, title, planned_on, estimate_min: draft.estimate });
        done.add(item.client_id);
        setProgress({ done: done.size, total: ready.length });
      }
      clear(); dialog.current?.close();
      setSaved(done.size === 1 ? "Tarefa guardada." : `${done.size} tarefas guardadas.`);
    } catch {
      // Só as que faltam ficam na lista; as que entraram na fila não se repetem.
      setItems(items.filter(item => !done.has(item.client_id)));
      setError(phoneFailure(done.size, ready.length - done.size));
      focusAlert();
    } finally { setBusy(false); setProgress(null); }
  }
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    if (items) return submitMany();
    if (!view.title) return;
    setBusy(true); setError("");
    try {
      const now = civilToday(), ready = resolve(draft, now, { keepDue: true });
      await save({ kind: "task", client_id: crypto.randomUUID(), title: ready.title, planned_on: ready.planned_on, estimate_min: ready.estimate_min });
      clear(); dialog.current?.close();
      setSaved(savedNotice(ready, now));
    } catch { setError("Não foi possível guardar neste celular. Tente de novo."); focusAlert(); }
    finally { setBusy(false); }
  }
  return <>
    <Button ref={opener} aria-haspopup="dialog" onClick={() => { setError(""); setSaved(""); setToday(civilToday()); setOpened(true); dialog.current?.showModal(); input.current?.focus(); }}>Anotar</Button>
    <p aria-live="polite">{saved}</p>
    <dialog ref={dialog} className="quick-capture__dialog" aria-labelledby="mobile-capture-title" onClose={() => { setOpened(false); opener.current?.focus(); }}
      onCancel={event => {
        if (busy) event.preventDefault();
        else if (items) { event.preventDefault(); backToSingle(); }
      }}>
      <form className="quick-capture__form" onSubmit={submit}>
        <h2 id="mobile-capture-title">Anotar tarefa</h2>
        {items
          ? <fieldset className="quick-capture__fields" disabled={busy}><PastedList id="mobile-capture-list" items={items} onChange={setItems} onEmpty={backToSingle} escBack={false} today={today} shared={shared} keepDue /></fieldset>
          : <>
            <label className="quick-capture__field">Tarefa<input ref={input} autoComplete="off" required maxLength={500} value={draft.text} onChange={e => setDraft(typeText(draft, e.target.value))} onPaste={paste} /></label>
            <Suggestions view={view} today={today} onOffer={offer => setDraft(toggleOffer(draft, offer, today))} onMinutes={piece => setDraft(toggleMinutes(draft, piece))} />
          </>}
        <DayPicker today={today} value={view.planned_on} onPick={choice => setDraft(choose(draft, choice))} days={!items} />
        <fieldset className="quick-capture__choice"><legend>Quanto tempo</legend><div className="quick-capture__options quick-capture__options--four">
          {[15, 30, 60, null].map(value => <Button key={String(value)} aria-pressed={draft.estimate === value} onClick={() => setDraft({ ...draft, estimate: value, minutesKey: undefined })}>{value === null ? "Não sei" : value === 60 ? "1 h" : `${value} min`}</Button>)}
        </div></fieldset>
        <p>{items ? "As tarefas ficam guardadas neste celular e vão para o PC quando a conexão voltar." : "A tarefa fica guardada neste celular e vai para o PC quando a conexão voltar."}</p>
        {error && <p role="alert" ref={alert} tabIndex={-1}>{error}</p>}
        <div className="quick-capture__actions">
          {items
            ? <Button type="submit" variant="primary" disabled={busy || !ready.length}>{progress ? `Guardando ${Math.min(progress.done + 1, progress.total)} de ${progress.total} tarefas…` : saveLabel(ready.length)}</Button>
            : <Button type="submit" variant="primary" disabled={busy || !view.title}>{busy ? "Guardando tarefa…" : saveTaskLabel(view, today)}</Button>}
          <Button onClick={() => { clear(); dialog.current?.close(); }} disabled={busy}>Fechar sem guardar</Button>
        </div>
      </form>
    </dialog>
  </>;
}
