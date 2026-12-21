// Transferências do extrato da conta: centenas de pontas se confirmam por grupo, e o pagamento de fatura
// se liga à fatura cujas compras estão no app. Cada confirmação vai num POST só: ou entra tudo, ou nada.
import { useState } from "react";
import { ApiError, postJson } from "../../../api/client";
import { Icon } from "../../../app/Icons";
import Button, { ButtonLink } from "../../../components/Button";
import { useRefreshMonth } from "../../Mes/api";
import { plural, shortDate, type Account } from "../model";
import { Sheet, SheetActions } from "../shared";
import {
  doubleWarning, groupFlow, groupKey, groupName, legsTotal, matchKey, matchLabel, missingText, paired, paymentBody, statementFlow, targetQuestion, targets,
  type InvoicePayment, type TransferGroup, type TransferRef,
} from "./statementTransfers";
import { accountCurrency, accountName, linkError, transferMoney } from "./model";

type Done = { text: string; transfers: TransferRef[] };
type Finish = (done: Done) => Promise<void>;

const failureText = (failure: unknown) => failure instanceof ApiError
  ? linkError(failure.code, "confirmar") ?? failure.message : "Não foi possível confirmar. Nada mudou. Tente de novo.";
const isStale = (failure: unknown) => failure instanceof ApiError && failure.status === 409;

export default function Extrato({ groups, payments, accounts }: { groups: TransferGroup[]; payments: InvoicePayment[]; accounts: Account[] }) {
  const refresh = useRefreshMonth();
  const [open, setOpen] = useState<TransferGroup | null>(null);
  const [done, setDone] = useState<Done | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  // O grupo ou o pagamento sai da lista: o foco vai para a frase do que mudou, com o desfazer ao lado.
  const finish: Finish = async (next) => {
    setError("");
    await refresh();
    setDone(next);
    document.getElementById("statement-transfers-status")?.focus();
  };
  async function undo() {
    if (busy || !done) return;
    setBusy(true); setError("");
    try {
      await postJson("/api/money/transfers/undo", { transfers: done.transfers });
      await finish({ text: "Confirmação desfeita.", transfers: [] });
    } catch (failure) { setError(failure instanceof ApiError ? failure.message : "Não foi possível desfazer. Tente de novo."); }
    finally { setBusy(false); }
  }
  return <>
    <div id="statement-transfers-status" className="statement-transfers__status" role="status" tabIndex={-1}>
      {done && <p>{done.text}</p>}
      {done && done.transfers.length > 0 && <Button aria-disabled={busy || undefined} onClick={() => void undo()}>{busy ? "Desfazendo…" : "Desfazer esta confirmação"}</Button>}
    </div>
    {error && <p className="notice notice--attention" role="alert"><Icon name="i-atencao" />{error}</p>}
    {payments.length > 0 && <Payments items={payments} accounts={accounts} finish={finish} />}
    {groups.length > 0 && <section aria-labelledby="transfers-groups">
      <h2 id="transfers-groups">Do extrato da conta</h2>
      <p className="money-note">Já estão fora dos gastos e das entradas. Falta dizer a outra conta.</p>
      <ul className="money-list transfer-list">{groups.map((group) => <li key={groupKey(group)}>
        <div className="money-list__main">
          <span className="money-list__name">{groupName(group)}</span>
          <span className="money-note">{accountName(accounts, group.account_id)} · {plural(group.legs.length, "lançamento", "lançamentos")}</span>
          <span className="tabular-nums">{groupFlow(group, accountCurrency(accounts, group.account_id))}</span>
        </div>
        <div className="money-list__side">
          <Button aria-label={`Conferir ${groupName(group)}`} onClick={() => setOpen(group)}>Conferir</Button>
        </div>
      </li>)}</ul>
    </section>}
    {open && <GroupSheet group={open} accounts={accounts} onClose={() => setOpen(null)} finish={finish} refresh={refresh} />}
  </>;
}

function Payments({ items, accounts, finish }: { items: InvoicePayment[]; accounts: Account[]; finish: Finish }) {
  const refresh = useRefreshMonth();
  // Sem escolha da pessoa, vale a fatura certa; quem escolhe "Nenhuma" tira o pagamento do lote.
  const [chosen, setChosen] = useState<Record<number, string>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const rows = items.map((item) => {
    const currency = accountCurrency(accounts, item.leg.account_id);
    const candidates = currency ? item.candidates.filter((entry) => accountCurrency(accounts, entry.account_id) === currency) : [];
    const suggested = item.certain && item.candidates[0];
    const key = chosen[item.leg.id] ?? (suggested ? matchKey(suggested) : "");
    const match = candidates.find((entry) => matchKey(entry) === key);
    return { item, currency, candidates, match };
  });
  const eligible = rows.filter(({ candidates }) => candidates.length > 0);
  const ready = eligible.flatMap(({ item, match }) => match ? [paymentBody(item, match)] : []);
  const warning = doubleWarning(eligible.map(({ item }) => item));
  async function confirm() {
    if (busy) return;
    if (!ready.length) { setError("Escolha a fatura de pelo menos um pagamento."); return; }
    setBusy(true); setError("");
    try {
      const transfers = await postJson<TransferRef[]>("/api/money/invoice-payments/confirm", { payments: ready });
      setChosen({});
      await finish({ text: `${plural(transfers.length, "pagamento ligado à fatura", "pagamentos ligados às faturas")}. Só as compras do cartão contam como gasto.`, transfers });
    } catch (failure) {
      setError(failureText(failure));
      if (isStale(failure)) void refresh();
    } finally { setBusy(false); }
  }
  return <section aria-labelledby="invoice-payments">
    <h2 id="invoice-payments">Pagamentos de fatura</h2>
    {warning && <p className="notice notice--attention"><Icon name="i-atencao" />{warning}</p>}
    <ul className="money-list transfer-list">{rows.map(({ item, currency, candidates, match }) => {
      const id = `pagamento-${item.leg.id}`;
      return <li key={item.leg.id}>
        <div className="money-list__main">
          <span className="money-list__name">{item.leg.description_original}</span>
          <span className="money-note">{shortDate(item.leg.posted_on)} · {accountName(accounts, item.leg.account_id)}</span>
          {candidates.length > 0 ? <div className="field"><label className="field__label" htmlFor={id}>Fatura que ele quita</label>
            <select id={id} className="field__control" disabled={busy} value={match ? matchKey(match) : ""} onChange={(event) => setChosen((previous) => ({ ...previous, [item.leg.id]: event.target.value }))}>
              <option value="">{item.counts_as_expense ? "Nenhuma: continua como gasto" : "Decidir depois"}</option>
              {candidates.map((match) => <option key={matchKey(match)} value={matchKey(match)}>{matchLabel(match, accounts)}</option>)}
            </select></div> : <p className="money-note">{currency ? "Nenhuma fatura disponível na moeda desta conta." : "Não foi possível identificar a moeda da conta do pagamento."}</p>}
          {/* O seletor corta o texto no celular; mês e valores da fatura ficam inteiros aqui. */}
          {match && <span className="money-note tabular-nums">{matchLabel(match, accounts)}</span>}
          {[...new Set((match ? [match] : candidates).map((entry) => missingText(entry, accounts)).filter(Boolean))].map((text) =>
            <p key={text} className="notice notice--attention"><Icon name="i-atencao" />{text}</p>)}
        </div>
        <div className="money-list__side"><b className="money-list__value transfer-amount">{transferMoney(-item.leg.amount_cents, currency)}</b></div>
      </li>;
    })}</ul>
    {error && <p className="notice notice--attention" role="alert"><Icon name="i-atencao" />{error}</p>}
    {eligible.length > 0 && <div className="review__actions"><Button variant="primary" aria-disabled={busy || undefined} onClick={() => void confirm()}>
      {busy ? "Confirmando…" : ready.length ? `Confirmar ${plural(ready.length, "pagamento", "pagamentos")}` : "Confirmar pagamentos"}</Button></div>}
  </section>;
}

function GroupSheet({ group, accounts, onClose, finish, refresh }: {
  group: TransferGroup; accounts: Account[]; onClose: () => void; finish: Finish; refresh: () => Promise<unknown>;
}) {
  const options = targets(group, accounts);
  const currency = accountCurrency(accounts, group.account_id);
  const [selected, setTarget] = useState<number | null>(options.length === 1 ? options[0].id : null);
  const target = options.some((account) => account.id === selected) ? selected : null;
  const [left, setLeft] = useState<Set<number>>(new Set());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const open = group.legs.filter((leg) => !paired(leg, target));
  const legs = open.filter((leg) => !left.has(leg.id));
  const withPair = group.legs.length - open.length;
  function toggle(id: number) {
    setLeft((previous) => { const next = new Set(previous); if (!next.delete(id)) next.add(id); return next; });
  }
  async function confirm(close: () => void) {
    if (busy) return;
    if (target === null) { setError("Escolha a outra conta."); document.getElementById("group-target")?.focus(); return; }
    if (!legs.length) { setError("Marque pelo menos um lançamento."); return; }
    setBusy(true); setError("");
    try {
      const transfers = await postJson<TransferRef[]>("/api/money/transfer-groups/confirm", {
        other_account_id: target, legs: legs.map((leg) => ({ transaction_id: leg.id, expected_revision: leg.revision })),
      });
      close();
      await finish({ text: `${plural(transfers.length, "transferência confirmada", "transferências confirmadas")} com ${accountName(accounts, target)}.`, transfers });
    } catch (failure) {
      setError(failureText(failure));
      if (isStale(failure)) void refresh();
    } finally { setBusy(false); }
  }
  return <Sheet title={groupName(group)} onClose={onClose} busy={busy}>
    {(close) => <div className="sheet__body">
      {options.length > 0 ? <div className="field"><label className="field__label" htmlFor="group-target">{targetQuestion(group)}</label>
        <select id="group-target" className="field__control" disabled={busy} value={target ?? ""} onChange={(event) => { setTarget(event.target.value ? Number(event.target.value) : null); setError(""); }}>
          <option value="">Escolha a conta</option>
          {options.map((account) => <option key={account.id} value={account.id}>{account.name}</option>)}
        </select></div>
        : <><p>{currency === "BRL" ? "Cadastre a outra conta em reais para confirmar este grupo."
          : currency ? "Só é possível confirmar grupos de extratos em reais." : "Não foi possível identificar a moeda da conta deste grupo."}</p><ButtonLink to="/dinheiro/contas">Ver contas</ButtonLink></>}
      {withPair > 0 && <p className="money-note">{plural(withPair, "lançamento tem", "lançamentos têm")} o outro lado nessa conta. Confirme em Para confirmar, como par. Se já houver uma transferência confirmada com o mesmo valor, desfaça-a antes.</p>}
      <p className="tabular-nums"><b>{plural(legs.length, "lançamento", "lançamentos")}</b>{legs.length > 0 && ` · ${statementFlow(legsTotal(legs), currency)}`}</p>
      {/* A lista rola sozinha num grupo grande: tabIndex deixa rolar pelo teclado. */}
      <ul className="transfer-batch__list statement-legs" aria-label="Lançamentos do grupo" tabIndex={0}>{open.map((leg) => <li key={leg.id}>
        <label className="money-check"><input type="checkbox" disabled={busy} checked={!left.has(leg.id)} onChange={() => toggle(leg.id)} />
          <span>{shortDate(leg.posted_on)} · {leg.description_original} · <span className="tabular-nums">{leg.amount_cents < 0 ? "saiu" : "entrou"} {transferMoney(Math.abs(leg.amount_cents), accountCurrency(accounts, leg.account_id))}</span></span></label>
      </li>)}</ul>
      {error && <p className="notice notice--attention" role="alert"><Icon name="i-atencao" />{error}</p>}
      <SheetActions close={close} busy={busy}>
        {options.length > 0 && <Button variant="primary" aria-disabled={busy || undefined} onClick={() => void confirm(close)}>{busy ? "Confirmando…" : `Confirmar ${plural(legs.length, "transferência", "transferências")}`}</Button>}
      </SheetActions>
    </div>}
  </Sheet>;
}
