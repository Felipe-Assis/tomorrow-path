import { useRef, useState, type FormEvent } from "react";
import Button from "../../components/Button";
import { plannedDate } from "../../components/QuickCapture";
import type { Operation } from "../../offline/model";
import "../../components/QuickCapture/QuickCapture.css";

export default function Capture({ save }: { save: (item: Operation) => Promise<void> }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const [title, setTitle] = useState("");
  const [when, setWhen] = useState<"Hoje" | "Amanhã" | "Sem data">("Hoje");
  const [estimate, setEstimate] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState("");
  function clear() { setTitle(""); setWhen("Hoje"); setEstimate(null); }
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy || !title.trim()) return;
    setBusy(true); setError("");
    try {
      await save({ kind: "task", client_id: crypto.randomUUID(), title: title.trim(), planned_on: plannedDate(when), estimate_min: estimate });
      clear(); dialog.current?.close();
      setSaved("Tarefa guardada.");
    } catch { setError("Não foi possível guardar neste celular. Tente de novo."); }
    finally { setBusy(false); }
  }
  return <>
    <Button ref={opener} aria-haspopup="dialog" onClick={() => { setError(""); setSaved(""); dialog.current?.showModal(); input.current?.focus(); }}>Anotar</Button>
    <p aria-live="polite">{saved}</p>
    <dialog ref={dialog} className="quick-capture__dialog" aria-labelledby="mobile-capture-title" onClose={() => opener.current?.focus()} onCancel={event => { if (busy) event.preventDefault(); }}>
      <form className="quick-capture__form" onSubmit={submit}>
        <h2 id="mobile-capture-title">Anotar tarefa</h2>
        <label className="quick-capture__field">Tarefa<input ref={input} autoComplete="off" required maxLength={500} value={title} onChange={e => setTitle(e.target.value)} /></label>
        <fieldset className="quick-capture__choice"><legend>Para quando</legend><div className="quick-capture__options">
          {(["Hoje", "Amanhã", "Sem data"] as const).map(value => <Button key={value} aria-pressed={when === value} onClick={() => setWhen(value)}>{value}</Button>)}
        </div></fieldset>
        <fieldset className="quick-capture__choice"><legend>Quanto tempo</legend><div className="quick-capture__options quick-capture__options--four">
          {[15, 30, 60, null].map(value => <Button key={String(value)} aria-pressed={estimate === value} onClick={() => setEstimate(value)}>{value === null ? "Não sei" : value === 60 ? "1 h" : `${value} min`}</Button>)}
        </div></fieldset>
        <p>A tarefa fica guardada neste celular e vai para o PC quando a conexão voltar.</p>
        {error && <p role="alert">{error}</p>}
        <div className="quick-capture__actions"><Button type="submit" variant="primary" disabled={busy || !title.trim()}>{busy ? "Guardando tarefa…" : "Guardar tarefa"}</Button><Button onClick={() => { clear(); dialog.current?.close(); }} disabled={busy}>Fechar sem guardar</Button></div>
      </form>
    </dialog>
  </>;
}
