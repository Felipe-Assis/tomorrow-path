// Folhas do fechamento: a fila de revisão no próprio Mês (decisão 11, um lançamento por vez, por
// toque no celular) e a reabertura com motivo (03 §4.1: reabrir acrescenta evento).
import { useRef, useState } from "react";
import { ApiError } from "../../../api/client";
import Button from "../../../components/Button";
import { plural, shortDate, type Account, type Category, type Transaction } from "../../Dinheiro/model";
import { FieldError, Sheet } from "../../Dinheiro/shared";
import { Amount, Details, categoryOptions, exchange, saveReview } from "../../Dinheiro/Lancamentos/parts";

export function ReviewSheet({ items, categories, accounts, onReviewed, onClose }: {
  items: Transaction[]; categories: Category[]; accounts: Account[];
  onReviewed: (item: Transaction) => void; onClose: () => void;
}) {
  const [queue] = useState(items);
  const [done, setDone] = useState<Set<number>>(new Set());
  const [choice, setChoice] = useState<Record<number, string>>({});
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const left = queue.filter((item) => !done.has(item.id));
  const current = left[0];
  const account = accounts.find((item) => item.id === current?.account_id);
  const currency = account?.currency;
  const nativeOriginal = current && currency === "USD" ? exchange(current, currency) : null;
  const names = new Map(categories.map((item) => [item.id, item.name]));
  const options = current ? categoryOptions(current, categories) : [];
  const picked = current ? choice[current.id] ?? (current.category_id ? String(current.category_id) : "") : "";

  async function review(close: () => void) {
    if (!current || busyRef.current) return;
    if (current.kind !== "transferencia" && !picked) { setError("Escolha a categoria."); document.getElementById("review-category")?.focus(); return; }
    busyRef.current = true; setBusy(true); setError("");
    try {
      await saveReview(current, picked ? Number(picked) : null, "revisado");
      setDone((previous) => new Set(previous).add(current.id));
      onReviewed(current);
      if (left.length === 1) close();
    } catch (failure) {
      setError(failure instanceof ApiError ? failure.message : "Não foi possível revisar o lançamento. Tente de novo.");
    } finally { busyRef.current = false; setBusy(false); }
  }

  return <Sheet title="Revisar lançamentos" onClose={onClose} busy={busy}>
    {(close) => <div className="sheet__body review-sheet">
      <p className="sheet__ctx">{plural(left.length, "lançamento", "lançamentos")} para revisar.</p>
      {current && <>
        <h3 className="review-sheet__title">{current.description_original}</h3>
        <p className="review__amount">{currency ? <Amount item={current} currency={currency} /> : "Moeda indisponível"}</p>
        <p className="review__facts"><span>{shortDate(current.posted_on)}</span>
          <Details item={currency === "BRL" ? current : { ...current, original_currency: null }} category={names.get(current.category_id ?? 0)} account={account?.name} />
          {nativeOriginal && <span>{nativeOriginal}</span>}</p>
        {options.length > 0 && <div className="field"><label className="field__label" htmlFor="review-category">Categoria</label>
          <select id="review-category" className="field__control" value={picked} aria-invalid={Boolean(error) || undefined} aria-describedby={error ? "review-error" : undefined}
            onChange={(event) => { setChoice((previous) => ({ ...previous, [current.id]: event.target.value })); setError(""); }}>
            <option value="">Escolha a categoria</option>
            {options.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select></div>}
        <FieldError id="review-error" message={error} />
      </>}
      <div className="sheet__actions">
        <Button variant="primary" aria-disabled={busy || undefined} onClick={() => void review(close)}>{busy ? "Salvando…" : "Marcar como revisado"}</Button>
        <Button variant="ghost" aria-disabled={busy || undefined} onClick={() => { if (!busyRef.current) close(); }}>Fechar</Button>
      </div>
    </div>}
  </Sheet>;
}

export function ReopenSheet({ monthName, onReopen, onClose }: { monthName: string; onReopen: (reason: string) => Promise<void>; onClose: () => void }) {
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  async function submit(close: () => void) {
    if (busyRef.current) return;
    if (!reason.trim()) { setError("Escreva o motivo da reabertura."); document.getElementById("reopen-reason")?.focus(); return; }
    busyRef.current = true; setBusy(true); setError("");
    try { await onReopen(reason.trim()); close(); }
    catch (failure) { setError(failure instanceof ApiError ? failure.message : "Não foi possível reabrir o mês. Tente de novo."); }
    finally { busyRef.current = false; setBusy(false); }
  }
  return <Sheet title={`Reabrir ${monthName}`} onClose={onClose} busy={busy}>
    {(close) => <div className="sheet__body">
      <p className="sheet__ctx">O fechamento de {monthName} fica guardado no histórico. Depois de corrigir, feche o mês de novo.</p>
      <div className="field"><label className="field__label" htmlFor="reopen-reason">Motivo</label>
        <textarea id="reopen-reason" className="field__control" rows={3} maxLength={500} value={reason} aria-invalid={Boolean(error) || undefined}
          aria-describedby={error ? "reopen-error" : undefined} onChange={(event) => { setReason(event.target.value); setError(""); }} /></div>
      <FieldError id="reopen-error" message={error} />
      <div className="sheet__actions">
        <Button variant="primary" aria-disabled={busy || undefined} onClick={() => void submit(close)}>{busy ? "Reabrindo…" : `Reabrir ${monthName}`}</Button>
        <Button variant="ghost" aria-disabled={busy || undefined} onClick={() => { if (!busyRef.current) close(); }}>Manter fechado</Button>
      </div>
    </div>}
  </Sheet>;
}
