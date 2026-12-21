// Dinheiro › Transferências (F-2; ADR-04; 03 §4.1). O backend só sugere o par; nada vira transferência
// sem o clique em "Confirmar transferência". Confirmada, as pontas saem das entradas e das saídas do
// mês; desfeita (com a revisão lida), voltam para revisar. Não há estado "não é transferência" no
// backend, então a tela não inventa um: a sugestão some quando a pessoa confirma ou quando o
// lançamento muda. Pagamento de fatura confirma ligado a uma fatura que a pessoa vê (e escolhe, se
// houver mais de uma candidata).
import { useQueryClient, type InfiniteData } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { ApiError, del, postJson } from "../../../api/client";
import { Icon } from "../../../app/Icons";
import Button, { ButtonLink } from "../../../components/Button";
import EmptyState from "../../../components/EmptyState";
import PageHeader from "../../../components/PageHeader";
import { useRefreshMonth } from "../../Mes/api";
import { useAccounts } from "../api";
import { shortDate, type Account, type Currency } from "../model";
import { LoadState, MoneyNav, Pill } from "../shared";
import { useInvoicePayments, useSuggestions, useTransferGroups, useTransfers } from "./api";
import Extrato from "./Extrato";
import Lote from "./Lote";
import {
  accountCurrency, accountName, batchTotal, confirmationIssue, confirmedCaption, confirmText, highConfidence, invoiceLabel, linkError,
  reasonText, suggestionKey, transferAmount, transferBody, transfersHeadline, withoutLegs, type Invoice, type Leg, type Suggestion, type Transfer,
} from "./model";
import "./Transferencias.css";

/** Uma ponta: data, descrição e conta; sem lançamento, diz que a outra conta ainda não tem o par. */
function LegLine({ label, leg, account }: { label: string; leg: Leg | null | undefined; account: string }) {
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
  const groups = useTransferGroups();
  const payments = useInvoicePayments();
  // O pagamento cuja fatura está no app é conferido em "Pagamentos de fatura", não duas vezes.
  const paying = new Set((payments.data ?? []).map((item) => item.leg.id));
  const items = (suggestions.data ?? []).filter((item) => !paying.has(item.out_transaction_id ?? -1));
  const waiting = (groups.data?.length ?? 0) + paying.size;
  const confirmed = transfers.data ?? [];
  const refresh = useRefreshMonth();
  const client = useQueryClient();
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

  const ready = suggestions.data && transfers.data && accounts.data && groups.data && payments.data;
  const title = ready ? transfersHeadline(items.length, suggestions.hasNextPage, waiting) : "Transferências";
  useEffect(() => { document.title = `${title} · TomorrowPath`; }, [title]);
  // Confirmar ou desfazer tira a linha da lista: depois de a lista nova aparecer, o foco vai para o
  // título da seção, não para o <body>.
  useEffect(() => {
    if (!focusTarget) return;
    (focusTarget === "confirmar" ? pendingTitle : confirmedTitle).current?.focus();
    setFocusTarget(null);
  }, [focusTarget]);

  async function run(key: string, action: "confirmar" | "desfazer", send: () => Promise<unknown>, done: string, drop: () => void) {
    if (busyRef.current) return;
    busyRef.current = true; setBusy(key); setError(null); setStatus("");
    try {
      await send();
      setStatus(done);
      // Se a recarga falhar, a lista lida já não mostra o que mudou.
      drop();
      await refresh();
      setFocusTarget(action);
    } catch (failure) {
      const text = failure instanceof ApiError ? linkError(failure.code, action) ?? failure.message
        : action === "confirmar" ? "Não foi possível confirmar a transferência. Tente de novo." : "Não foi possível desfazer a transferência. Tente de novo.";
      setError({ key, text });
      if (failure instanceof ApiError && (failure.status === 409 || failure.status === 404)) void refresh();
    } finally { busyRef.current = false; setBusy(null); }
  }

  const confirm = (item: Suggestion, invoice: Invoice | null) => run(suggestionKey(item), "confirmar",
    () => postJson("/api/money/transfers", transferBody(item, invoice)),
    item.out_leg && item.in_leg ? "Transferência confirmada. Os dois lançamentos saíram das entradas e das saídas do mês."
      : "Transferência confirmada. O lançamento saiu das entradas e das saídas do mês.",
    () => client.setQueryData<InfiniteData<Suggestion[]>>(["money", "transfer-suggestions"],
      (data) => data && { ...data, pages: data.pages.map((page) => withoutLegs(page, item)) }));
  const undo = (item: Transfer) => run(`t${item.id}`, "desfazer",
    () => del(`/api/money/transfers/${item.id}?expected_revision=${item.revision}`),
    "Transferência desfeita. Os lançamentos voltaram para revisar.",
    () => client.setQueryData<InfiniteData<Transfer[]>>(["money", "transfers"],
      (data) => data && { ...data, pages: data.pages.map((page) => page.filter((entry) => entry.id !== item.id)) }));

  const names = accounts.data ?? [];
  const sure = highConfidence(items, names);
  const empty = ready && !items.length && !confirmed.length && !waiting;
  return <>
    <PageHeader kicker="Dinheiro" title={title} long={Boolean(ready)} />
    <div className="money">
      <MoneyNav />
      <LoadState queries={[suggestions, transfers, accounts, groups, payments]} what="as transferências" staleTitle="Transferências desatualizadas" />
      <p className="money-status" role="status">{status}</p>
      {empty && <EmptyState art="02-dinheiro-sem-importacao" title="Os pares aparecem aqui" action={{ label: "Ver lançamentos", to: "/dinheiro/lancamentos" }}>
        Quando o mesmo valor sai de uma conta sua e entra em outra, você confere e confirma a transferência.
      </EmptyState>}
      {ready && <Extrato groups={groups.data ?? []} payments={payments.data ?? []} accounts={names} />}
      {ready && !empty && <>
        <section aria-labelledby="transfers-pending">
          <h2 id="transfers-pending" ref={pendingTitle} tabIndex={-1}>Para confirmar</h2>
          <p className="money-note">Transferência entre contas suas não entra nas entradas nem nas saídas do mês.</p>
          {/* O lote é a ação principal da tela quando aparece; cada linha fica com a secundária. */}
          {sure.length > 1 && <div className="transfer-batch">
            <p>{sure.length} pares com o mesmo valor, entre contas suas e com até {sure.some((item) => item.between_own_accounts) ? "3 dias" : "1 dia"} de diferença, somando {batchTotal(sure, names)}.</p>
            <Button variant="primary" aria-disabled={busy !== null || undefined} onClick={() => { if (busy === null) setBatch(sure); }}>{`Confirmar os ${sure.length} pares de uma vez`}</Button>
          </div>}
          {items.length ? <ul className="money-list transfer-list">{items.map((item) => {
            const key = suggestionKey(item);
            return <SuggestionRow key={key} item={item} accounts={names} busy={busy} chosen={chosen[key]}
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
            const amount = transferAmount(item, names);
            return <li key={item.id}>
              <div className="money-list__main">
                <span className="money-list__name">De {from} para {to}</span>
                <span><Pill tone="progress" icon="i-revisado">{item.kind === "pagamento_fatura" ? "Pagamento de fatura" : "Confirmada"}</Pill></span>
                <LegLine label="Saída" leg={item.out_leg} account={from} />
                <LegLine label="Entrada" leg={item.in_leg} account={to} />
                {error?.key === `t${item.id}` && <p className="notice notice--attention" role="alert"><Icon name="i-atencao" />{error.text}</p>}
              </div>
              <div className="money-list__side">
                <b className="money-list__value transfer-amount">{amount}</b>
                <Button aria-label={`Desfazer a transferência de ${amount} de ${from} para ${to}`} aria-disabled={busy !== null || undefined}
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

function SuggestionRow({ item, accounts, busy, chosen, choose, error, confirm }: {
  item: Suggestion; accounts: Account[]; busy: string | null; chosen: number | undefined;
  choose: (id: number) => void; error: string; confirm: (item: Suggestion, invoice: Invoice | null) => Promise<void>;
}) {
  const key = suggestionKey(item);
  const from = accountName(accounts, item.from_account_id);
  const to = accountName(accounts, item.to_account_id);
  const payment = item.reason === "pagamento_fatura";
  const toCurrency = accountCurrency(accounts, item.to_account_id);
  const destination = toCurrency && item.reason === "investimento" && item.out_leg && item.in_transaction_id === null
    ? `${to} (${toCurrency})` : to;
  const issue = confirmationIssue(item, accounts);
  const candidates = payment && !issue ? item.invoice_candidates ?? [] : [];
  const picked = candidates.length === 1 ? candidates[0] : candidates.find((entry) => entry.id === chosen) ?? null;
  const [missing, setMissing] = useState(false);
  const amount = transferAmount(item, accounts);
  const text = confirmText(item, picked);
  const label = payment ? `${text}: ${amount}, de ${from} para ${to}` : `${text} de ${amount} de ${from} para ${destination}`;
  function press() {
    if (busy !== null) return;
    if (payment && !picked) { setMissing(true); document.getElementById(`${key}-invoice`)?.focus(); return; }
    void confirm(item, payment ? picked : null);
  }
  const action = !issue && (!payment || candidates.length > 0) && <Button aria-label={label} aria-disabled={busy !== null || undefined} onClick={press}>
    {busy === key ? "Confirmando…" : text}</Button>;
  // Com várias faturas, o botão vem depois da pergunta que ele exige, também no desktop.
  const afterChoice = candidates.length > 1;
  return <li id={`sugestao-${key}`}>
    <div className="money-list__main">
      <span className="money-list__name">De {from} para {destination}</span>
      <LegLine label="Saída" leg={item.out_leg} account={from} />
      <LegLine label="Entrada" leg={item.in_leg} account={to} />
      <span className="money-note">Por que apareceu: {reasonText[item.reason]}</span>
      {payment && !issue && toCurrency && <PaymentInvoice id={`${key}-invoice`} amount={amount} currency={toCurrency} candidates={candidates} chosen={chosen}
        choose={(id) => { setMissing(false); choose(id); }} missing={missing} />}
      {issue && <p className="notice notice--attention"><Icon name="i-atencao" />{issue}</p>}
      {error && <p className="notice notice--attention" role="alert"><Icon name="i-atencao" />{error}</p>}
      {afterChoice && <div className="transfer-action">{action}</div>}
    </div>
    <div className="money-list__side">
      <b className="money-list__value transfer-amount">{amount}</b>
      {!afterChoice && action}
    </div>
  </li>;
}

/** A fatura que o pagamento quita: uma candidata aparece para conferir; várias viram escolha; nenhuma
 *  pede a importação da fatura, sem botão de confirmar. */
function PaymentInvoice({ id, amount, currency, candidates, chosen, choose, missing }: {
  id: string; amount: string; currency: Currency; candidates: Invoice[]; chosen: number | undefined; choose: (id: number) => void; missing: boolean;
}) {
  const paid = `Pago agora: ${amount}.`;
  if (!candidates.length) return <div className="transfer-invoice">
    <p className="money-note">Nenhuma fatura deste cartão perto desta data. Importe a fatura do cartão para confirmar o pagamento.</p>
    <ButtonLink to="/dinheiro/importar">Importar a fatura</ButtonLink>
  </div>;
  if (candidates.length === 1) return <p className="transfer-invoice" id={id} tabIndex={-1}>Pagamento da {invoiceLabel(candidates[0], currency).replace(/^Fatura/, "fatura")}. {paid}</p>;
  return <fieldset className="transfer-invoice" id={id} tabIndex={-1} aria-describedby={missing ? `${id}-error` : undefined}>
    <legend>Qual fatura este pagamento quita? {paid}</legend>
    {candidates.map((entry) => <label key={entry.id} className="money-check">
      <input type="radio" name={id} value={entry.id} checked={chosen === entry.id} onChange={() => choose(entry.id)} />
      <span>{invoiceLabel(entry, currency)}</span>
    </label>)}
    {missing && <p id={`${id}-error`} className="field__error" role="alert"><Icon name="i-erro" />Escolha a fatura antes de confirmar.</p>}
  </fieldset>;
}
