// Mês › Fechamento (F-17; draft mes-fechamento.html, crítica D7 iteração 6; voz, vocabulário do
// fechamento e tabela 6.4). Lê o estado da 1.9a; o mês fechado mostra só o snapshot gravado.
// "Fechar outubro" faz a revisão (contas e faturas cobertas, da própria MonthView) e o fechamento.
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { useQueries, useQueryClient } from "@tanstack/react-query";
import { ApiError, postJson, request } from "../../../api/client";
import type { components } from "../../../api/types";
import { categoryIcon } from "../../../app/categoryIcons";
import { monthLabel, parseMonth } from "../../../app/month";
import { Icon, type IconName } from "../../../app/Icons";
import { useStagedEntrance } from "../../../app/entrance";
import Button, { ButtonLink } from "../../../components/Button";
import EmptyState from "../../../components/EmptyState";
import StartLink, { StartTrail } from "../../Comecar/StartLink";
import ErrorState from "../../../components/ErrorState";
import PageHeader from "../../../components/PageHeader";
import { useAccounts, useCategories, useTransactions } from "../../Dinheiro/api";
import { money, perDayText, plural, shortDate, type Transaction } from "../../Dinheiro/model";
import { saveReview } from "../../Dinheiro/Lancamentos/parts";
import Rascunho from "../../Semana/Rascunho";
import { useFreeToday, useMonth, useRefreshMonth } from "../api";
import MesNav from "../MesNav";
import {
  categorySlug, closingHeadline, closingSub, closingTitle, exceededShare, futureInstallments, invoiceDates, pendingCounts,
  previewFlow, ruleConfirmLabel, stepNote, type MonthView,
} from "../model";
import Alerts from "./Alerts";
import { ReopenSheet, ReviewSheet } from "./Sheets";
import "../../Metas/Kit.css";
import "../Mes.css";

const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());
const clock = (iso: string) => new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));
const localDate = (iso: string) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date(iso));

interface Slice { key: string; name: string; cents: number; slug: string; over: number }

// "Sem categoria" e "Outros" não são uma categoria: usam o ícone de dinheiro.
const nameIcon = (name: string): IconName => (name === "Sem categoria" || name === "Outros" ? "i-dinheiro" : categoryIcon(name));

/** Saídas por categoria (revisadas e para revisar), as cinco maiores e o resto em "Outros". */
function slices(view: MonthView, names: Map<number, string>): Slice[] {
  const over = new Map(view.limits.filter((item) => item.exceeded_cents > 0).map((item) => [item.category_id, item.exceeded_cents]));
  const all = view.categories
    .map((item) => {
      const name = item.category_id === null ? "Sem categoria" : names.get(item.category_id) ?? "Categoria";
      const cents = item.flow.saidas_cents + item.flow.saidas_pendentes_cents;
      return { key: String(item.category_id), name, cents, slug: categorySlug(name), over: item.category_id === null ? 0 : exceededShare(cents, over.get(item.category_id) ?? 0) };
    })
    .filter((item) => item.cents > 0)
    .sort((a, b) => b.cents - a.cents);
  if (all.length <= 6) return all;
  const rest = all.slice(5).reduce((sum, item) => sum + item.cents, 0);
  return [...all.slice(0, 5), { key: "outros", name: "Outros", cents: rest, slug: "outros", over: 0 }];
}

function Step({ label, done, current, icon }: { label: string; done: boolean; current: boolean; icon: IconName }) {
  return <li className={`closing__step${done ? " closing__step--done" : ""}`} aria-current={current ? "step" : undefined}>
    <Icon name={done ? "i-concluido" : current ? icon : "i-circulo"} />{label}<span className="visually-hidden">, {done ? "concluído" : current ? "passo atual" : "próximo passo"}</span>
  </li>;
}

export default function Fechamento({ month }: { month: string }) {
  const label = monthLabel(parseMonth(month)!);
  const Name = `${label.name[0].toUpperCase()}${label.name.slice(1)}`;
  const client = useQueryClient();
  const query = useMonth(month);
  const categories = useCategories();
  const accounts = useAccounts();
  const transactions = useTransactions({ month, limit: 500, offset: 0 });
  const freeToday = useFreeToday(month === today().slice(0, 7));
  const refresh = useRefreshMonth();
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [reviewing, setReviewing] = useState<Transaction[] | null>(null);
  const [reopening, setReopening] = useState(false);
  const busyRef = useRef(false);
  const view = query.data;
  // As categorias em reais não provam ausência de lançamentos em USD ou de transferências.
  const liveFlow = view && previewFlow(view.flow);
  const needsMovements = view?.state === "importado" && !view.categories.length && !view.pending.length &&
    !view.invoices.length && !liveFlow?.entradas && !liveFlow?.saidas;
  // A consulta da competência pode manter o último total ao falhar uma atualização.
  const movementCount = transactions.isPlaceholderData ? undefined : transactions.data?.total;
  const showClosing = !!view && (!needsMovements || (movementCount ?? 0) > 0);
  const refreshingEvidence = query.fetchStatus !== "idle" || transactions.fetchStatus !== "idle";
  const checkingMovements = needsMovements && !transactions.isError && !showClosing &&
    (transactions.isPending || refreshingEvidence);
  const empty = needsMovements && !query.isError && !checkingMovements && transactions.isSuccess && movementCount === 0;
  const canClose = !needsMovements || (query.isSuccess && !query.isPlaceholderData && !refreshingEvidence &&
    transactions.isSuccess && (movementCount ?? 0) > 0);
  useStagedEntrance("mes-fechamento", showClosing || empty);
  const names = new Map((categories.data ?? []).map((item) => [item.id, item.name]));
  const accountName = (id: number) => (accounts.data ?? []).find((item) => item.id === id)?.name ?? "Conta";
  // A fatura leva o nome do banco do cartão ("Fatura do Nubank"), como no Hoje e no Calendário.
  // Dois cartões do mesmo banco passam ao nome da conta, que guarda os últimos dígitos; se o nome
  // também se repete, entra o vencimento e, por fim, um número, para as regiões terem nomes únicos.
  const repeated = (keys: string[], index: number) => keys.indexOf(keys[index]) !== keys.lastIndexOf(keys[index]);
  const list = query.data?.invoices ?? [];
  const owned = list.map((item) => (accounts.data ?? []).find((entry) => entry.id === item.account_id));
  const banks = owned.map((account) => (account ? account.institution ?? account.name : ""));
  const owners = banks.map((bank, index) => (repeated(banks, index) ? owned[index]?.name ?? bank : bank));
  const baseNames = owners.map((owner, index) => `fatura${owner ? ` do ${owner}` : ""}${!owner || repeated(owners, index) ? ` que vence ${shortDate(list[index].due_on)}` : ""}`);
  const invoices = list.map((item, index) => {
    const owner = owners[index] || null;
    const extra = repeated(baseNames, index) ? ` (${baseNames.slice(0, index + 1).filter((name) => name === baseNames[index]).length})` : "";
    const currency = item.currency ?? owned[index]?.currency;
    return { item, owner, currency, name: baseNames[index] + extra, label: `Fatura${owner ? ` do ${owner}` : ""} que vence ${shortDate(item.due_on)}${extra}` };
  });
  // Mesma chave do Rascunho: lê do cache para o rascunho do mês saber quais faturas esperam o preparo.
  const invoiceReviews = useQueries({ queries: invoices.map(({ item }) => ({
    queryKey: ["reviews", "fatura", String(item.id)],
    queryFn: () => request<components["schemas"]["ReviewStatus"]>(`/api/reviews/fatura/${item.id}`),
    retry: false,
  })) });
  const waitingInvoices = invoices.filter((_, index) => invoiceReviews[index]?.data?.pending).map((entry) => entry.name);
  const counts = view ? pendingCounts(view.pending) : null;
  const title = view && showClosing ? closingHeadline(view.flow, view.limits, names, label.name) : `Fechamento de ${label.name}`;
  useEffect(() => { document.title = `${title} · TomorrowPath`; }, [title]);

  const pendingIds = new Set(view?.pending.filter((item) => item.kind === "sem_categoria").map((item) => item.transaction_id) ?? []);
  const queue = (transactions.data?.items ?? []).filter((item) => pendingIds.has(item.id));
  const byRule = queue.filter((item) => item.review_state === "pendente" && item.category_source === "regra" && item.category_id !== null);
  const byHand = queue.filter((item) => !byRule.includes(item));
  const missingFromList = counts ? counts.transactions - queue.length : 0;

  async function run(action: () => Promise<string>) {
    if (busyRef.current) return;
    busyRef.current = true; setBusy(true); setError(""); setStatus("");
    try { setStatus(await action()); }
    catch (failure) { setError(failure instanceof ApiError ? failure.message : "Não foi possível salvar. Tente de novo."); }
    finally { busyRef.current = false; setBusy(false); void refresh(); }
  }
  const confirmRules = () => run(async () => {
    let saved = 0;
    for (const item of byRule) { await saveReview(item, item.category_id, "revisado"); saved += 1; }
    return `${plural(saved, "lançamento confirmado", "lançamentos confirmados")}.`;
  });
  const close = () => run(async () => {
    const reviewed = await postJson<MonthView>(`/api/rituals/months/${month}/review`, { expected_revision: view!.revision, account_ids: view!.account_ids, invoice_ids: view!.invoice_ids });
    client.setQueryData(["month", month], reviewed);
    client.setQueryData(["month", month], await postJson<MonthView>(`/api/rituals/months/${month}/close`, { expected_revision: reviewed.revision }));
    return `${Name} fechado.`;
  });
  async function reopen(reason: string) {
    const result = await postJson<MonthView>(`/api/rituals/months/${month}/reopen`, { expected_revision: view!.revision, reason });
    client.setQueryData(["month", month], result);
    setError(""); setStatus(`${Name} reaberto.`);
    void refresh();
  }

  const stale = query.isError && !!view;
  return <>
    <PageHeader kicker={`Mês · ${label.full}`} title={title} long={showClosing} sub={view && showClosing ? <>
      <span>{closingSub(view.flow, view.state, counts!.transactions)}</span>
      {view.state !== "fechado" && <><br /><small>O resumo soma só lançamentos de contas em reais. Contas em dólar também entram na revisão.</small></>}
    </> : undefined} />
    <MesNav month={month} />
    {(query.isPending || checkingMovements) && <div aria-busy="true"><p role="status">Carregando o fechamento…</p><div className="skeleton" aria-hidden="true"><span className="skeleton__line" /><span className="skeleton__line" /><span className="skeleton__line" /></div></div>}
    {query.isError && <ErrorState title={stale ? "Fechamento desatualizado" : "Não foi possível carregar o fechamento"} onRetry={() => void query.refetch()}>
      {stale && showClosing ? "Mostrando a última consulta. Tente de novo para atualizar." : "Confira se o TomorrowPath está aberto no PC e tente de novo."}
    </ErrorState>}
    {!query.isError && needsMovements && transactions.isError && <ErrorState title={showClosing ? "Lançamentos desatualizados" : "Não foi possível conferir os lançamentos"} onRetry={() => void transactions.refetch()}>
      {showClosing ? "A última consulta encontrou lançamentos. Atualize para confirmar a atividade e fechar o mês." : "Tente de novo para conferir os lançamentos deste mês."}
    </ErrorState>}
    {empty && <EmptyState more={<StartLink />} art="02-dinheiro-sem-importacao" title={`Nenhum lançamento em ${label.name}`} action={{ label: "Importar extrato ou fatura", to: `/mes/${month}/importacao` }} />}
    {showClosing && <StartTrail />}
    {showClosing && counts && content()}
    {empty && <Rascunho key={month} kind="mes" period={month} name={label.name} />}
    {(showClosing || empty) && <Button className="closing-refresh" onClick={() => { void query.refetch(); void transactions.refetch(); }} disabled={query.isFetching}>{query.isFetching ? "Atualizando o fechamento…" : "Atualizar o fechamento"}</Button>}
    {reviewing && <ReviewSheet items={reviewing} categories={categories.data ?? []} accounts={accounts.data ?? []} onReviewed={() => void refresh()}
      onClose={() => { setReviewing(null); void refresh(); }} />}
    {reopening && <ReopenSheet monthName={label.name} onReopen={reopen} onClose={() => setReopening(false)} />}
  </>;

  function content() {
    const data = view!;
    const c = counts!;
    const flow = previewFlow(data.flow);
    const parts = slices(data, names);
    const biggest = data.biggest_purchases ?? [];
    const total = parts.reduce((sum, item) => sum + item.cents, 0);
    const closed = data.state === "fechado";
    const nothing = !data.pending.length;
    const future = futureInstallments(data.installments, month);
    const exceeded = data.limits.filter((item) => item.exceeded_cents > 0);
    const covered = data.account_ids.map(accountName);
    const perDay = month === today().slice(0, 7) ? perDayText(freeToday.data) : null;
    const stateLine = closed
      ? `${Name} fechado${data.closed_at ? ` em ${shortDate(localDate(data.closed_at))} às ${clock(data.closed_at)}` : ""}, com investimentos até ${shortDate(data.as_of)}.`
      : c.transactions ? byRule.length ? `${byRule.length} já ${byRule.length === 1 ? "tem" : "têm"} categoria pela regra.` : ""
        : nothing ? "Nada para revisar." : "Resolva o que falta para fechar.";
    return <>
      <div className="closing-layout">
        <section className="stage" aria-label={`Folha de ${label.name}`} data-enter="2">
          <div className="stage__frame closing-sheet">
            <div className="month-banner" aria-hidden="true">
              <img className="month-banner__art" alt="" width={1440} height={360} src="/ilustracoes/05-mes-1440x360.png"
                srcSet="/ilustracoes/05-mes-390x260.png 390w, /ilustracoes/05-mes-768x320.png 768w, /ilustracoes/05-mes-1440x360.png 1440w"
                sizes="(max-width: 719px) 100vw, 60vw" />
            </div>
            <h2 className="visually-hidden">Sobra do mês</h2>
            <p className="closing-sheet__label">{flow.sobra < 0 ? "Falta no mês" : "Sobra do mês"}</p>
            <p className="closing-sheet__surplus tabular-nums">{money(Math.abs(flow.sobra))}</p>
            <p className="closing-sheet__flow tabular-nums"><span>Entradas <b>{money(flow.entradas)}</b></span><span>Saídas <b>{money(flow.saidas)}</b></span></p>
            {perDay && <p className="closing-sheet__label tabular-nums">Dá {perDay}</p>}
            {biggest.length > 0 && <section className="closing-top" aria-labelledby="closing-top-title">
              <h3 id="closing-top-title">As maiores compras do mês</h3>
              <ul>
                {biggest.map((item) => {
                  const name = item.category_id === null ? "Sem categoria" : names.get(item.category_id) ?? "Categoria";
                  return <li key={item.id} data-cat={categorySlug(name)}>
                    <span className="closing-top__what">
                      <span className="closing-top__name">{item.description_original}</span>
                      <span className="closing-top__meta">{shortDate(item.posted_on)} · <Icon name={nameIcon(name)} />{name}
                        {item.installment_count !== null && <span> · <Icon name="i-parcela" />Parcela 1 de {item.installment_count}</span>}</span>
                    </span>
                    <b className="tabular-nums">{money(item.net_cents)}</b>
                  </li>;
                })}
              </ul>
            </section>}
            {parts.length > 0 && <>
              <div className="category-bar" aria-hidden="true">
                {parts.map((item) => <span key={item.key} data-cat={item.slug} className={item.over ? "category-bar__seg category-bar__seg--over" : "category-bar__seg"}
                  style={{ flexGrow: item.cents / total, ...(item.over ? { "--over-from": `${100 - item.over}%` } : {}) } as CSSProperties} />)}
              </div>
              <ul className="category-key" aria-label={`Saídas de ${label.name} por categoria`}>
                {parts.map((item) => <li key={item.key} data-cat={item.slug}>
                  <span className="category-key__name"><Icon name={nameIcon(item.name)} />{item.name}</span>
                  <span className="tabular-nums">{money(item.cents)}{item.over > 0 && <span className="category-key__over"><Icon name="i-atencao" />passou do limite</span>}</span>
                </li>)}
              </ul>
            </>}
            <Alerts alerts={data.alerts} />
          </div>
        </section>
        <aside className="next-step next-step--stacked closing-next" aria-labelledby="closing-title" data-enter="3">
          <h2 className="next-step__title" id="closing-title">{closingTitle(data.state, c, label.name)}</h2>
          <ol className="closing" aria-label="Etapas">
            <Step label="Importado" done current={false} icon="i-importado" />
            <Step label={`Revisado: ${stepNote(c.transactions)}`} done={!c.transactions} current={c.transactions > 0} icon="i-atencao" />
            <Step label={closed ? "Fechado" : "A fechar"} done={closed} current={!closed && nothing && !c.transactions} icon="i-mes" />
          </ol>
          {stateLine && <p className="next-step__meta">{stateLine}</p>}
          {!closed && c.invoices > 0 && <ul className="closing-pending">{data.pending.filter((item) => item.kind === "fatura_sem_conciliar").map((item) => {
            const owner = invoices.find((entry) => entry.item.id === item.invoice_id)?.owner;
            return <li key={item.invoice_id}><span>{owner ? `Fatura do ${owner}` : "Fatura"} sem conciliar</span><ButtonLink to={`/dinheiro/faturas/${item.invoice_id}`}>Ver a fatura</ButtonLink></li>;
          })}</ul>}
          {!closed && c.imports > 0 && <p className="closing-pending">{plural(c.imports, "importação está", "importações estão")} com a prévia aberta. <ButtonLink to={`/mes/${month}/importacao`}>Ver a importação</ButtonLink></p>}
          {!closed && nothing && <p className="next-step__meta">Cobre {plural(covered.length, "conta", "contas")}: {covered.join(", ")}.{data.invoices.length > 0 && ` ${plural(data.invoices.length, "fatura conciliada", "faturas conciliadas")}.`}</p>}
          <div className="next-step__actions">
            {!closed && byHand.length > 0 && <Button variant="primary" aria-disabled={busy || undefined} onClick={() => { if (!busyRef.current) { setStatus(""); setReviewing(byHand); } }}>{byHand.length === 1 ? "Revisar o último lançamento" : `Revisar os ${byHand.length} lançamentos`}</Button>}
            {!closed && byRule.length > 0 && <Button className="closing-rule" variant={byHand.length ? "ghost" : "primary"} aria-disabled={busy || undefined} onClick={() => void confirmRules()}>{ruleConfirmLabel(byRule.length)}</Button>}
            {!closed && missingFromList > 0 && <ButtonLink to={`/dinheiro/lancamentos?mes=${month}&estado=revisar`}>Ver em Lançamentos</ButtonLink>}
            {!closed && nothing && <Button variant="primary" disabled={!canClose} aria-disabled={busy || undefined} onClick={() => void close()}>{busy ? "Fechando…" : `Fechar ${label.name}`}</Button>}
            {closed && <Button aria-disabled={busy || undefined} onClick={() => setReopening(true)}>{`Reabrir ${label.name}`}</Button>}
          </div>
          {error && <p className="notice notice--attention" role="alert"><Icon name="i-atencao" />{error}</p>}
          <p className="money-status" role="status">{status}</p>
        </aside>
      </div>
      <Rascunho key={month} kind="mes" period={month} name={label.name} others={waitingInvoices} />
      {invoices.length > 0 && <div className="month-invoices">
        {invoices.map(({ item, owner, currency, name, label: which }) => <div key={item.id} className="month-invoice">
          <p>{owner ? `Fatura do ${owner}` : "Fatura"} {currency
            ? <b className="tabular-nums">{money(item.informed_total_cents ?? item.items_total_cents, currency)}</b>
            : <span className="muted">{accounts.isPending ? "Carregando moeda…" : "Moeda indisponível"}</span>}<br />
            <span className="muted">{invoiceDates(item, today())}</span></p>
          <Rascunho kind="fatura" period={String(item.id)} name={name} label={which} />
        </div>)}
      </div>}
      {(exceeded.length > 0 || future.cents > 0) && <section className="month-support" aria-label="Limites e parcelas">
        {exceeded.map((item) => <p key={item.category_id} data-cat={categorySlug(names.get(item.category_id) ?? "")}>
          <b className="category-key__name"><Icon name={nameIcon(names.get(item.category_id) ?? "")} />{names.get(item.category_id) ?? "Categoria"}</b><br />Passou <span className="tabular-nums">{money(item.exceeded_cents)}</span> do limite.</p>)}
        {future.cents > 0 && <p>Parcelas futuras <b className="tabular-nums">{money(future.cents)}</b><br />
          <span className="muted">Até {future.last!.slice(0, 4) === month.slice(0, 4) ? monthLabel(parseMonth(future.last!)!).name : monthLabel(parseMonth(future.last!)!).full}</span></p>}
      </section>}
      <details className="fold closing-calc">
        <summary><Icon name="i-chevron" />Como calculamos</summary>
        {!closed && <p>Os totais incluem lançamentos revisados e ainda para revisar. O pagamento da fatura é uma transferência e não entra outra vez nas saídas.</p>}
        {data.limits.map((item) => <p key={item.category_id}>{names.get(item.category_id) ?? "Categoria"}: {money(item.spent_cents + item.pending_cents)} de {money(item.limit_cents)}.</p>)}
        {closed && <p>Os valores de {label.name} vêm do fechamento gravado e não mudam com importações novas.</p>}
      </details>
    </>;
  }
}
