import FormInput from "../../../components/FormInput";
// Dinheiro › Fatura (F-1; ADR-04; 03 §4.1 e §6). Destino do "Ver a fatura" do Fechamento: mostra o
// total impresso contra a soma dos lançamentos ligados e concilia pelo único PATCH que concilia.
// A diferença na tela é só leitura; quem recusa é o backend, e a tela mostra o motivo sem esconder
// o botão. Com lançamento para revisar ou sem total impresso a recusa é certa, então a primária vira
// o que destrava. Mês fechado: a tela diz isso e não oferece mudança.
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ApiError, patchJson, request } from "../../../api/client";
import type { components } from "../../../api/types";
import { Icon } from "../../../app/Icons";
import Button, { ButtonLink } from "../../../components/Button";
import EmptyState from "../../../components/EmptyState";
import PageHeader from "../../../components/PageHeader";
import { useRefreshMonth } from "../../Mes/api";
import { useAccounts, useCategories } from "../api";
import { money, plural, shortDate, type Currency } from "../model";
import { Amount, State, exchange } from "../Lancamentos/parts";
import { FieldError, LoadState, MoneyNav, Pill, Sheet, SheetActions } from "../shared";
import { useInstallments, useInvoice, usePurchases } from "./api";
import {
  installmentLabel, invoiceChanges, invoiceDifference, invoiceForm, invoiceHeadline, invoiceOwner, invoiceStep, iofNote, linkNote,
  monthName, reconcileError, reconciledOn, type Invoice, type InvoiceForm,
} from "./model";
import Parcelas from "./Parcelas";
import "../../Metas/Kit.css";
import "./Fatura.css";

type MonthView = components["schemas"]["MonthView"];

export default function Fatura() {
  const raw = useParams().id ?? "";
  const id = /^[1-9]\d{0,15}$/.test(raw) ? Number(raw) : null;
  return id === null ? <Missing /> : <InvoiceScreen key={id} id={id} />;
}

function Missing() {
  useEffect(() => { document.title = "Fatura · TomorrowPath"; }, []);
  return <>
    <PageHeader kicker="Dinheiro" title="Fatura" />
    <div className="money">
      <MoneyNav />
      <EmptyState art="02-dinheiro-sem-importacao" title="Fatura não encontrada" action={{ label: "Importar extrato ou fatura", to: "/dinheiro/importar" }}>
        Importe a fatura do cartão para ver as compras, as parcelas e o vencimento.
      </EmptyState>
    </div>
  </>;
}

function difference(cents: bigint | null, currency: Currency): string {
  if (cents === null) return "Sem o total impresso";
  if (cents === 0n) return "Nenhuma";
  return cents > 0n ? `${money(cents, currency)} a mais no total impresso` : `${money(-cents, currency)} a mais nos lançamentos`;
}

function InvoiceScreen({ id }: { id: number }) {
  const invoice = useInvoice(id);
  const accounts = useAccounts();
  const categories = useCategories();
  const month = invoice.data?.competence_month;
  // Mesma chave e mesma leitura do Fechamento (useMonth), só esperando o mês da fatura.
  const monthView = useQuery({ queryKey: ["month", month], queryFn: () => request<MonthView>(`/api/rituals/months/${month}`), enabled: Boolean(month), retry: false });
  const installments = useInstallments(month);
  const purchases = usePurchases(invoice.data?.account_id);
  const refresh = useRefreshMonth();
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(false);
  const busyRef = useRef(false);
  const actions = useRef<HTMLDivElement>(null);
  const focusNext = useRef(false);

  const received = invoice.data;
  const account = accounts.data?.find((item) => item.id === received?.account_id);
  const currency = received?.currency ?? account?.currency ?? "BRL";
  const data = received && { ...received, currency };
  const missing = invoice.error instanceof ApiError && invoice.error.status === 404;
  const owner = data && accounts.data ? invoiceOwner(data, accounts.data) : null;
  const pending = data ? data.items.filter((item) => item.kind !== "transferencia" && item.review_state === "pendente").length : 0;
  const ready = data && accounts.data && categories.data && monthView.data;
  const title = ready ? invoiceHeadline(data, pending) : "Fatura";
  const closed = monthView.data?.state === "fechado";
  const step = ready ? invoiceStep(data, pending, closed) : null;
  const kind = step?.kind;
  useEffect(() => { document.title = `${title} · TomorrowPath`; }, [title]);
  // Conciliar tira o botão da tela: o foco vai para a primária do passo seguinte, não para o <body>.
  useEffect(() => {
    if (!focusNext.current || !kind) return;
    focusNext.current = false;
    actions.current?.querySelector<HTMLElement>(".button--primary")?.focus();
  }, [kind]);
  if (missing) return <Missing />;

  const name = month ? monthName(month) : "";
  const day = data ? reconciledOn(data) : null;
  const diff = data ? invoiceDifference(data) : null;
  const closing = `/mes/${month}/fechamento`;
  const categoryNames = new Map((categories.data ?? []).map((item) => [item.id, item.name]));
  // Compras parceladas só se afirmam ausentes depois das duas leituras.
  const parcels = installments.data && purchases.data ? "ready" : installments.isError || purchases.isError ? "error" : "loading";

  async function reconcile(current: Invoice) {
    if (busyRef.current) return;
    busyRef.current = true; focusNext.current = false; setBusy(true); setError(""); setStatus("");
    try {
      await patchJson<Invoice>(`/api/money/invoices/${current.id}`, { expected_revision: current.revision, reconcile: true });
      setStatus("Fatura conciliada.");
      focusNext.current = true;
      await refresh();
    } catch (failure) {
      if (!(failure instanceof ApiError)) setError("Não foi possível conciliar a fatura. Tente de novo.");
      else setError(reconcileError(failure.code, current, pending) ?? failure.message);
      if (failure instanceof ApiError && failure.status === 409) void refresh();
    } finally { busyRef.current = false; setBusy(false); }
  }

  const sub = data ? `Fecha ${shortDate(data.closes_on)} · vence ${shortDate(data.due_on)}` : undefined;
  return <>
    <PageHeader kicker={`Dinheiro · ${owner ? `Fatura do ${owner}` : "Fatura"}${name ? ` de ${name}` : ""}`} title={title} long={Boolean(ready)} sub={ready ? sub : undefined} />
    <div className="money">
      <MoneyNav />
      <LoadState queries={[invoice, accounts, categories, monthView, installments, purchases]} what="a fatura" staleTitle="Fatura desatualizada" />
      {ready && step && <>
        <section className="next-step invoice-next" aria-labelledby="invoice-next">
          <div className="next-step__body">
            <span>{day ? <Pill tone="progress" icon="i-revisado">Conciliada em {day}</Pill> : <Pill tone="attention" icon="i-atencao">Sem conciliar</Pill>}</span>
            <h2 id="invoice-next" className="next-step__title">{step.title}</h2>
            <p className="next-step__meta">{step.meta}</p>
            {error && <p className="notice notice--attention" role="alert"><Icon name="i-atencao" />{error}</p>}
            <p className="money-status" role="status">{status}</p>
          </div>
          <div className="next-step__actions" ref={actions}>
            {step.kind === "conciliar" && <Button variant="primary" aria-disabled={busy || undefined} onClick={() => void reconcile(data)}>{busy ? "Conciliando…" : "Conciliar fatura"}</Button>}
            {step.kind === "revisar" && <ButtonLink variant="primary" to={`/dinheiro/lancamentos?mes=${month}&estado=revisar&conta=${data.account_id}`}>{`Revisar ${pending === 1 ? "o lançamento" : `os ${pending} lançamentos`}`}</ButtonLink>}
            {(step.kind === "conciliada" || step.kind === "fechado") && <ButtonLink variant={step.kind === "conciliada" ? "primary" : "secondary"} to={closing}>Voltar ao fechamento</ButtonLink>}
            {/* Um só botão abre a folha em todos os passos: ao salvar o total ele só troca de rótulo, e o foco fica nele. */}
            {step.kind !== "fechado" && <Button variant={step.kind === "total" ? "primary" : "secondary"} onClick={() => setEditing(true)}>
              {step.kind === "total" ? "Informar o total" : "Editar fatura"}</Button>}
          </div>
        </section>

        <section aria-labelledby="invoice-totals">
          <h2 id="invoice-totals">Totais</h2>
          <dl className="invoice-facts">
            <div><dt>Total impresso</dt><dd>{data.informed_total_cents === null ? "Não informado" : money(data.informed_total_cents, currency)}</dd></div>
            <div><dt>Lançamentos ligados</dt><dd>{money(data.items_total_cents, currency)}</dd></div>
            {data.previous_balance_cents !== null && <div><dt>Saldo anterior</dt><dd>{money(data.previous_balance_cents, currency)}</dd></div>}
            {data.informed_adjustments_cents !== null && <div><dt>Ajustes</dt><dd>{money(data.informed_adjustments_cents, currency)}</dd></div>}
            <div className={diff ? "invoice-facts__diff" : undefined}><dt>Diferença</dt><dd>{diff ? <Icon name="i-atencao" /> : null}{difference(diff, currency)}</dd></div>
            <div className="invoice-facts__paid"><dt>Pago</dt><dd>{money(data.paid_cents, currency)}</dd></div>
            <div><dt>Restante</dt><dd>{data.remaining_cents === null ? "Sem o total impresso" : money(data.remaining_cents, currency)}</dd></div>
          </dl>
          <p className="money-note">O pagamento da fatura é uma transferência e não entra outra vez nas saídas.</p>
        </section>

        <section aria-labelledby="invoice-items">
          <h2 id="invoice-items">Lançamentos da fatura</h2>
          {data.items.length ? <div className="ledger-box"><table className="ledger invoice-ledger">
            <caption>{`${plural(data.items.length, "lançamento", "lançamentos")} na fatura de ${name}`}</caption>
            <thead><tr><th scope="col">Data</th><th scope="col">Lançamento</th><th scope="col">Situação</th><th scope="col" className="ledger__num">Valor</th></tr></thead>
            <tbody>{data.items.map((item) => {
              const parcel = installmentLabel(item, installments.data ?? [], purchases.data ?? []);
              const rate = exchange(item, currency);
              const iof = iofNote(item, currency);
              const link = linkNote(item, data.items);
              return <tr key={item.id}>
                <td className="ledger__date">{shortDate(item.posted_on)}</td>
                <td className="ledger__item"><div className="ledger__desc">{item.description_original}</div>
                  <span className="ledger__meta">
                    <span>{item.kind === "transferencia" ? "Transferência" : categoryNames.get(item.category_id ?? 0) ?? "Sem categoria"}</span>
                    {parcel && <span><Icon name="i-parcela" /> {parcel}</span>}
                    {item.kind === "estorno" && <span><Icon name="i-estorno" /> {link}</span>}
                    {rate && <span><Icon name="i-cambio" /> {rate}</span>}
                    {iof && <span>{iof}</span>}
                    {item.kind !== "estorno" && link && <span>{link}</span>}
                  </span></td>
                <td className="ledger__state"><State item={item} /></td>
                <td className="ledger__num"><Amount item={item} currency={currency} /></td>
              </tr>;
            })}</tbody>
          </table></div> : <p>Nenhum lançamento ligado a esta fatura.</p>}
          <p className="money-note">Estorno e IOF se ligam à compra em Lançamentos.</p>
          <div><ButtonLink to={`/dinheiro/lancamentos?mes=${month}&conta=${data.account_id}`}>Ver em Lançamentos</ButtonLink></div>
        </section>

        <Parcelas month={month!} currency={currency} closed={closed} state={parcels} installments={installments.data ?? []} purchases={purchases.data ?? []} onSaved={(text) => { setStatus(text); void refresh(); }} />
      </>}
    </div>
    {editing && data && <InvoiceSheet invoice={data} onClose={() => setEditing(false)} saved={(text) => { setStatus(text); setError(""); void refresh(); }} />}
  </>;
}

/** Total impresso, fecha em e vence em pelo mesmo PATCH da fatura (decisão do orquestrador, 02/11/2026). */
function InvoiceSheet({ invoice, onClose, saved }: { invoice: Invoice; onClose: () => void; saved: (text: string) => void }) {
  const [form, setForm] = useState<InvoiceForm>(invoiceForm(invoice));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const refresh = useRefreshMonth();
  const set = (key: keyof InvoiceForm) => (value: string) => {
    setForm(previous => ({ ...previous, [key]: value }));
    setErrors(previous => { const next = { ...previous }; delete next[key]; return next; });
  };
  async function submit(event: FormEvent, close: () => void) {
    event.preventDefault();
    if (busy) return;
    const { changes, errors: problems } = invoiceChanges(invoice, form);
    setErrors(problems);
    if (Object.keys(problems).length) { document.getElementById(`invoice-${Object.keys(problems)[0]}`)?.focus(); return; }
    if (Object.keys(changes).length === 1) { close(); return; }
    setBusy(true); setError("");
    try {
      await patchJson(`/api/money/invoices/${invoice.id}`, changes);
      saved("Fatura salva.");
      close();
    } catch (failure) {
      setError(failure instanceof ApiError && failure.code === "revision_conflict"
        ? "A fatura mudou desde a última leitura. Os dados foram recarregados: feche e abra de novo para conferir."
        : failure instanceof ApiError ? failure.message : "Não foi possível salvar a fatura. Tente de novo.");
      if (failure instanceof ApiError && failure.status === 409) void refresh();
    } finally { setBusy(false); }
  }
  const describe = (key: string) => ({ id: `invoice-${key}`, name: key, "aria-invalid": Boolean(errors[key]) || undefined, "aria-describedby": errors[key] ? `invoice-${key}-error` : undefined });
  return <Sheet title="Editar a fatura" onClose={onClose} busy={busy}>
    {(close) => <form onSubmit={(event) => void submit(event, close)} noValidate aria-busy={busy}>
      <div className="field"><label className="field__label" htmlFor="invoice-total">{invoice.currency === "USD" ? "Total impresso em dólares" : "Total impresso"}</label>
        <input {...describe("total")} className="field__control field__control--money" inputMode="decimal" autoComplete="off" placeholder="0,00" value={form.total} onChange={(event) => set("total")(event.target.value)} />
        <FieldError id="invoice-total-error" message={errors.total} /></div>
      <FormInput id="invoice-closes" label="Fecha em" kind="date" value={form.closes} onChange={set("closes")} error={errors.closes} disabled={busy} />
      <FormInput id="invoice-due" label="Vence em" kind="date" value={form.due} onChange={set("due")} error={errors.due} disabled={busy} />
      {invoice.reconciled_at && <p className="money-note">Salvar a fatura desfaz a conciliação. Concilie de novo depois.</p>}
      {error && <p className="notice notice--attention" role="alert"><Icon name="i-atencao" />{error}</p>}
      <SheetActions close={close} busy={busy}>
        <Button type="submit" variant="primary" aria-disabled={busy || undefined}>{busy ? "Salvando…" : "Salvar fatura"}</Button>
      </SheetActions>
    </form>}
  </Sheet>;
}
