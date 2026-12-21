// Dinheiro › Lançamentos (F-10 a F-18; 03 §6 e §7). Destino do "Revisar os N lançamentos" do Mês:
// a fila fica na própria tela (decisão 11), um lançamento por vez, e a correção oferece a regra
// com o alcance antes de gravar (03 §4.1). Mês e filtros moram na URL.
import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { ApiError, postJson } from "../../../api/client";
import { currentMonth, monthLabel, parseMonth } from "../../../app/month";
import { Icon } from "../../../app/Icons";
import Button, { ButtonLink } from "../../../components/Button";
import EmptyState from "../../../components/EmptyState";
import StartLink, { StartTrail } from "../../Comecar/StartLink";
import PageHeader from "../../../components/PageHeader";
import Propostas from "../../Propostas";
import { useAccounts, useCategories, useLimits, useRefreshMoney, useTransactions, useTransactionPages, type RulePreview } from "../api";
import { ledgerFilters, ledgerSearch, money, shiftMonth, shortDate, transactionsHeadline, type LedgerFilters, type Transaction } from "../model";
import { LoadState, MoneyNav, Pill } from "../shared";
import { useSuggestedIds } from "../Transferencias/api";
import { suggestedIds } from "../Transferencias/model";
import { Amount, categoryOptions, Details, MaybeTransfer, RuleOffer, saveReview, State, SuggestCategory, TransactionSheet, type Offer } from "./parts";

import Repetidos from "./Repetidos";
import ResolverRapido from "./ResolverRapido";

export default function Lancamentos() {
  const location = useLocation();
  const navigate = useNavigate();
  const filters = ledgerFilters(new URLSearchParams(location.search), currentMonth(new Date()));
  const { month } = filters;
  const label = monthLabel(parseMonth(month)!);
  const accounts = useAccounts();
  const categories = useCategories();
  const limits = useLimits(month);
  const pending = useTransactions({ month, review_state: "pendente", account_id: filters.accountId, category_id: filters.categoryId, limit: 500, offset: 0 });
  const ledger = useTransactionPages({
    month, review_state: filters.state === "revisar" ? "pendente" : filters.state === "revisados" ? "revisado" : null,
    account_id: filters.accountId, category_id: filters.categoryId,
  });
  const everything = useTransactions({ month, limit: 1, offset: 0 });
  // Aviso de transferência (F-2): sem a leitura, a tela segue sem o aviso.
  const transferHints = useSuggestedIds();
  const suggested = suggestedIds(transferHints.data ?? []);
  const refresh = useRefreshMoney();
  const [done, setDone] = useState<Set<number>>(new Set());
  const [skipped, setSkipped] = useState<Set<number>>(new Set());
  const [choice, setChoice] = useState<Record<number, string>>({});
  const [offer, setOffer] = useState<Offer | null>(null);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState<Transaction | null>(null);
  const focusQueue = useRef(false);
  const queueTitle = useRef<HTMLHeadingElement>(null);
  const ledgerTitle = useRef<HTMLHeadingElement>(null);
  const returnFocus = useRef<(() => HTMLElement | null) | null>(null);

  const names = new Map((categories.data ?? []).map((item) => [item.id, item.name]));
  const accountsById = new Map((accounts.data ?? []).map((item) => [item.id, item]));
  const queue = (pending.data?.items ?? []).filter((item) => !done.has(item.id));
  const waiting = queue.filter((item) => !skipped.has(item.id));
  const current = waiting[0] ?? queue[0];
  const currentAccount = current && accountsById.get(current.account_id);
  const pendingCount = Math.max(0, (pending.data?.total ?? 0) - [...done].filter((id) => pending.data?.items.some((item) => item.id === id)).length);
  const ready = pending.data && everything.data && categories.data && accounts.data;
  const title = ready ? transactionsHeadline({ pending: pendingCount, total: everything.data.total, monthName: label.name }) : "Lançamentos";
  useEffect(() => { document.title = `${title} · TomorrowPath`; }, [title]);
  useEffect(() => {
    if (focusQueue.current && current) { focusQueue.current = false; queueTitle.current?.focus(); }
  }, [current]);
  // Ao trocar de mês, a fila e as escolhas da revisão anterior não valem mais.
  useEffect(() => { setDone(new Set()); setSkipped(new Set()); setOffer(null); }, [month]);
  useEffect(() => { setDone(new Set()); }, [pending.dataUpdatedAt]);

  function setFilters(next: Partial<LedgerFilters>) {
    const search = ledgerSearch({ ...filters, ...next });
    const quick = new URLSearchParams(location.search).get("resolver") === "rapido";
    navigate({ search: `?${search}${quick ? "&resolver=rapido" : ""}` }, { replace: true });
  }

  async function suggest(result: Transaction) {
    if (!result.rule_suggestion) return;
    const suggestion = result.rule_suggestion;
    setOffer({ suggestion, total: null, preview: null, key: `${result.id}-${result.revision}` });
    try {
      const preview = await postJson<RulePreview>("/api/money/category-rules/preview", { rule: suggestion, limit: 500 });
      const items = preview.items.filter((item) => item.transaction_id !== result.id);
      setOffer((previous) => previous?.suggestion === suggestion ? { ...previous, total: items.length, preview: { ...preview, items } } : previous);
    } catch {
      setOffer((previous) => previous?.suggestion === suggestion ? { ...previous, total: 0 } : previous);
    }
  }

  async function review() {
    if (!current || busy) return;
    setBusy(true); setError(""); setStatus("");
    const picked = choice[current.id] ?? (current.category_id ? String(current.category_id) : "");
    try {
      const result = await saveReview(current, picked ? Number(picked) : null, "revisado");
      focusQueue.current = true;
      setDone((previous) => new Set(previous).add(current.id));
      setStatus(`${current.description_original} revisado.`);
      void suggest(result);
      void refresh();
    } catch (failure) {
      setError(failure instanceof ApiError ? failure.message : "Não foi possível revisar o lançamento. Tente de novo.");
      if (failure instanceof ApiError && failure.status === 409) void refresh();
    } finally { setBusy(false); }
  }

  function skip() {
    if (!current) return;
    focusQueue.current = true;
    setSkipped((previous) => waiting.length <= 1 ? new Set() : new Set(previous).add(current.id));
    if (waiting.length <= 1) queueTitle.current?.focus();
  }

  const flow = limits.data?.flow;
  const sub = flow ? `Entradas revisadas ${money(flow.entradas_cents)} · Saídas revisadas ${money(flow.saidas_cents)}${flow.saidas_pendentes_cents ? ` · ${money(Math.abs(flow.saidas_pendentes_cents))} para revisar` : ""}` : undefined;
  const options = current && categories.data ? categoryOptions(current, categories.data) : [];
  const position = current ? (pending.data?.items.filter((item) => !done.has(item.id)).findIndex((item) => item.id === current.id) ?? 0) + 1 : 0;
  const rows = ledger.data?.items ?? [];

  return <>
    <PageHeader kicker={`Dinheiro · ${label.full}`} title={title} long={Boolean(ready)} sub={ready ? sub : undefined} />
    <div className="money">
      <MoneyNav />
      <Propostas key={month} kind="categoria" month={month} />
      <div className="money-month">
        <Button aria-label="Mês anterior" disabled={month === "0002-01"} onClick={() => setFilters({ month: shiftMonth(month, -1) })}>‹</Button>
        <h2>{label.full}</h2>
        <Button aria-label="Próximo mês" disabled={month === "9998-12"} onClick={() => setFilters({ month: shiftMonth(month, 1) })}>›</Button>
      </div>
      <LoadState queries={[pending, everything, ledger, categories, accounts]} what="os lançamentos" staleTitle="Lançamentos desatualizados" />
      {ready && <Repetidos categories={categories.data} accounts={accounts.data} />}
      {ready && everything.data.total === 0 && <EmptyState more={<StartLink />} art="02-dinheiro-sem-importacao" title={`Nenhum lançamento em ${label.name}`} action={{ label: "Importar o OFX do mês", to: `/mes/${currentMonth(new Date())}/importacao` }} />}
      {ready && everything.data.total > 0 && <>
        <StartTrail />
        {offer && <RuleOffer key={offer.key} offer={offer} names={names} onDone={(text) => {
          setOffer(null);
          if (text) { setStatus(text); void refresh(); }
          queueTitle.current?.focus();
        }} />}
        <ResolverRapido key={`${month}-${filters.accountId}-${filters.categoryId}`} items={pending.data?.items ?? []} total={pending.data?.total ?? 0}
          categories={categories.data} accounts={accounts.data} fetching={pending.isFetching || pending.isError} openInitially={new URLSearchParams(location.search).get("resolver") === "rapido"} />
        <section className="stage" aria-labelledby="queue-label">
          <div className="stage__frame review">
            <h2 id="queue-label" className="visually-hidden">Para revisar</h2>
            {current ? <>
              <div className="review__head">
                <Pill tone="attention" icon="i-atencao">Para revisar</Pill>
                <span className="review__count">{position} de {pendingCount}</span>
              </div>
              <h3 className="review__title" ref={queueTitle} tabIndex={-1}>{current.description_original}</h3>
              <p className="review__amount"><Amount item={current} currency={currentAccount?.currency} /></p>
              <p className="review__facts"><span>{shortDate(current.posted_on)}</span>
                <Details item={current} category={names.get(current.category_id ?? 0)} account={currentAccount?.name} currency={currentAccount?.currency} /></p>
              <div className="review__form">
                {current.reversal_of_id !== null && <p className="money-note">O estorno segue a categoria da compra.</p>}
                {options.length > 0 && <div className="field"><label className="field__label" htmlFor="queue-category">Categoria</label>
                  <select id="queue-category" className="field__control" value={choice[current.id] ?? (current.category_id ? String(current.category_id) : "")}
                    onChange={(event) => setChoice((previous) => ({ ...previous, [current.id]: event.target.value }))}>
                    <option value="">Sem categoria</option>
                    {options.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                  </select></div>}
                <SuggestCategory item={current} onUse={(id) => setChoice((previous) => ({ ...previous, [current.id]: String(id) }))} />
                {/* O aviso de transferência vem antes da ação: a pessoa lê antes de marcar como revisado. */}
                {suggested.has(current.id) ? <MaybeTransfer /> : current.kind === "transferencia" && <p className="money-note">Transferência entre contas próprias é revisada quando o par está confirmado.</p>}
                <div className="review__actions">
                  <Button variant="primary" aria-disabled={busy || undefined} onClick={() => void review()}>{busy ? "Salvando…" : "Marcar como revisado"}</Button>
                  {pendingCount > 1 && <Button variant="ghost" onClick={skip}>Pular por agora</Button>}
                </div>
              </div>
              {error && <p className="notice notice--attention" role="alert"><Icon name="i-atencao" />{error}</p>}
            </> : <>
              <h3 className="review__title" ref={queueTitle} tabIndex={-1}>{`Nenhum lançamento de ${label.name} para revisar.`}</h3>
              <p>Com tudo revisado, o fechamento do mês fica com os totais definitivos.</p>
              <div className="review__actions"><ButtonLink variant="primary" to={`/mes/${month}`}>{`Ver ${label.name} no calendário`}</ButtonLink></div>
            </>}
            <p className="money-status" role="status">{status}</p>
          </div>
        </section>
        <section aria-labelledby="ledger-title">
          <h2 id="ledger-title" ref={ledgerTitle} tabIndex={-1}>Todos os lançamentos</h2>
          <div className="money-toolbar">
            <div className="field"><label className="field__label" htmlFor="filter-state">Situação</label>
              <select id="filter-state" className="field__control" value={filters.state} onChange={(event) => setFilters({ state: event.target.value as LedgerFilters["state"] })}>
                <option value="todos">Todos</option><option value="revisar">Para revisar</option><option value="revisados">Revisados</option>
              </select></div>
            <div className="field"><label className="field__label" htmlFor="filter-account">Conta</label>
              <select id="filter-account" className="field__control" value={filters.accountId ?? ""} onChange={(event) => setFilters({ accountId: event.target.value ? Number(event.target.value) : null })}>
                <option value="">Todas</option>
                {(accounts.data ?? []).filter((item) => item.kind !== "investimento").map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
              </select></div>
            <div className="field"><label className="field__label" htmlFor="filter-category">Categoria</label>
              <select id="filter-category" className="field__control" value={filters.categoryId ?? ""} onChange={(event) => setFilters({ categoryId: event.target.value ? Number(event.target.value) : null })}>
                <option value="">Todas</option>
                {[...(categories.data ?? [])].sort((a, b) => a.name.localeCompare(b.name, "pt-BR")).map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
              </select></div>
          </div>
          {rows.length ? <div className="ledger-box"><table className="ledger">
            <caption>{`Lançamentos de ${label.name}`}{ledger.data && ledger.data.total > rows.length ? `, ${rows.length} de ${ledger.data.total}` : ""}</caption>
            <thead><tr><th scope="col">Data</th><th scope="col">Lançamento</th><th scope="col">Situação</th><th scope="col" className="ledger__num">Valor</th><th scope="col"><span className="visually-hidden">Ação</span></th></tr></thead>
            <tbody>{rows.map((item) => {
              const account = accountsById.get(item.account_id);
              return <tr key={item.id}>
                <td className="ledger__date">{shortDate(item.posted_on)}</td>
                <td className="ledger__item"><div className="ledger__desc">{item.description_original}</div>
                  <Details item={item} category={names.get(item.category_id ?? 0)} account={account?.name} currency={account?.currency} />
                  {suggested.has(item.id) && <span className="ledger__meta"><span><Icon name="i-banco" /> Pode ser transferência entre contas suas</span></span>}</td>
                <td className="ledger__state"><State item={item} /></td>
                <td className="ledger__num"><Amount item={item} currency={account?.currency} /></td>
                <td className="ledger__action"><Button variant="ghost" aria-label={`${item.review_state === "pendente" ? "Revisar" : "Editar"} ${item.description_original}`}
                  onClick={() => { returnFocus.current = null; setEditing(item); }}>{item.review_state === "pendente" ? "Revisar" : "Editar"}</Button></td>
              </tr>;
            })}</tbody>
          </table></div> : ledger.data && <p>Nenhum lançamento com estes filtros.</p>}
          {ledger.hasNextPage && <Button disabled={ledger.isFetching} onClick={() => void ledger.fetchNextPage()}>Ver mais lançamentos</Button>}
        </section>
      </>}
    </div>
    {editing && categories.data && accounts.data && <TransactionSheet item={editing} suggested={suggested.has(editing.id)} categories={categories.data} accounts={accounts.data} returnFocus={returnFocus} onClose={() => setEditing(null)}
      saved={(result, text) => {
        setDone((previous) => { const next = new Set(previous); next.delete(result.id); return next; });
        setStatus(text);
        // Revisado com o filtro "Para revisar", a linha some: o foco vai para o título da lista.
        if (filters.state !== "todos") returnFocus.current = () => ledgerTitle.current;
        void suggest(result);
        void refresh();
      }} />}
  </>;
}
