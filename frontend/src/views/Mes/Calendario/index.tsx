import { useEffect, useRef, useState, useSyncExternalStore, type KeyboardEvent, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocation, useNavigate } from "react-router-dom";
import type { components } from "../../../api/types";
import { request } from "../../../api/client";
import { monthLabel, parseMonth } from "../../../app/month";
import { Icon, type IconName } from "../../../app/Icons";
import { useStagedEntrance } from "../../../app/entrance";
import Button, { ButtonLink } from "../../../components/Button";
import PageHeader from "../../../components/PageHeader";
import StartLink from "../../Comecar/StartLink";
import ErrorState from "../../../components/ErrorState";
import MesNav from "../MesNav";
import BillDialog from "./BillDialog";
import RecurringBills from "./RecurringBills";
import { dayLabel, money, moneyRound, shortDate } from "./format";
import "./Calendario.css";

type Calendar = components["schemas"]["CalendarOut"];
type Day = components["schemas"]["CalendarDay"];
type Bill = components["schemas"]["FixedBillOut"];
const markIcons = { "Fechamento da fatura": "i-cal-fatura-fecha", "Conta fixa": "i-cal-vencimento", "Vencimento da fatura": "i-dinheiro" } satisfies Record<string, IconName>;
type Mark = keyof typeof markIcons;
const status = { paga: "Paga", parcial: "Pagamento parcial", em_aberto: "A pagar", desconhecido: "Total não informado" };
const narrowQuery = () => window.matchMedia("(max-width: 719px)");
const subscribe = (onChange: () => void) => { const query = narrowQuery(); query.addEventListener("change", onChange); return () => query.removeEventListener("change", onChange); };

function DayDialog({ children, onClose }: { children: ReactNode; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => { dialog.current?.showModal(); dialog.current?.querySelector("h2")?.focus(); }, []);
  return <dialog className="sheet-dialog" aria-label="Detalhe do dia" ref={dialog} onClose={onClose}><div className="sheet">{children}<Button onClick={() => dialog.current?.close()}>Fechar detalhe</Button></div></dialog>;
}

function DueList({ data, edit }: { data: Calendar; edit: (bill: Bill) => void }) {
  return <section className="calendar__dues" aria-label="Vencimentos do mês">
    <h3>Vencimentos</h3>
    {data.dues.length === 0 && <p>Nenhum vencimento neste mês.</p>}
    <ul>{data.dues.map((due) => <li key={`${due.kind}-${due.invoice_id ?? due.fixed_bill_id}`}>
      <Icon name={due.kind === "fixed" ? "i-cal-vencimento" : "i-dinheiro"} /><div><time dateTime={due.date}>{shortDate(due.date)}</time> · {due.name}
        <p>{due.amount_cents === null ? "Total não informado" : money(due.amount_cents)}{due.provisional ? " até agora" : ""} · {status[due.status]}</p>
        {!due.date.startsWith(data.month) && <p>Vence no próximo mês</p>}
      </div>
      {due.fixed_bill_id && <Button aria-label={`Editar ${due.name}`} onClick={() => edit(data.fixed_bills.find((bill) => bill.id === due.fixed_bill_id)!)}>Editar</Button>}
    </li>)}</ul>
  </section>;
}

export default function Calendario({ month }: { month: string }) {
  const location = useLocation();
  const navigate = useNavigate();
  const narrow = useSyncExternalStore(subscribe, () => narrowQuery().matches, () => false);
  const query = useQuery({ queryKey: ["calendar", month], queryFn: () => request<Calendar>(`/api/rituals/months/${month}/calendar`), retry: false, staleTime: 60_000 });
  const [editor, setEditor] = useState<{ bill?: Bill } | null>(null);
  // Conta criada que não vence no mês aberto: o aviso vale só para o mês em que ela foi criada.
  const [created, setCreated] = useState<{ name: string; month: string; open: string } | null>(null);
  const [dayOpen, setDayOpen] = useState(false);
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const parsed = parseMonth(month)!;
  const label = monthLabel(parsed);
  const params = new URLSearchParams(location.search);
  const duesOn = location.hash === "#vencimentos";
  const data = query.data;
  useStagedEntrance("mes-calendario", !!data);
  const selected = params.get("dia") ?? (location.hash.startsWith("#d-") ? location.hash.slice(3) : data?.today.startsWith(month) ? data.today : `${month}-01`);
  const day = data?.days.find((item) => item.date === selected) ?? data?.days[0];
  const cycle = data?.cycles.find((item) => String(item.account_id) === params.get("cartao")) ?? data?.cycles[0];
  function select(value: string) { const next = new URLSearchParams(location.search); next.set("dia", value); navigate({ search: `?${next}`, hash: duesOn ? "#vencimentos" : "" }, { replace: true }); }
  function keyboard(event: KeyboardEvent, index: number) {
    if (!data) return;
    const column = (data.leading_empty + index) % 7;
    const positions: Record<string, number> = { ArrowLeft: index - 1, ArrowRight: index + 1, ArrowUp: index - 7, ArrowDown: index + 7, Home: Math.max(0, index - column), End: Math.min(data.days.length - 1, index + 6 - column) };
    const target = positions[event.key];
    if (target === undefined) return;
    event.preventDefault();
    if (target >= 0 && target < data.days.length) { buttons.current[target]?.focus(); select(data.days[target].date); }
  }
  const title = day && day.spent_cents > 0 ? `${shortDate(day.date)} teve ${money(day.spent_cents)} de saídas.` : `Saídas de ${label.name} por dia`;
  const pageTitle = data ? title : label.full;
  useEffect(() => { document.title = `${pageTitle} · TomorrowPath`; }, [pageTitle]);
  const empty = data && !data.days.some((item) => item.entries?.length) && !data.dues.length && !data.cycles.length;
  const closed = !!(cycle && data && cycle.closes_on < data.today);
  const closingText = cycle ? closed ? `fechou em ${shortDate(cycle.closes_on)}` : cycle.closes_on === data?.today ? "fecha hoje, no fim do dia" : `fecha em ${shortDate(cycle.closes_on)}` : "";
  const invoiceAmount = cycle?.amount_cents == null ? "Total não informado" : `${money(cycle.amount_cents)}${!closed && cycle.statement_status === "aberta" ? " até agora" : ""}`;
  const invoiceSentence = cycle ? `A fatura do ${cycle.name} ${closingText}${cycle.amount_cents === null ? "" : `, com ${invoiceAmount}`}.` : "";
  const pending = data?.pending_count ?? 0;
  // Mês vazio: o único convite da tela; o calendário continua abaixo dele.
  const nextTitle = pending ? `${pending === 1 ? "Falta 1 lançamento" : `Faltam ${pending} lançamentos`} de ${label.name} para revisar.` : cycle ? invoiceSentence : empty ? `Nenhum lançamento em ${label.name}` : null;
  const nextStep = <section className="calendar__next" aria-label="Fatura do cartão" data-enter="3">
    {nextTitle && <h2>{nextTitle}</h2>}
    {cycle && <>{pending > 0 && <p className="tabular-nums">{invoiceSentence}</p>}<p>Vence {shortDate(cycle.due_on)}{cycle.amount_cents === null && ` · ${invoiceAmount}`}</p></>}
    {pending > 0 && <ButtonLink to={`/dinheiro/lancamentos?mes=${month}&estado=revisar`} variant="primary">{pending === 1 ? "Revisar o lançamento" : `Revisar os ${pending} lançamentos`}</ButtonLink>}
    {empty && <><ButtonLink to="/dinheiro/importar" variant="primary">Importar extrato ou fatura</ButtonLink><StartLink /></>}
    <Button id="add-fixed-bill" onClick={() => setEditor({})}>Adicionar conta fixa</Button>
    {created?.open === month && <>
      <p role="status">{created.name} vence em {monthLabel(parseMonth(created.month)!).full}.</p>
      <ButtonLink to={`/mes/${created.month}#vencimentos`}>Ver {monthLabel(parseMonth(created.month)!).full}</ButtonLink>
    </>}
  </section>;
  const side = <div className="calendar__side">{nextStep}<RecurringBills /></div>;
  function marks(item: Day): Mark[] {
    const result: Mark[] = cycle?.closes_on === item.date ? ["Fechamento da fatura"] : [];
    for (const due of data?.dues.filter((due) => due.date === item.date) ?? []) result.push(due.kind === "fixed" ? "Conta fixa" : "Vencimento da fatura");
    return [...new Set(result)];
  }
  function changeMonth(offset: number) {
    const serial = parsed.year * 12 + parsed.month - 1 + offset;
    const next = `${Math.floor(serial / 12).toString().padStart(4, "0")}-${String(serial % 12 + 1).padStart(2, "0")}`;
    navigate(`/mes/${next}${duesOn ? "#vencimentos" : ""}`);
  }
  const dayTotals = day ? [day.spent_cents !== 0 && `Saídas ${money(day.spent_cents)}`, day.fixed_cents !== 0 && `contas fixas ${money(day.fixed_cents)}`].filter(Boolean).join(" · ") : "";
  const detail = !empty && day && <section className="calendar__detail" aria-label="Detalhe do dia">
    <h2 tabIndex={dayOpen ? -1 : undefined}>{dayLabel(day.date)}</h2>
    {dayTotals && <p className="tabular-nums">{dayTotals}</p>}
    {day.pending_cents !== 0 && <p>Para revisar {money(day.pending_cents)}</p>}
    {cycle && day.date === cycle.closes_on && <div className="calendar__invoice"><h3>Fatura do {cycle.name}</h3><p>{closingText} · vence {dayLabel(cycle.due_on).split(",")[0]} {shortDate(cycle.due_on)}</p><p>{invoiceAmount}</p></div>}
    {day.entries?.length ? <ul>{day.entries.map((entry) => <li key={entry.id}><span>{entry.description}{!entry.reviewed && " · Para revisar"}{entry.fixed_bill_id && " · Conta fixa"}</span><span className="tabular-nums">{money(entry.amount_cents)}</span></li>)}</ul> : <p>Nenhum lançamento neste dia.</p>}
    <ButtonLink to={`/dinheiro/lancamentos?mes=${month}`}>Ver lançamentos</ButtonLink>
  </section>;
  return <>
    <PageHeader kicker={`Mês · ${label.full}`} title={pageTitle} long sub={data ? [data.total_spent_cents !== 0 && `Saídas revisadas ${money(data.total_spent_cents)}`, data.pending_count > 0 && `${data.pending_count} para revisar`].filter(Boolean).join(" · ") : undefined} />
    <MesNav month={month} />
    {query.isPending && <p role="status">Carregando o calendário…</p>}
    {query.isError && <ErrorState title={data ? "Calendário desatualizado" : "Não foi possível carregar o calendário"} action={<Button onClick={() => void query.refetch()}>Tentar de novo</Button>}>{data ? "Mostrando a última consulta. Tente de novo para atualizar." : "Tente de novo para consultar os dias e os vencimentos."}</ErrorState>}
    {data && <>
      <div className="calendar">
        {narrow && side}
        <section className="calendar__stage" aria-label="Calendário do mês" data-enter="2">
          <div className="calendar__toolbar">
            <Button aria-label="Mês anterior" disabled={month === "0002-01"} onClick={() => changeMonth(-1)}>‹</Button>
            <h2>{label.full}</h2>
            <Button aria-label="Próximo mês" disabled={month === "9998-12"} onClick={() => changeMonth(1)}>›</Button>
          </div>
          <div className="calendar__controls"><Button aria-pressed={duesOn} onClick={() => { if (day) params.set("dia", day.date); navigate({ search: `?${params}`, hash: duesOn ? "" : "#vencimentos" }, { replace: true }); }}><Icon name="i-cal-vencimento" /><span className="calendar__switch" aria-hidden="true" />Vencimentos</Button><span aria-hidden="true">{duesOn ? "Ligado" : "Desligado"}</span></div>
          {data.cycles.length > 1 && <label className="field">Ciclo do cartão<select className="field__control" value={cycle?.account_id} onChange={(event) => { params.set("cartao", event.target.value); navigate({ search: `?${params}`, hash: location.hash }, { replace: true }); }}>{data.cycles.map((item) => <option key={item.account_id} value={item.account_id}>{item.name}</option>)}</select></label>}
          <div className="calendar__grid-wrap"><table className="calendar__grid" aria-label={`Calendário de ${label.full}`}>
            <thead><tr>{["seg", "ter", "qua", "qui", "sex", "sáb", "dom"].map((name) => <th key={name} scope="col">{name}</th>)}</tr></thead>
            <tbody>{Array.from({ length: (data.leading_empty + data.days.length + data.trailing_empty) / 7 }, (_, week) => <tr key={week}>{Array.from({ length: 7 }, (_, column) => {
              const index = week * 7 + column - data.leading_empty;
              const item = data.days[index];
              if (!item) return <td key={column} className="calendar__blank" />;
              const itemMarks = marks(item);
              const due = data.dues.filter((due) => due.date === item.date);
              return <td key={column} data-cycle={cycle ? item.date <= cycle.closes_on ? "current" : "next" : undefined}>
                <button ref={(element) => { buttons.current[index] = element; }} className="calendar__day" data-heat={item.heat}
                  aria-pressed={item.date === day?.date} aria-current={item.date === data.today ? "date" : undefined}
                  tabIndex={item.date === day?.date ? 0 : -1} onClick={() => { select(item.date); if (narrow && !empty) setDayOpen(true); }} onKeyDown={(event) => keyboard(event, index)}>
                  <span className="visually-hidden">{dayLabel(item.date)}, saídas {money(item.spent_cents)}{cycle?.closes_on === item.date ? ", fechamento da fatura" : ""}{due.map((due) => `, vencimento ${due.name}${duesOn ? ` ${due.amount_cents === null ? "total não informado" : money(due.amount_cents)}` : ""}`).join("")}</span>
                  <span className="calendar__number" aria-hidden="true">{index + 1}</span>
                  {itemMarks.length > 0 && <span className="calendar__marks" aria-hidden="true">{itemMarks.map((mark) => <span className="calendar__mark" key={mark}><Icon name={markIcons[mark]} /><span>{mark}</span></span>)}</span>}
                  {item.variable_cents !== 0 && <span className="calendar__value" aria-hidden="true">{money(item.variable_cents)}</span>}
                  {duesOn && due.map((item) => <span key={`${item.kind}-${item.invoice_id ?? item.fixed_bill_id}`} className="calendar__value calendar__value--due" aria-hidden="true"><Icon name={item.kind === "fixed" ? "i-cal-vencimento" : "i-dinheiro"} />{item.amount_cents === null ? "A conferir" : money(item.amount_cents)}</span>)}
                </button>
              </td>;
            })}</tr>)}</tbody>
          </table></div>
          {cycle && <ul className="calendar__cycles"><li><span className="calendar__line" />Dias 1 a {Number(cycle.closes_on.slice(8))} · fatura de {label.name}, de {shortDate(cycle.starts_on)} a {shortDate(cycle.closes_on)}</li>{Number(cycle.closes_on.slice(8)) < data.days.length && <li><span className="calendar__line calendar__line--next" />Dias {Number(cycle.closes_on.slice(8)) + 1} a {data.days.length} · próxima fatura, até {shortDate(cycle.next_closes_on)}</li>}</ul>}
          {!empty && <ul className="calendar__legend" aria-label="Símbolos do calendário">{(Object.keys(markIcons) as Mark[]).map((mark) => <li key={mark}><Icon name={markIcons[mark]} />{mark}</li>)}</ul>}
          {data.heat_cuts_cents.length > 0 && <div className="calendar__scale"><p>Gasto variável por dia</p><ol>{data.heat_cuts_cents.map((cut, i) => i > 0 && cut === data.heat_cuts_cents[i - 1] ? null : <li key={i}><span data-heat={i + 1} />até {moneyRound(cut)}</li>)}<li><span data-heat="5" />acima de {moneyRound(data.heat_cuts_cents[3])}</li></ol></div>}
          {duesOn && <DueList data={data} edit={(bill) => setEditor({ bill })} />}
          {!empty && <details className="calendar__table"><summary>Como calculamos</summary><p>Gasto variável: contas fixas ficam fora da escala{duesOn ? ", e os vencimentos aparecem à parte, com o valor no dia" : ""}. Valores pela data do lançamento. Faturas não entram de novo nas saídas.</p></details>}
          <details className="calendar__table"><summary>Ver em tabela</summary><table><thead><tr><th>Dia</th><th>Saídas</th><th>Contas fixas</th><th>Marcas</th></tr></thead><tbody>{data.days.map((item) => <tr key={item.date}><th scope="row">{shortDate(item.date)}</th><td>{money(item.spent_cents)}</td><td>{money(item.fixed_cents)}</td><td>{marks(item).join(" · ") || "—"}</td></tr>)}</tbody></table></details>
        </section>
        {!narrow && side}
        {narrow ? !empty && <Button className="calendar__day-open" onClick={() => setDayOpen(true)}>Ver o dia {day && shortDate(day.date)}</Button> : detail}
        {narrow && dayOpen && <DayDialog onClose={() => { setDayOpen(false); buttons.current[Number(day?.date.slice(8)) - 1]?.focus(); }}>{detail}</DayDialog>}
      </div>
      {!query.isError && <p role="status" className="calendar__hint">{query.isFetching ? "Atualizando o calendário…" : query.isStale ? "Calendário desatualizado. Atualize para consultar de novo." : ""}</p>}
      <Button className="calendar__refresh" onClick={() => void query.refetch()} disabled={query.isFetching}>Atualizar calendário</Button>
      {editor && <BillDialog bill={editor.bill} data={data} onClose={() => setEditor(null)} onCreated={(elsewhere) => setCreated(elsewhere && { ...elsewhere, open: month })} />}
    </>}
  </>;
}
