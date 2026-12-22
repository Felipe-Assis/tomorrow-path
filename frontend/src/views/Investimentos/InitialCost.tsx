import { useEffect, useRef, useState, type FormEvent } from "react";
import { ApiError, postJson } from "../../api/client";
import Button from "../../components/Button";
import { returnFocus } from "./Detail";
import { decimalInput, type Overview } from "./model";

export default function InitialCost({ data, close, saved }: { data: Overview; close: () => void; saved: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const busy = useRef(false);
  const [pending, setPending] = useState(false);
  const accounts = data.summary.accounts.filter(account => account.custodian === "DriveWealth" && account.currency === "USD");
  const assets = data.assets.filter(asset => asset.market === "eua" && asset.quote_currency === "USD" && !asset.archived_at && asset.kind !== "moeda");
  const [accountId, setAccountId] = useState(accounts[0]?.account_id ?? 0);
  const [assetId, setAssetId] = useState(assets[0]?.id ?? 0);
  const [amount, setAmount] = useState("");
  const [postedOn, setPostedOn] = useState("");
  const [fx, setFx] = useState("");
  const [fxDate, setFxDate] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  useEffect(() => {
    opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    dialog.current?.showModal(); title.current?.focus();
    return () => returnFocus(opener.current);
  }, []);
  function clear() { setAmount(""); setFx(""); setErrors({}); setError(""); }
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy.current) return;
    const native = decimalInput(amount, 2);
    const rate = decimalInput(fx, 8);
    const problems: Record<string, string> = {};
    if (native === null || !/[1-9]/.test(native)) problems.amount = "Informe o custo em dólar, como 1.000,00.";
    if (!postedOn || postedOn > data.summary.as_of) problems.postedOn = "Informe a data da migração, até hoje.";
    if (rate === null || !/[1-9]/.test(rate)) problems.fx = "Informe a PTAX de compra do relatório.";
    if (!fxDate || fxDate > postedOn) problems.fxDate = "Informe a data da PTAX, até a data da migração.";
    setErrors(problems); setError("");
    if (Object.keys(problems).length) { dialog.current?.querySelector<HTMLInputElement>(`[name="${Object.keys(problems)[0]}"]`)?.focus(); return; }
    busy.current = true; setPending(true);
    try {
      await postJson("/api/investments/imports/drivewealth/initial-cost", { account_id: accountId, asset_id: assetId, posted_on: postedOn, native_amount: native, fx_rate: rate, fx_date: fxDate });
      saved(); dialog.current?.close();
    } catch (failure) { setError(failure instanceof ApiError ? failure.message : "Não foi possível salvar o custo inicial. Tente de novo."); }
    finally { busy.current = false; setPending(false); }
  }
  const available = accounts.length > 0 && assets.length > 0;
  return <dialog ref={dialog} className="sheet-dialog investments__dialog" aria-labelledby="initial-cost-title" onClose={close} onCancel={event => { if (busy.current) event.preventDefault(); }}>
    <form className="sheet investments__form" onSubmit={submit} noValidate aria-busy={pending}>
      <span className="sheet__handle" aria-hidden="true" /><h2 ref={title} tabIndex={-1} id="initial-cost-title">Custo inicial das posições vindas da Apex</h2>
      <p>Use o custo de aquisição e a PTAX de compra do relatório anual. O saldo inicial é registrado uma vez por investimento, como entrada de dinheiro estimada.</p>
      {available ? <>
        <div className="field"><label className="field__label" htmlFor="initial-account">Conta</label><select id="initial-account" className="field__control" value={accountId} disabled={pending} onChange={event => { setAccountId(Number(event.target.value)); clear(); }}>{accounts.map(account => <option key={account.account_id} value={account.account_id}>{account.name}</option>)}</select></div>
        <div className="field"><label className="field__label" htmlFor="initial-asset">Investimento</label><select id="initial-asset" className="field__control" value={assetId} disabled={pending} onChange={event => { setAssetId(Number(event.target.value)); clear(); }}>{assets.map(asset => <option key={asset.id} value={asset.id}>{asset.name}</option>)}</select></div>
        {([
          ["amount", "Custo em dólar", amount, setAmount, "text"], ["postedOn", "Data da migração", postedOn, setPostedOn, "date"],
          ["fx", "PTAX de compra do relatório", fx, setFx, "text"], ["fxDate", "Data da PTAX", fxDate, setFxDate, "date"],
        ] as const).map(([name, label, value, setValue, type]) => <div className="field" key={name}>
          <label className="field__label" htmlFor={`initial-${name}`}>{label}</label>
          <input id={`initial-${name}`} name={name} className="field__control" type={type} inputMode={type === "text" ? "decimal" : undefined} autoComplete="off" value={value} readOnly={pending} max={type === "date" ? data.summary.as_of : undefined} aria-invalid={Boolean(errors[name]) || undefined} aria-describedby={errors[name] ? `initial-error-${name}` : undefined} onChange={event => { setValue(event.target.value); setErrors(previous => ({ ...previous, [name]: "" })); }} />
          {errors[name] && <p id={`initial-error-${name}`} className="field__error">{errors[name]}</p>}
        </div>)}
        <p className="investments__source">Estimado desde a migração. O custo pode ser o valor de mercado naquela data, sem representar o custo histórico.</p>
      </> : <p>Importe as posições da conta internacional do Inter antes de informar o custo inicial.</p>}
      {error && <p className="notice notice--attention" role="alert">{error}</p>}
      <div className="sheet__actions">{available && <Button type="submit" variant="primary" aria-disabled={pending}>{pending ? "Salvando custo inicial…" : "Salvar custo inicial"}</Button>}<Button variant="ghost" aria-disabled={pending} onClick={() => { if (!busy.current) dialog.current?.close(); }}>Fechar</Button></div>
    </form>
  </dialog>;
}
