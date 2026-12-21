// Possíveis repetidos: aviso discreto com a contagem e a comparação de um par por vez. O app só
// sugere; "É o mesmo" anula o que não fica, e toda decisão pode ser desfeita em "Decididos".
import { useEffect, useRef, useState } from "react";
import { ApiError, del, postJson } from "../../../api/client";
import { Icon } from "../../../app/Icons";
import Button from "../../../components/Button";
import { useDuplicates, useRefreshMoney, type DuplicateDecision, type Duplicates } from "../api";
import { shortDate, type Account, type Category, type Transaction } from "../model";
import { Pill, Sheet, SheetActions } from "../shared";
import { Amount, State } from "./parts";
import "./Repetidos.css";

type Pair = Duplicates["items"][number];
const sources: Record<Transaction["source"], string> = { ofx: "Arquivo OFX", csv: "Arquivo CSV", xlsx: "Planilha", pdf: "Fatura em PDF", api: "Meu Pluggy", manual: "Lançado à mão" };
const fullDate = (value: string) => `${shortDate(value)}/${value.slice(0, 4)}`;

export default function Repetidos({ categories, accounts }: { categories: Category[]; accounts: Account[] }) {
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState(0);
  const query = useDuplicates(position);
  const total = query.data?.total ?? 0;
  useEffect(() => { if (position > 0 && position >= total && !query.isPlaceholderData) setPosition(Math.max(0, total - 1)); }, [position, total, query.isPlaceholderData]);
  // Sem a leitura, a tela segue sem o aviso, como no de transferência.
  if (!open && !total && !query.data?.decided.length) return null;
  return <>
    <Button variant="ghost" className="duplicates-open" onClick={() => setOpen(true)}>
      <Icon name="i-copia" />{total ? `Possíveis repetidos: ${total}` : "Repetidos decididos"}
    </Button>
    {open && query.data && <Compare data={query.data} loading={query.isPlaceholderData} position={position} setPosition={setPosition}
      categories={categories} accounts={accounts} onClose={() => setOpen(false)} />}
  </>;
}

function Compare({ data, loading, position, setPosition, categories, accounts, onClose }: {
  data: Duplicates; loading: boolean; position: number; setPosition: (value: number) => void;
  categories: Category[]; accounts: Account[]; onClose: () => void;
}) {
  const refresh = useRefreshMoney();
  const heading = useRef<HTMLHeadingElement>(null);
  const [choice, setChoice] = useState<{ pair: string; keep: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [last, setLast] = useState<DuplicateDecision | null>(null);
  const [status, setStatus] = useState("");
  const pair = data.items[0] as Pair | undefined;
  const account = pair && accounts.find((entry) => entry.id === pair.first.transaction.account_id);
  const key = pair ? `${pair.first.transaction.id}-${pair.second.transaction.id}` : "";
  const keep = choice?.pair === key ? choice.keep : pair?.suggested_keep_id;
  const sides = pair ? [pair.first, pair.second] : [];
  const voided = sides.find((side) => side.transaction.id !== keep);
  const locked = busy || loading;

  async function run(action: () => Promise<DuplicateDecision | null>, done: (result: DuplicateDecision | null) => string) {
    if (locked) return;
    setBusy(true); setError("");
    try {
      const result = await action();
      setLast(result); setStatus(done(result));
      await refresh();
      heading.current?.focus();
    } catch (failure) {
      setError(failure instanceof ApiError ? failure.message : "Não foi possível salvar a decisão. Tente de novo.");
      if (failure instanceof ApiError && failure.status === 409) void refresh();
    } finally { setBusy(false); }
  }
  const decide = (keepId: number | null) => run(
    () => postJson<DuplicateDecision>("/api/money/duplicates/decisions", {
      items: sides.map(({ transaction }) => ({ transaction_id: transaction.id, expected_revision: transaction.revision })), keep_id: keepId,
    }),
    (result) => result?.same ? `${result.second.description_original} anulado.` : "Os dois ficam.",
  );
  const undo = (decision: DuplicateDecision) => run(
    () => del<null>(`/api/money/duplicates/decisions/${decision.id}`).then(() => null),
    () => "Decisão desfeita.",
  );
  function go(next: number) { setError(""); setStatus(""); setLast(null); setPosition(next); }

  return <Sheet title="Possíveis repetidos" onClose={onClose} busy={busy}>
    {(close) => <div className="sheet__body duplicates">
      <div className="duplicates__head">
        <h3 ref={heading} tabIndex={-1}>{pair ? `${position + 1} de ${data.total}` : "Nada para comparar."}</h3>
        {pair && <Pill tone={pair.level === "provavel" ? "attention" : "neutral"} icon={pair.level === "provavel" ? "i-atencao" : "i-info"}>{pair.level === "provavel" ? "Provável" : "Possível"}</Pill>}
        {data.total > 1 && <span className="duplicates__nav">
          <Button variant="ghost" aria-label="Par anterior" disabled={locked || position === 0} onClick={() => go(position - 1)}>‹</Button>
          <Button variant="ghost" aria-label="Próximo par" disabled={locked || position + 1 >= data.total} onClick={() => go(position + 1)}>›</Button>
        </span>}
      </div>
      {pair && <>
        <p className="duplicates__reason">{pair.reason}.</p>
        <p className="duplicates__amount"><span className="review__amount"><Amount item={pair.first.transaction} currency={account?.currency} /></span>
          <span className="money-note">{account?.name}</span></p>
        <fieldset>
          <legend>Se for o mesmo, qual fica?</legend>
          <div className="duplicates__pair">{sides.map(({ transaction: item, void_blocked: blocked }) => {
            const other = sides.find((side) => side.transaction.id !== item.id)!;
            return <div key={item.id} className="duplicates__side" data-keep={item.id === keep || undefined}>
              <label className="duplicates__choice">
                <input type="radio" name="duplicate-keep" checked={item.id === keep} disabled={locked || other.void_blocked !== null}
                  aria-describedby={`duplicate-${item.id}`} onChange={() => setChoice({ pair: key, keep: item.id })} />
                <span>Fica este</span>
              </label>
              <div id={`duplicate-${item.id}`} className="duplicates__facts">
                <b>{item.description_original}</b>
                <span>{fullDate(item.posted_on)}</span>
                <span>{sources[item.source]}</span>
                <span>{categories.find((entry) => entry.id === item.category_id)?.name ?? "Sem categoria"}</span>
                {item.installment_id !== null && <span><Icon name="i-parcela" /> Parcela</span>}
                {item.invoice_id !== null && <span><Icon name="i-cal-fatura-fecha" /> Na fatura</span>}
                <State item={item} />
              </div>
              {blocked && <p className="money-note"><Icon name="i-info" /> {`Não dá para anular. ${blocked}`}</p>}
            </div>;
          })}</div>
        </fieldset>
        {voided?.void_blocked === null && <p id="duplicate-effect" className="duplicates__effect"><Icon name="i-info" />{" "}
          {`Se for o mesmo, ${voided.transaction.description_original}, de ${shortDate(voided.transaction.posted_on)}, será anulado e sairá dos totais.`}</p>}
      </>}
      {error && <p className="notice notice--attention" role="alert"><Icon name="i-atencao" />{error}</p>}
      <div className="duplicates__status"><p className="money-status" role="status">{status}</p>
        {last && <Button variant="ghost" aria-disabled={locked || undefined} onClick={() => void undo(last)}><Icon name="i-estorno" />Desfazer</Button>}</div>
      {data.decided.length > 0 && <details className="money-fold">
        <summary><Icon name="i-chevron" />Decididos</summary>
        <ul className="money-list">{data.decided.map((decision) => <li key={decision.id}>
          <span className="money-list__main">
            <span className="money-list__name">{decision.second.description_original}</span>
            <span className="money-note">{`${fullDate(decision.second.posted_on)} · ${decision.ended ? "Importação desfeita; a resposta não vale mais" : decision.same ? "Repetido, anulado" : "São diferentes"}`}</span>
          </span>
          {!decision.ended && <Button variant="ghost" aria-disabled={locked || undefined} aria-label={`Desfazer a decisão sobre ${decision.second.description_original}, ${fullDate(decision.second.posted_on)}`} onClick={() => void undo(decision)}><Icon name="i-estorno" />Desfazer</Button>}
        </li>)}</ul>
      </details>}
      <SheetActions close={close} busy={busy}>
        {pair && <>
          <Button variant="primary" aria-describedby={voided?.void_blocked === null ? "duplicate-effect" : undefined} aria-disabled={locked || voided?.void_blocked != null || undefined} onClick={() => { if (keep !== undefined && voided?.void_blocked === null) void decide(keep); }}>É o mesmo</Button>
          <Button aria-disabled={locked || undefined} onClick={() => void decide(null)}>São diferentes</Button>
        </>}
      </SheetActions>
    </div>}
  </Sheet>;
}
