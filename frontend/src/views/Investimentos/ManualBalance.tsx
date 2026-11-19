import { useEffect, useRef, useState, type FormEvent } from "react";
import { ApiError, putJson } from "../../api/client";
import Button, { ButtonLink } from "../../components/Button";
import { decimalInput, type Overview } from "./model";

export default function ManualBalance({ data: initialData, close, saved }: { data: Overview; close: () => void; saved: () => void }) {
  // Uma atualização em segundo plano não pode trocar a revisão de um rascunho aberto.
  const [data] = useState(initialData);
  const dialog = useRef<HTMLDialogElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const busy = useRef(false);
  const [pending, setPending] = useState(false);
  const accounts = data.summary.accounts.filter(account => account.custodian === "DriveWealth" && account.currency === "USD");
  const candidates = data.assets.filter(asset => asset.quote_currency === "USD" && !asset.archived_at);
  const [accountId, setAccountId] = useState(accounts[0]?.account_id ?? 0);
  const [assetId, setAssetId] = useState(data.positions.find(p => p.account_id === accountId && candidates.some(asset => asset.id === p.asset_id))?.asset_id ?? candidates[0]?.id ?? 0);
  const current = data.positions.find(p => p.account_id === accountId && p.asset_id === assetId);
  const [balance, setBalance] = useState(current?.value_native?.replace(".", ",") ?? "");
  const [asOf, setAsOf] = useState(current?.as_of ?? data.summary.as_of);
  const [fx, setFx] = useState(current?.fx_rate?.replace(".", ",") ?? "");
  const [fxDate, setFxDate] = useState(current?.fx_date ?? data.summary.as_of);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    dialog.current?.showModal(); title.current?.focus();
    return () => { if (opener.current?.isConnected) opener.current.focus(); };
  }, []);

  function selectPosition(nextAccount: number, nextAsset: number) {
    const position = data.positions.find(item => item.account_id === nextAccount && item.asset_id === nextAsset);
    setAccountId(nextAccount);
    setAssetId(nextAsset);
    setBalance(position?.value_native?.replace(".", ",") ?? "");
    setAsOf(position?.as_of ?? data.summary.as_of);
    setFx(position?.fx_rate?.replace(".", ",") ?? "");
    setFxDate(position?.fx_date ?? data.summary.as_of);
    setErrors({});
    setError(null);
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy.current) return;
    const amount = decimalInput(balance, 2);
    const rate = decimalInput(fx, 8);
    const problems: Record<string, string> = {};
    if (amount === null) problems.balance = "Use só números, como 2.480,00.";
    if (rate === null || !/[1-9]/.test(rate)) problems.fx = "Informe a PTAX de venda, como 5,0377.";
    if (!asOf || asOf > data.summary.as_of) problems.asOf = "Escolha a data do saldo, até hoje.";
    if (!fxDate || fxDate > data.summary.as_of) problems.fxDate = "Escolha a data da PTAX, até hoje.";
    setErrors(problems); setError(null);
    if (Object.keys(problems).length) { dialog.current?.querySelector<HTMLInputElement>(`[name="${Object.keys(problems)[0]}"]`)?.focus(); return; }
    const revision = data.manual_balances.find(item => item.account_id === accountId && item.asset_id === assetId)?.revision;
    if (!revision) { setError("Atualize os investimentos antes de informar o saldo."); return; }
    busy.current = true; setPending(true);
    try {
      await putJson("/api/investments/balance/manual", { account_id: accountId, asset_id: assetId, as_of: asOf, value_native: amount, fx_rate: rate, fx_date: fxDate, expected_revision: revision });
      saved(); dialog.current?.close();
    } catch (failure) {
      setError(failure instanceof ApiError ? failure.message : "Não foi possível salvar o saldo. Tente de novo.");
    } finally { busy.current = false; setPending(false); }
  }
  const available = accounts.length > 0 && candidates.length > 0;
  return <dialog ref={dialog} className="sheet-dialog investments__dialog" aria-labelledby="balance-title" onClose={close} onCancel={event => { if (busy.current) event.preventDefault(); }}>
    <form className="sheet investments__form" onSubmit={submit} noValidate aria-busy={pending}>
      <span className="sheet__handle" aria-hidden="true" />
      <h2 id="balance-title" ref={title} tabIndex={-1}>Saldo da conta internacional do Inter</h2>
      {available ? <>
        <div className="field"><label className="field__label" htmlFor="balance-account">Conta</label><select id="balance-account" className="field__control" value={accountId} disabled={pending} onChange={event => selectPosition(Number(event.target.value), assetId)}>{accounts.map(account => <option key={account.account_id} value={account.account_id}>{account.name}</option>)}</select></div>
        <div className="field"><label className="field__label" htmlFor="balance-asset">Investimento</label><select id="balance-asset" className="field__control" value={assetId} disabled={pending} onChange={event => selectPosition(accountId, Number(event.target.value))}>{candidates.map(asset => <option key={asset.id} value={asset.id}>{asset.name}</option>)}</select></div>
        {([
          ["balance", "Saldo em dólar", balance, setBalance, "text"], ["asOf", "Data do saldo", asOf, setAsOf, "date"],
          ["fx", "PTAX de venda", fx, setFx, "text"], ["fxDate", "Data da PTAX", fxDate, setFxDate, "date"],
        ] as const).map(([name, label, value, setValue, type]) => <div className="field" key={name}>
          <label className="field__label" htmlFor={`balance-${name}`}>{label}</label>
          <input id={`balance-${name}`} name={name} className="field__control" type={type} inputMode={type === "text" ? "decimal" : undefined} autoComplete="off" value={value} readOnly={pending} max={type === "date" ? data.summary.as_of : undefined} aria-invalid={Boolean(errors[name]) || undefined} aria-describedby={errors[name] ? `balance-error-${name}` : undefined} onChange={event => { setValue(event.target.value); setErrors(previous => ({ ...previous, [name]: "" })); }} />
          {errors[name] && <p id={`balance-error-${name}`} className="field__error">{errors[name]}</p>}
        </div>)}
        <p className="investments__source">Informe o valor do investimento escolhido. O dinheiro guardado continua vindo das remessas em reais.</p>
      </> : <><p>Cadastre a conta internacional do Inter e o investimento em dólar antes de informar o saldo.</p><ButtonLink to="/dinheiro/contas">Ver contas</ButtonLink></>}
      {error && <p className="notice notice--attention" role="alert">{error}</p>}
      <div className="sheet__actions">
        {available && <Button type="submit" variant="primary" aria-disabled={pending}>{pending ? "Salvando saldo…" : "Salvar saldo"}</Button>}
        <Button variant="ghost" aria-disabled={pending} onClick={() => { if (!busy.current) dialog.current?.close(); }}>Fechar</Button>
      </div>
    </form>
  </dialog>;
}
