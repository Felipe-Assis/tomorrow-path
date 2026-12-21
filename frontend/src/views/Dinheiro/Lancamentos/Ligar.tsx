// "Ligar à compra" (F-1): estorno à compra original (decisão 60: ele passa a seguir a categoria da
// compra) e linha de IOF à compra internacional. Desligar é o mesmo PATCH com null. As candidatas são
// as despesas da mesma conta nos três últimos meses; a descrição só ordena e sugere, nunca esconde.
import { useEffect, useId, useRef, useState } from "react";
import { useQueries } from "@tanstack/react-query";
import { ApiError, patchJson, request } from "../../../api/client";
import { Icon } from "../../../app/Icons";
import Button from "../../../components/Button";
import type { TransactionPage } from "../api";
import { linkCandidates, linkEffect, linkInvite, looksIof } from "../Fatura/model";
import { money, shiftMonth, shortDate, type Category, type Currency, type Transaction } from "../model";
import "./Ligar.css";

/** `choosing` fica com a folha: enquanto a escolha está aberta, ela esconde categoria e revisão,
 *  para "Ligar à compra" ser a única primária e a escolha não se perder sem aviso. */
export function LinkPurchase({ item, currency, categories, done, choosing, setChoosing }: {
  item: Transaction; currency?: Currency; categories: Category[]; done: (result: Transaction, text: string) => void;
  choosing: boolean; setChoosing: (value: boolean) => void;
}) {
  const reversal = item.kind === "estorno";
  const linkedId = reversal ? item.reversal_of_id : item.iof_of_id;
  // Uma compra que já registra IOF não vira linha de IOF de outra.
  const eligible = reversal || (item.kind === "despesa" && (item.iof_of_id !== null || item.iof_mode === null));
  const [chosen, setChosen] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const id = useId();
  const legend = useRef<HTMLLegendElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const moved = useRef(false);
  // O botão que abre e a escolha se trocam na tela: o foco vai junto, nunca para o <body>.
  useEffect(() => {
    if (!moved.current) return;
    moved.current = false;
    (choosing ? legend.current : opener.current)?.focus();
  }, [choosing]);
  const toggle = (value: boolean) => { moved.current = true; setChoosing(value); };
  const months = [shiftMonth(item.competence_month, -2), shiftMonth(item.competence_month, -1), item.competence_month];
  const pages = useQueries({ queries: months.map((month) => {
    const params = { month, account_id: item.account_id, limit: 500, offset: 0 };
    return {
      queryKey: ["money", "transactions", params],
      queryFn: () => request<TransactionPage>(`/api/money/transactions?month=${month}&account_id=${item.account_id}&limit=500&offset=0`),
      // Na despesa comum, as compras da conta dizem se o convite merece destaque (há compra estrangeira?).
      enabled: eligible && (choosing || linkedId !== null || (!reversal && !looksIof(item))),
      retry: false,
    };
  }) });
  if (!eligible) return null;
  const pool = pages.flatMap((page) => page.data?.items ?? []);
  const loading = pages.some((page) => page.isPending);
  const failed = pages.some((page) => page.isError);
  const candidates = linkCandidates(item, pool).slice(0, 30);
  const names = new Map(categories.map((entry) => [entry.id, entry.name]));
  const linked = linkedId !== null ? pool.find((entry) => entry.id === linkedId) : undefined;
  const picked = candidates.find((entry) => entry.id === chosen);

  async function save(target: number | null) {
    if (busy) return;
    setBusy(true); setError("");
    try {
      const result = await patchJson<Transaction>(`/api/money/transactions/${item.id}`, { expected_revision: item.revision, [reversal ? "reversal_of_id" : "iof_of_id"]: target });
      done(result, target === null ? `${reversal ? "Estorno" : "IOF"} desligado da compra.` : `${reversal ? "Estorno" : "IOF"} ligado à compra.`);
    } catch (failure) {
      setError(failure instanceof ApiError && failure.code === "revision_conflict"
        ? "O lançamento mudou desde a última leitura. Feche e abra de novo para conferir."
        : failure instanceof ApiError ? failure.message : "Não foi possível salvar o vínculo. Tente de novo.");
    } finally { setBusy(false); }
  }

  const describe = (entry: Transaction) => `${entry.description_original}, ${shortDate(entry.posted_on)}, ${money(Math.abs(entry.amount_cents), currency)}`;
  if (linkedId !== null) {
    return <div className="link-purchase">
      <p><Icon name={reversal ? "i-estorno" : "i-cambio"} /> {`${reversal ? "Estorno" : "IOF"} ligado à compra ${linked ? describe(linked) : ""}`.trim()}.</p>
      {reversal && <p className="money-note">Desligado, o estorno fica com a categoria atual e aceita outra.</p>}
      {error && <p className="notice notice--attention" role="alert"><Icon name="i-atencao" />{error}</p>}
      <Button aria-disabled={busy || undefined} onClick={() => void save(null)}>{busy ? "Desligando…" : "Desligar da compra"}</Button>
    </div>;
  }
  if (!choosing && linkInvite(item, pool) === "discreto") {
    return <div className="link-purchase">
      <Button ref={opener} variant="ghost" className="link-purchase__quiet" onClick={() => toggle(true)}>Ligar como IOF de uma compra</Button>
    </div>;
  }
  if (!choosing) {
    return <div className="link-purchase">
      <p className="money-note">{reversal ? "Ligue o estorno à compra original para ele seguir a categoria dela."
        : looksIof(item) ? "Este lançamento parece ser o IOF de uma compra internacional. Ligue-o à compra."
        : "Se este lançamento é o IOF de uma compra internacional, ligue-o à compra."}</p>
      <Button ref={opener} onClick={() => toggle(true)}>Ligar à compra</Button>
    </div>;
  }
  return <fieldset className="link-purchase" aria-describedby={`${id}-effect`}>
    <legend ref={legend} tabIndex={-1}>{reversal ? "Compra que o estorno desfaz" : "Compra que pagou este IOF"}</legend>
    {loading && <p role="status">Carregando as compras desta conta…</p>}
    {failed && <p className="notice notice--attention" role="alert"><Icon name="i-atencao" />Não foi possível carregar as compras. Feche e tente de novo.</p>}
    {!loading && !failed && !candidates.length && <p>Nenhuma compra desta conta nos últimos três meses.</p>}
    {candidates.length > 0 && <div className="link-choices">{candidates.map((entry) => <label key={entry.id} className="link-choice">
      <input type="radio" name={`${id}-purchase`} value={entry.id} checked={chosen === entry.id} onChange={() => setChosen(entry.id)} />
      <span><b>{entry.description_original}</b><span className="money-note">{[shortDate(entry.posted_on), money(Math.abs(entry.amount_cents), currency),
        names.get(entry.category_id ?? 0) ?? "Sem categoria", entry.original_currency ? `original em ${entry.original_currency}` : null].filter(Boolean).join(" · ")}</span></span>
    </label>)}</div>}
    <p id={`${id}-effect`} className="money-note" role="status">{picked ? linkEffect(item, names.get(picked.category_id ?? 0), currency) : ""}</p>
    {error && <p className="notice notice--attention" role="alert"><Icon name="i-atencao" />{error}</p>}
    <div className="review__actions">
      <Button variant="primary" aria-disabled={busy || chosen === null || undefined} onClick={() => { if (chosen !== null) void save(chosen); }}>{busy ? "Ligando…" : "Ligar à compra"}</Button>
      <Button variant="ghost" aria-disabled={busy || undefined} onClick={() => { if (!busy) { toggle(false); setChosen(null); setError(""); } }}>Não ligar agora</Button>
    </div>
  </fieldset>;
}
