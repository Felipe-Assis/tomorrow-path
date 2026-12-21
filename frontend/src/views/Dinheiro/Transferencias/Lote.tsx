// Lote (F-2, acréscimo do orquestrador em 02/11/2026): depois de uma carga histórica a lista pode
// ter centenas de pares. A folha mostra antes o que será confirmado e o total; confirma um
// por um pelo mesmo POST da confirmação avulsa, mostra o progresso e para no primeiro erro, dizendo
// quantas entraram. Não há POST em lote no backend.
import { useRef, useState } from "react";
import { ApiError, postJson } from "../../../api/client";
import { Icon } from "../../../app/Icons";
import Button from "../../../components/Button";
import { useRefreshMonth } from "../../Mes/api";
import { plural, shortDate, type Account } from "../model";
import { Sheet, SheetActions } from "../shared";
import { accountName, batchStopped, batchTotal, confirmationIssue, linkError, suggestionKey, transferAmount, transferBody, type Suggestion } from "./model";

export default function Lote({ items, accounts, onClose, done, returnFocus }: {
  items: Suggestion[]; accounts: Account[]; onClose: () => void; done: (text: string) => void;
  returnFocus: { current: (() => HTMLElement | null) | null };
}) {
  const [count, setCount] = useState(0);
  const [running, setRunning] = useState(false);
  const [stopped, setStopped] = useState("");
  const busy = useRef(false);
  const refresh = useRefreshMonth();
  const total = items.length;
  const route = (item: Suggestion) => `de ${accountName(accounts, item.from_account_id)} para ${accountName(accounts, item.to_account_id)}`;
  const pair = (item: Suggestion) => `De ${accountName(accounts, item.from_account_id)} para ${accountName(accounts, item.to_account_id)}`;

  async function confirmAll(close: () => void) {
    if (busy.current || stopped) return;
    busy.current = true; setRunning(true);
    let confirmed = 0;
    try {
      for (const item of items) {
        let reason = confirmationIssue(item, accounts);
        if (!reason) {
          try {
            await postJson("/api/money/transfers", transferBody(item, null));
          } catch (failure) {
            reason = failure instanceof ApiError ? linkError(failure.code, "confirmar") ?? failure.message : "Não foi possível confirmar. Tente de novo.";
          }
        }
        if (reason) {
          const text = batchStopped(confirmed, total, route(item), transferAmount(item, accounts), reason);
          setStopped(text);
          done(text);
          return;
        }
        confirmed += 1;
        setCount(confirmed);
      }
      done(`${plural(total, "transferência confirmada", "transferências confirmadas")}. Os lançamentos saíram das entradas e das saídas do mês.`);
      close();
    } finally {
      busy.current = false; setRunning(false);
      void refresh();
    }
  }

  return <Sheet title={`Confirmar os ${total} pares de uma vez`} onClose={onClose} busy={running} returnFocus={returnFocus}>
    {(close) => <div className="sheet__body">
      <p>Cada par vira uma transferência e sai das entradas e das saídas do mês. Total: <b>{batchTotal(items, accounts)}</b>.</p>
      {/* A lista rola sozinha num lote grande: tabIndex deixa rolar pelo teclado. */}
      <ul className="money-list transfer-batch__list" tabIndex={0} aria-label={`${plural(total, "par", "pares")} que serão confirmados`}>{items.map((item) => <li key={suggestionKey(item)}>
        <div className="money-list__main">
          <span className="money-list__name">{pair(item)}</span>
          <span className="money-note">{shortDate(item.out_leg!.posted_on)} · {item.out_leg!.description_original} → {shortDate(item.in_leg!.posted_on)} · {item.in_leg!.description_original}</span>
        </div>
        <b className="money-list__value transfer-amount">{transferAmount(item, accounts)}</b>
      </li>)}</ul>
      <p className="money-status" role="status">{running ? `Confirmando ${Math.min(count + 1, total)} de ${total}…` : ""}</p>
      {stopped && <p className="notice notice--attention" role="alert"><Icon name="i-atencao" />{stopped}</p>}
      <SheetActions close={close} busy={running}>
        {!stopped && <Button variant="primary" aria-disabled={running || undefined} onClick={() => void confirmAll(close)}>{running ? "Confirmando…" : `Confirmar os ${total}`}</Button>}
      </SheetActions>
    </div>}
  </Sheet>;
}
