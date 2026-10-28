// Lançamento à mão (POST /api/money/transactions): o que não veio em arquivo entra aqui e nasce
// para revisar, como o importado, para passar pela mesma fila do Fechamento.
import { useRef, useState, type FormEvent } from "react";
import { ApiError, postJson } from "../../../api/client";
import type { components } from "../../../api/types";
import { Icon } from "../../../app/Icons";
import Button from "../../../components/Button";
import { centsInput, type Account } from "../../Dinheiro/model";
import { FieldError } from "../../Dinheiro/shared";
import { useRefreshMonth } from "../api";

type Created = components["schemas"]["TransactionCreated"];

export default function Manual({ month, accounts, today }: { month: string; accounts: Account[]; today: string }) {
  const refresh = useRefreshMonth();
  const [accountId, setAccountId] = useState("");
  const [date, setDate] = useState(today.startsWith(month) ? today : `${month}-01`);
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [kind, setKind] = useState<"despesa" | "receita">("despesa");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const form = useRef<HTMLFormElement>(null);
  const account = accounts.find((item) => String(item.id) === accountId) ?? accounts[0];

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busyRef.current) return;
    const cents = centsInput(amount);
    const problems: Record<string, string> = {};
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) problems.date = "Informe a data do lançamento.";
    if (!description.trim()) problems.description = "Escreva a descrição, como aparece no extrato.";
    if (!cents) problems.amount = "Use só números, como 32,50 ou 1.600,00.";
    setErrors(problems); setStatus(""); setError("");
    if (Object.keys(problems).length) { form.current?.querySelector<HTMLElement>(`[name="${Object.keys(problems)[0]}"]`)?.focus(); return; }
    busyRef.current = true; setBusy(true);
    try {
      const result = await postJson<Created>("/api/money/transactions", {
        account_id: account!.id, posted_on: date, kind, description: description.trim(), amount_cents: kind === "despesa" ? -cents! : cents,
      });
      setDescription(""); setAmount("");
      setStatus(`Lançamento criado. Ele aparece para revisar no Fechamento.${result.possible_duplicate_ids.length ? " Já existe um lançamento igual neste dia; confira na revisão." : ""}`);
      void refresh();
    } catch (failure) {
      setError(failure instanceof ApiError ? failure.message : "Não foi possível criar o lançamento. Tente de novo.");
    } finally { busyRef.current = false; setBusy(false); }
  }

  return <details className="fold manual-entry">
    <summary><Icon name="i-chevron" />Lançar à mão</summary>
    {!accounts.length ? <p className="money-note">Cadastre uma conta em Dinheiro antes de lançar.</p> : <form ref={form} className="import-form" onSubmit={(event) => void submit(event)} noValidate aria-busy={busy}>
      <p className="money-note">Para o que não veio no extrato nem na fatura, como uma compra em dinheiro.</p>
      <div className="field"><label className="field__label" htmlFor="manual-account">Conta</label>
        <select id="manual-account" className="field__control" value={account?.id} onChange={(event) => setAccountId(event.target.value)}>
          {accounts.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select></div>
      <div className="field"><label className="field__label" htmlFor="manual-date">Data</label>
        <input id="manual-date" name="date" className="field__control" type="date" value={date} onChange={(event) => setDate(event.target.value)}
          aria-invalid={Boolean(errors.date) || undefined} aria-describedby={errors.date ? "manual-date-error" : undefined} />
        <FieldError id="manual-date-error" message={errors.date} /></div>
      <div className="field"><label className="field__label" htmlFor="manual-description">Descrição</label>
        <input id="manual-description" name="description" className="field__control" maxLength={500} value={description} onChange={(event) => setDescription(event.target.value)}
          aria-invalid={Boolean(errors.description) || undefined} aria-describedby={errors.description ? "manual-description-error" : undefined} />
        <FieldError id="manual-description-error" message={errors.description} /></div>
      <div className="field"><label className="field__label" htmlFor="manual-amount">Valor em reais</label>
        <input id="manual-amount" name="amount" className="field__control" inputMode="decimal" placeholder="0,00" value={amount} onChange={(event) => setAmount(event.target.value)}
          aria-invalid={Boolean(errors.amount) || undefined} aria-describedby={errors.amount ? "manual-amount-error" : undefined} />
        <FieldError id="manual-amount-error" message={errors.amount} /></div>
      <fieldset className="manual-entry__kind">
        <legend>Tipo</legend>
        <label className="money-check"><input type="radio" name="kind" checked={kind === "despesa"} onChange={() => setKind("despesa")} /><span>Saída</span></label>
        <label className="money-check"><input type="radio" name="kind" checked={kind === "receita"} onChange={() => setKind("receita")} /><span>Entrada</span></label>
      </fieldset>
      {error && <p className="notice notice--attention" role="alert"><Icon name="i-atencao" />{error}</p>}
      <div className="review__actions"><Button type="submit" variant="primary" aria-disabled={busy || undefined}>{busy ? "Lançando…" : "Lançar"}</Button></div>
      <p className="money-status" role="status">{status}</p>
    </form>}
  </details>;
}
