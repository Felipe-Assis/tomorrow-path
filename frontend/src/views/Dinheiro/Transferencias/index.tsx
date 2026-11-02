// Dinheiro › Transferências (F-2; ADR-04; 03 §4.1). O backend só sugere o par; nada vira transferência
// sem o clique em "Confirmar transferência". Confirmada, as pontas saem das entradas e das saídas do
// mês; desfeita (com a revisão lida), voltam para revisar. Não há estado "não é transferência" no
// backend, então a tela não inventa um: a sugestão some quando a pessoa confirma ou quando o
// lançamento muda. Pagamento de fatura confirma ligado a uma fatura que a pessoa vê (e escolhe, se
// houver mais de uma candidata).
import { useEffect, useRef, useState } from "react";
import { ApiError, del, postJson } from "../../../api/client";
import { Icon } from "../../../app/Icons";
import Button, { ButtonLink } from "../../../components/Button";
import EmptyState from "../../../components/EmptyState";
import PageHeader from "../../../components/PageHeader";
import { useRefreshMonth } from "../../Mes/api";
import { useAccounts } from "../api";
import { money, shortDate, type Account, type Transaction } from "../model";
import { LoadState, MoneyNav, Pill } from "../shared";
import { useInvoices, useSuggestions, useTransfers } from "./api";
import Lote from "./Lote";
import {
  accountName, batchTotal, confirmedCaption, highConfidence, invoiceCandidates, invoiceLabel, linkError, reasonText, suggestionKey, transferBody,
  transfersHeadline, type Invoice, type Suggestion, type Transfer,
} from "./model";
import "./Transferencias.css";

const amount = (cents: number) => money(BigInt(cents));

/** Uma ponta: data, descrição e conta; sem lançamento, diz que a outra conta ainda não tem o par. */
function Leg({ label, leg, account }: { label: string; leg: Transaction | null | undefined; account: string }) {
  return <p className="transfer-leg">
    <span className="transfer-leg__label">{label}</span>
    {leg ? <span>{shortDate(leg.posted_on)} · {leg.description_original} · {account}</span>
      : <span>{account} · sem lançamento importado nesta conta</span>}
  </p>;
}

export default function Transferencias() {
  const suggestions = useSuggestions();
  const transfers = useTransfers();
  const accounts = useAccounts();
  const items = suggestions.data ?? [];
  const confirmed = transfers.data ?? [];
  const payments = items.some((item) => item.reason === "pagamento_fatura");
  const invoices = useInvoices(payments);
  const refresh = useRefreshMonth();
  const [status, setStatus] = useState("");
  const [error, setError] = useState<{ key: string; text: string } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [chosen, setChosen] = useState<Record<string, number>>({});
  const busyRef = useRef(false);
  const pendingTitle = useRef<HTMLHeadingElement>(null);
  const confirmedTitle = useRef<HTMLHeadingElement>(null);
  const [focusTarget, setFocusTarget] = useState<"confirmar" | "desfazer" | null>(null);
  const [batch, setBatch] = useState<Suggestion[] | null>(null);
  const toPending = useRef<(() => HTMLElement | null) | null>(() => pendingTitle.current);

  const ready = suggestions.data && transfers.data && accounts.data;
  const title = ready ? transfersHeadline(items.length, suggestions.hasNextPage) : "Transferências";
  useEffect(() => { document.title = `${title} · TomorrowPath`; }, [title]);
  // Confirmar ou desfazer tira a linha da lista: depois de a lista nova aparecer, o foco vai para o
  // título da seção, não para o <body>.
  useEffect(() => {
    if (!focusTarget) return;
    (focusTarget === "confirmar" ? pendingTitle : confirmedTitle).current?.focus();
    setFocusTarget(null);
  }, [focusTarget]);

  async function run(key: string, action: "confirmar" | "desfazer", send: () => Promise<unknown>, done: string) {
    if (busyRef.current) return;
    busyRef.current = true; setBusy(key); setError(null); setStatus("");
    try {
      await send();
      setStatus(done);
      await refresh();
      setFocusTarget(action);
    } catch (failure) {
      const text = failure instanceof ApiError ? linkError(failure.code, action) ?? failure.message
        : action === "confirmar" ? "Não foi possível confirmar a transferência. Tente de novo." : "Não foi possível desfazer a transferência. Tente de novo.";
      setError({ key, text });
      if (failure instanceof ApiError && (failure.status === 409 || failure.status === 404)) void refresh();
    } finally { busyRef.current = false; setBusy(null); }
  }

  const confirm = (item: Suggestion, invoice: Invoice | null) => {
    const key = suggestionKey(item);
    return run(key, "confirmar", () => postJson("/api/money/transfers", transferBody(item, invoice)),
      "Transferência confirmada. As duas pontas saíram das entradas e das saídas do mês.");
  };
  const undo = (item: Transfer) => run(`t${item.id}`, "desfazer",
    () => del(`/api/money/transfers/${item.id}?expected_revision=${item.revision}`),
    "Transferência desfeita. Os lançamentos voltaram para revisar.");

  const names = accounts.data ?? [];
  const sure = highConfidence(items, names);
  const empty = ready && !items.length && !confirmed.length;
  return <>
    <PageHeader kicker="Dinheiro" title={title} long={Boolean(ready)} />
    <div className="money">
      <MoneyNav />
      <LoadState queries={[suggestions, transfers, accounts]} what="as transferências" staleTitle="Transferências desatualizadas" />
      <p className="money-status" role="status">{status}</p>
      {empty && <EmptyState art="02-dinheiro-sem-importacao" title="Nenhuma transferência para confirmar" action={{ label: "Ver lançamentos", to: "/dinheiro/lancamentos" }}>
        Quando o mesmo valor sai de uma conta sua e entra em outra, o par aparece aqui para você confirmar.
      </EmptyState>}
      {ready && !empty && <>
        <section aria-labelledby="transfers-pending">
          <h2 id="transfers-pending" ref={pendingTitle} tabIndex={-1}>Para confirmar</h2>
          <p className="money-note">Transferência entre contas suas não entra nas entradas nem nas saídas do mês.</p>
          {sure.length > 1 && <div className="transfer-batch">
            <p>{sure.length} pares com o mesmo valor, entre contas suas e com até 1 dia entre as pontas, somando {money(batchTotal(sure))}.</p>
            <Button variant="secondary" aria-disabled={busy !== null || undefined} onClick={() => { if (busy === null) setBatch(sure); }}>{`Confirmar as ${sure.length} de alta confiança`}</Button>
          </div>}
          {items.length ? <ul className="money-list transfer-list">{items.map((item) => {
            const key = suggestionKey(item);
            return <SuggestionRow key={key} item={item} accounts={names} invoices={invoices} busy={busy} chosen={chosen[key]}
              choose={(id) => setChosen((previous) => ({ ...previous, [key]: id }))}
              error={error?.key === key ? error.text : ""} confirm={confirm} />;
          })}</ul> : <p>Nenhuma transferência para confirmar.</p>}
          {suggestions.hasNextPage && <Button disabled={suggestions.isFetching} onClick={() => void suggestions.fetchNextPage()}>Ver mais sugestões</Button>}
        </section>
        <section aria-labelledby="transfers-done">
          <h2 id="transfers-done" ref={confirmedTitle} tabIndex={-1}>Confirmadas</h2>
          {confirmed.length ? <ul className="money-list transfer-list" aria-label={confirmedCaption(confirmed.length, transfers.hasNextPage)}>{confirmed.map((item) => {
            const from = accountName(names, item.from_account_id);
            const to = accountName(names, item.to_account_id);
            return <li key={item.id}>
              <div className="money-list__main">
                <span className="money-list__name">De {from} para {to}</span>
                <span><Pill tone="progress" icon="i-revisado">{item.kind === "pagamento_fatura" ? "Pagamento de fatura" : "Confirmada"}</Pill></span>
                <Leg label="Saída" leg={item.out_leg} account={from} />
                <Leg label="Entrada" leg={item.in_leg} account={to} />
                {error?.key === `t${item.id}` && <p className="notice notice--attention" role="alert"><Icon name="i-atencao" />{error.text}</p>}
              </div>
              <div className="money-list__side">
                <b className="money-list__value">{amount(item.amount_cents)}</b>
                <Button aria-label={`Desfazer a transferência de ${amount(item.amount_cents)} de ${from} para ${to}`} aria-disabled={busy !== null || undefined}
                  onClick={() => void undo(item)}>{busy === `t${item.id}` ? "Desfazendo…" : "Desfazer"}</Button>
              </div>
            </li>;
          })}</ul> : <p>Nenhuma transferência confirmada.</p>}
          {transfers.hasNextPage && <Button disabled={transfers.isFetching} onClick={() => void transfers.fetchNextPage()}>Ver mais transferências</Button>}
        </section>
      </>}
    </div>
    {batch && <Lote items={batch} accounts={names} returnFocus={toPending} onClose={() => setBatch(null)} done={setStatus} />}
  </>;
}

function SuggestionRow({ item, accounts, invoices, busy, chosen, choose, error, confirm }: {
  item: Suggestion; accounts: Account[]; invoices: ReturnType<typeof useInvoices>; busy: string | null; chosen: number | undefined;
  choose: (id: number) => void; error: string; confirm: (item: Suggestion, invoice: Invoice | null) => Promise<void>;
}) {
  const key = suggestionKey(item);
  const from = accountName(accounts, item.from_account_id);
  const to = accountName(accounts, item.to_account_id);
  const payment = item.reason === "pagamento_fatura";
  const candidates = payment ? invoiceCandidates(item, invoices.data ?? []) : [];
  const picked = candidates.length === 1 ? candidates[0] : candidates.find((entry) => entry.id === chosen) ?? null;
  const [missing, setMissing] = useState(false);
  const label = `Confirmar transferência de ${amount(item.amount_cents)} de ${from} para ${to}`;
  function press() {
    if (busy !== null) return;
    if (payment && !picked) { setMissing(true); document.getElementById(`${key}-invoice`)?.focus(); return; }
    void confirm(item, payment ? picked : null);
  }
  return <li id={`sugestao-${key}`}>
    <div className="money-list__main">
      <span className="money-list__name">De {from} para {to}</span>
      <Leg label="Saída" leg={item.out_leg} account={from} />
      <Leg label="Entrada" leg={item.in_leg} account={to} />
      <span className="money-note">Por que apareceu: {reasonText[item.reason]}</span>
      {payment && <PaymentInvoice id={`${key}-invoice`} item={item} invoices={invoices} candidates={candidates} chosen={chosen}
        choose={(id) => { setMissing(false); choose(id); }} missing={missing} />}
      {error && <p className="notice notice--attention" role="alert"><Icon name="i-atencao" />{error}</p>}
    </div>
    <div className="money-list__side">
      <b className="money-list__value">{amount(item.amount_cents)}</b>
      {(!payment || candidates.length > 0) && <Button variant="primary" aria-label={label} aria-disabled={busy !== null || undefined} onClick={press}>
        {busy === key ? "Confirmando…" : "Confirmar transferência"}</Button>}
    </div>
  </li>;
}

/** A fatura que o pagamento quita: uma candidata aparece para conferir; várias viram escolha; nenhuma
 *  pede a importação da fatura, sem botão de confirmar. */
function PaymentInvoice({ id, item, invoices, candidates, chosen, choose, missing }: {
  id: string; item: Suggestion; invoices: ReturnType<typeof useInvoices>; candidates: Invoice[]; chosen: number | undefined;
  choose: (id: number) => void; missing: boolean;
}) {
  if (invoices.isPending) return <p className="money-note" role="status">Procurando a fatura do cartão…</p>;
  if (invoices.isError) return <p className="notice notice--attention"><Icon name="i-atencao" />Não foi possível ler as faturas. Tente de novo mais tarde.</p>;
  const paid = `Pago agora: ${amount(item.amount_cents)}.`;
  if (!candidates.length) return <div className="transfer-invoice">
    <p className="money-note">Nenhuma fatura deste cartão perto desta data. Importe a fatura do cartão para confirmar o pagamento.</p>
    <ButtonLink to="/dinheiro/importar">Importar a fatura</ButtonLink>
  </div>;
  if (candidates.length === 1) return <p className="transfer-invoice money-note" id={id} tabIndex={-1}>Pagamento da {invoiceLabel(candidates[0]).replace(/^Fatura/, "fatura")}. {paid}</p>;
  return <fieldset className="transfer-invoice" id={id} tabIndex={-1} aria-describedby={missing ? `${id}-error` : undefined}>
    <legend>Qual fatura este pagamento quita? {paid}</legend>
    {candidates.map((entry) => <label key={entry.id} className="money-check">
      <input type="radio" name={id} value={entry.id} checked={chosen === entry.id} onChange={() => choose(entry.id)} />
      <span>{invoiceLabel(entry)}</span>
    </label>)}
    {missing && <p id={`${id}-error`} className="field__error" role="alert"><Icon name="i-erro" />Escolha a fatura antes de confirmar.</p>}
  </fieldset>;
}
