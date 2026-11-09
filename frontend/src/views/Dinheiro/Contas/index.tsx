// Dinheiro › Contas (F-10; 03 §4.1 e §7). Conta própria com saldo inicial, cartão com os dias de
// fechamento e vencimento previstos, conta de investimento com a custódia que a importação exige.
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { ApiError, patchJson, postJson } from "../../../api/client";
import { Icon } from "../../../app/Icons";
import Button, { ButtonLink } from "../../../components/Button";
import EmptyState from "../../../components/EmptyState";
import FormInput from "../../../components/FormInput";
import { displayInput, inputError, parseDateInput } from "../../../components/FormInput/parse";
import StartLink from "../../Comecar/StartLink";
import PageHeader from "../../../components/PageHeader";
import { useAccounts, useRefreshMoney } from "../api";
import { centsInput, money, plural, shortDate, type Account } from "../model";
import { FieldError, LoadState, MoneyNav, Sheet, SheetActions } from "../shared";
import MoverAbertura, { accountMoney } from "../../Mes/Importacao/MoverAbertura";
import { fullDate } from "../../Mes/Importacao/Mapeamento/model";

const kinds = { corrente: "Conta corrente", cartao: "Cartão de crédito", carteira: "Carteira", investimento: "Investimento" } as const;
const custodians = [["B3", "B3"], ["OKX", "OKX"], ["DriveWealth", "Conta internacional do Inter"]] as const;

function today(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());
}

/** "−1.200,50" ou "1.200,50": cartão começa devendo, então o sinal é aceito aqui. */
function signedCents(value: string): number | null {
  const text = value.trim().replace(/^[−-]\s*/, "");
  const cents = centsInput(text || "0");
  return cents === null ? null : /^[−-]/.test(value.trim()) ? -cents : cents;
}

type Move = { account: Account; date: string; extra: object };

function AccountSheet({ account, onClose, saved, onMove, returnFocus }: { account?: Account; onClose: () => void; saved: (text: string, archived?: boolean) => void; onMove: (move: Move) => void; returnFocus: { current: (() => HTMLElement | null) | null } }) {
  const client = useQueryClient();
  const [name, setName] = useState(account?.name ?? "");
  const [institution, setInstitution] = useState(account?.institution ?? "");
  const [kind, setKind] = useState<Account["kind"]>(account?.kind ?? "corrente");
  const [currency, setCurrency] = useState<Account["currency"]>(account?.currency ?? "BRL");
  const [custodian, setCustodian] = useState(account?.custodian ?? "B3");
  const [opening, setOpening] = useState(account ? money(account.opening_balance_cents).replace("R$ ", "") : "");
  const [openingDate, setOpeningDate] = useState(displayInput(account?.opening_date ?? today(), "date"));
  const [closing, setClosing] = useState(account?.closing_day ? String(account.closing_day) : "");
  const [due, setDue] = useState(account?.due_day ? String(account.due_day) : "");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  const openingIso = parseDateInput(openingDate);
  const earlier = Boolean(account && openingIso && openingIso < account.opening_date);
  const later = Boolean(account && openingIso && openingIso > account.opening_date);

  async function send(close: () => void, body: object, text: string, archived?: boolean) {
    setBusy(true); setError("");
    try {
      if (account) {
        const updated = await patchJson<Account>(`/api/money/accounts/${account.id}`, { expected_revision: account.revision, ...body });
        await client.cancelQueries({ queryKey: ["money", "accounts"] });
        client.setQueryData<Account[]>(["money", "accounts"], (current) => current?.map((item) => item.id === updated.id ? updated : item));
      }
      else await postJson("/api/money/accounts", body);
      saved(text, archived); close();
      void Promise.all([
        client.invalidateQueries({ queryKey: ["opening-preview"], refetchType: "none" }),
        client.invalidateQueries({ queryKey: ["month"] }),
      ]);
    } catch (failure) {
      setError(failure instanceof ApiError ? failure.message : "Não foi possível salvar a conta. Tente de novo.");
    } finally { setBusy(false); }
  }

  function submit(event: FormEvent, close: () => void) {
    event.preventDefault();
    if (busy) return;
    const problems: Record<string, string> = {};
    // Com a data nova, o saldo vem da prévia; o texto digitado antes não vale.
    const balance = account && (earlier || later) ? 0 : signedCents(opening);
    const day = (value: string) => (/^\d{1,2}$/.test(value) && Number(value) >= 1 && Number(value) <= 31 ? Number(value) : null);
    if (!name.trim()) problems.name = "Dê um nome à conta.";
    if (balance === null) problems.opening = "Use só números, como 1.600 ou 1.600,00.";
    if (!openingIso) problems.openingDate = openingDate.trim() ? inputError("date") : "Escolha a data do saldo inicial.";
    if (kind === "cartao" && closing && day(closing) === null) problems.closing = "Use um dia de 1 a 31.";
    if (kind === "cartao" && due && day(due) === null) problems.due = "Use um dia de 1 a 31.";
    setErrors(problems);
    if (Object.keys(problems).length) { form.current?.querySelector<HTMLElement>(`#account-${Object.keys(problems)[0]}`)?.focus(); return; }
    const card = kind === "cartao";
    // Nas duas direções, a prévia ajusta o saldo e manda data e saldo no mesmo PATCH.
    if (account && (earlier || later)) {
      onMove({ account, date: openingIso!, extra: {
        name: name.trim(), institution: institution.trim() || null, kind, currency: kind === "investimento" ? currency : "BRL",
        custodian: kind === "investimento" ? custodian : null, closing_day: card ? day(closing) : null, due_day: card ? day(due) : null,
      } });
      return;
    }
    void send(close, {
      name: name.trim(), institution: institution.trim() || null, kind, currency: kind === "investimento" ? currency : "BRL",
      custodian: kind === "investimento" ? custodian : null, opening_balance_cents: balance, opening_date: openingIso,
      closing_day: card ? day(closing) : null, due_day: card ? day(due) : null,
    }, account ? "Conta salva." : "Conta adicionada.");
  }

  const field = (key: string, label: string, control: ReactNode, hint?: string) => <div className="field">
    <label className="field__label" htmlFor={`account-${key}`}>{label}</label>{control}
    {hint && <p className="field__hint">{hint}</p>}<FieldError id={`account-${key}-error`} message={errors[key]} />
  </div>;
  const describe = (key: string) => ({ id: `account-${key}`, name: key, "aria-invalid": Boolean(errors[key]) || undefined, "aria-describedby": errors[key] ? `account-${key}-error` : undefined });

  return <Sheet title={account ? `Editar ${account.name}` : "Adicionar conta"} onClose={onClose} busy={busy} returnFocus={returnFocus}>
    {(close) => <form ref={form} onSubmit={(event) => submit(event, close)} noValidate aria-busy={busy}>
      {field("name", "Nome", <input {...describe("name")} className="field__control" autoComplete="off" value={name} onChange={(event) => setName(event.target.value)} />)}
      {field("institution", "Banco ou corretora", <input {...describe("institution")} className="field__control" autoComplete="off" value={institution} onChange={(event) => setInstitution(event.target.value)} />)}
      {field("kind", "Tipo", <select {...describe("kind")} className="field__control" value={kind} onChange={(event) => setKind(event.target.value as Account["kind"])}>
        {Object.entries(kinds).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </select>)}
      {kind === "investimento" && <>
        {field("custodian", "Onde fica", <select {...describe("custodian")} className="field__control" value={custodian} onChange={(event) => setCustodian(event.target.value)}>
          {custodians.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>, "A importação da B3 e a da OKX usam esta escolha.")}
        {field("currency", "Moeda", <select {...describe("currency")} className="field__control" value={currency} onChange={(event) => setCurrency(event.target.value as Account["currency"])}>
          <option value="BRL">Real</option><option value="USD">Dólar</option>
        </select>)}
      </>}
      {kind === "cartao" && <>
        {field("closing", "Dia do fechamento", <input {...describe("closing")} className="field__control" inputMode="numeric" autoComplete="off" value={closing} onChange={(event) => setClosing(event.target.value)} />)}
        {field("due", "Dia do vencimento", <input {...describe("due")} className="field__control" inputMode="numeric" autoComplete="off" value={due} onChange={(event) => setDue(event.target.value)} />)}
      </>}
      {earlier || later ? <div className="field"><span className="field__label">Saldo inicial</span>
        <p>{`Saldo inicial atual: ${accountMoney(account!, account!.opening_balance_cents)} em ${fullDate(account!.opening_date)}.`}</p>
        <p className="field__hint">O saldo do dia novo é calculado no próximo passo, e você pode corrigir.</p></div>
      : field("opening", "Saldo inicial", <input {...describe("opening")} className="field__control field__control--money" inputMode="decimal" autoComplete="off" placeholder="0,00" value={opening} onChange={(event) => setOpening(event.target.value)} />,
        kind === "cartao" ? "Fatura em aberto entra com o sinal de menos, como −1.200,50. O saldo inicial não conta como entrada." : "O saldo inicial não conta como entrada.")}
      <FormInput id="account-openingDate" label="Data do saldo inicial" kind="date" value={openingDate} onChange={setOpeningDate} error={errors.openingDate}
        note="O saldo soma o saldo inicial e os lançamentos a partir desta data. Lançamentos anteriores ficam só no histórico." />
      {error && <p className="notice notice--attention" role="alert"><Icon name="i-atencao" />{error}</p>}
      <SheetActions close={close} busy={busy}>
        <Button type="submit" variant="primary" aria-disabled={busy || undefined}>{busy ? "Salvando…" : earlier || later ? "Conferir o saldo do dia novo" : "Salvar conta"}</Button>
        {account && <Button aria-disabled={busy || undefined} onClick={() => { if (!busy) void send(close, { archived: !account.archived_at }, account.archived_at ? "Conta reativada." : "Conta arquivada.", !account.archived_at); }}>
          {account.archived_at ? "Reativar conta" : "Arquivar conta"}
        </Button>}
      </SheetActions>
    </form>}
  </Sheet>;
}

function AccountRow({ account, edit }: { account: Account; edit: (account: Account) => void }) {
  const details = [account.institution, kinds[account.kind]];
  if (account.kind === "cartao" && (account.closing_day || account.due_day)) {
    details.push([account.closing_day && `fecha dia ${account.closing_day}`, account.due_day && `vence dia ${account.due_day}`].filter(Boolean).join(" · "));
  }
  if (account.kind === "investimento" && account.custodian) details.push(custodians.find(([value]) => value === account.custodian)?.[1] ?? account.custodian);
  return <li>
    <div className="money-list__main">
      <span className="money-list__name">{account.name}</span>
      <span className="money-note">{details.filter(Boolean).join(" · ")}</span>
    </div>
    <div className="money-list__side">
      {account.kind !== "investimento" && <span><b className="money-list__value">{account.currency === "BRL" ? money(account.balance_cents) : `US$ ${money(account.balance_cents).replace("R$ ", "")}`}</b> <span className="money-note">saldo em {shortDate(account.balance_as_of)}</span></span>}
      <Button aria-label={`Editar ${account.name}`} onClick={() => edit(account)}>Editar</Button>
    </div>
  </li>;
}

export default function Contas() {
  const query = useAccounts();
  const refresh = useRefreshMoney();
  const [editing, setEditing] = useState<{ account?: Account } | null>(null);
  const [status, setStatus] = useState("");
  const [moving, setMoving] = useState<Move | null>(null);
  const addButton = useRef<HTMLButtonElement>(null);
  const returnFocus = useRef<(() => HTMLElement | null) | null>(null);
  const all = query.data ?? [];
  const active = all.filter((account) => !account.archived_at);
  const daily = active.filter((account) => account.kind !== "investimento");
  const investments = active.filter((account) => account.kind === "investimento");
  const archived = all.filter((account) => account.archived_at);
  const cards = daily.filter((account) => account.kind === "cartao").length;
  const others = daily.length - cards;
  const title = query.data && active.length
    ? `${[others && plural(others, "conta", "contas"), cards && plural(cards, "cartão", "cartões")].filter(Boolean).join(" e ") || plural(investments.length, "conta de investimento", "contas de investimento")} em uso.`
    : "Contas";
  useEffect(() => { document.title = `${title} · TomorrowPath`; }, [title]);
  const edit = (account: Account) => { returnFocus.current = null; setEditing({ account }); };
  const add = () => { returnFocus.current = null; setEditing({}); };

  return <>
    <PageHeader kicker="Dinheiro" title={title} long={title !== "Contas"} />
    <div className="money">
      <MoneyNav />
      <LoadState queries={[query]} what="as contas" staleTitle="Contas desatualizadas" />
      {query.data && !all.length && <EmptyState more={<StartLink />} art="02-dinheiro-sem-importacao" title="Nenhuma conta ainda" action={{ label: "Adicionar conta", onClick: add }}>
        Cadastre a conta, o cartão ou a conta de investimento antes de importar um arquivo.
      </EmptyState>}
      {query.data && all.length > 0 && <>
        <section className="next-step" aria-labelledby="accounts-next">
          <div className="next-step__body"><h2 id="accounts-next" className="next-step__title">Adicionar uma conta ou cartão</h2>
            <p className="next-step__meta">Cada conta recebe os seus arquivos. O saldo vale até a data ao lado dele.</p>
            <p className="money-status" role="status">{status}</p></div>
          <div className="next-step__actions"><Button ref={addButton} variant="primary" onClick={add}>Adicionar conta</Button><ButtonLink to="/dinheiro/importar">Importar da B3 ou da OKX</ButtonLink></div>
        </section>
        <div className="money-two">
          <section aria-labelledby="accounts-daily"><h2 id="accounts-daily">Contas e cartões</h2>
            {daily.length ? <ul className="money-list">{daily.map((account) => <AccountRow key={account.id} account={account} edit={edit} />)}</ul> : <p>Nenhuma conta ou cartão em uso.</p>}
          </section>
          <section aria-labelledby="accounts-investments"><h2 id="accounts-investments">Investimentos</h2>
            {investments.length ? <ul className="money-list">{investments.map((account) => <AccountRow key={account.id} account={account} edit={edit} />)}</ul> : <p>Nenhuma conta de investimento em uso.</p>}
            <p className="money-note">Os valores dos investimentos ficam na tela Investimentos.</p>
            <ButtonLink to="/dinheiro/investimentos">Ver investimentos</ButtonLink>
          </section>
        </div>
        {archived.length > 0 && <details className="money-fold">
          <summary><Icon name="i-chevron" />{plural(archived.length, "conta arquivada", "contas arquivadas")}</summary>
          <ul className="money-list">{archived.map((account) => <AccountRow key={account.id} account={account} edit={edit} />)}</ul>
        </details>}
      </>}
    </div>
    {moving && <MoverAbertura account={moving.account} date={moving.date} extra={moving.extra} returnFocus={returnFocus}
      onClose={() => setMoving(null)} onMoved={(saved, cents) => { setEditing(null); setStatus(`Abertura movida para ${fullDate(saved.opening_date)}, com saldo de ${money(cents)} nesse dia.`); void refresh(); }} />}
    {editing && <AccountSheet account={editing.account} returnFocus={returnFocus} onMove={setMoving} onClose={() => setEditing(null)} saved={(text, archivedNow) => {
      setStatus(text);
      // A conta arquivada sai da lista: o foco vai para o botão de adicionar (MASTER inv. 17).
      if (archivedNow) returnFocus.current = () => addButton.current;
      void refresh();
    }} />}
  </>;
}
