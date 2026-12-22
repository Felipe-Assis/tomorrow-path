import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { ApiError, postFile } from "../../../api/client";
import type { components } from "../../../api/types";
import Button, { ButtonLink } from "../../../components/Button";
import { Icon } from "../../../app/Icons";
import type { Account } from "../model";
import { dollars, readAgain } from "../../Investimentos/model";
import { monthLabel, parseMonth } from "../../../app/month";
import { plural } from "../model";
import { FieldError } from "../shared";

type Preview = components["schemas"]["DriveWealthPreview"];
type Kind = "acao" | "etf" | "reit";
const cents = (value: number) => {
  const amount = BigInt(value);
  const abs = amount < 0n ? -amount : amount;
  return dollars(`${amount < 0n ? "-" : ""}${abs / 100n}.${String(abs % 100n).padStart(2, "0")}`);
};

export default function DriveWealth({ accounts, onTitleChange }: { accounts: Account[]; onTitleChange: (title: string) => void }) {
  const client = useQueryClient();
  const [accountId, setAccountId] = useState(accounts[0]?.id ?? 0);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [labels, setLabels] = useState<Record<string, Kind>>({});
  const [checked, setChecked] = useState(false);
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const [error, setError] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [done, setDone] = useState<Preview | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const step = done ? "done" : preview ? "preview" : "file";
  const previousStep = useRef(step);
  useLayoutEffect(() => {
    if (previousStep.current !== step) heading.current?.focus();
    previousStep.current = step;
  }, [step]);
  const period = preview ?? done;
  const month = period ? monthLabel(parseMonth(period.month)!).full : "";
  const title = done ? `O extrato de ${month} da DriveWealth entrou.` : preview ? `Confira o extrato de ${month} da DriveWealth.` : "O extrato da DriveWealth entra por aqui.";
  useEffect(() => onTitleChange(title), [title, onTitleChange]);

  function reset() {
    setFile(null); setPreview(null); setLabels({}); setChecked(false); setError(""); setErrors({}); setDone(null);
  }
  async function run(action: () => Promise<void>) {
    if (busyRef.current) return;
    busyRef.current = true; setBusy(true); setError("");
    try { await action(); }
    catch (failure) { setError(failure instanceof ApiError ? failure.message : "Não foi possível ler o extrato. Tente de novo."); }
    finally { busyRef.current = false; setBusy(false); }
  }
  function read(event: FormEvent) {
    event.preventDefault();
    if (!file) { setErrors({ file: "Escolha o extrato mensal em PDF." }); document.getElementById("dw-file")?.focus(); return; }
    void run(async () => {
      const data = await postFile<Preview>(`/api/investments/imports/drivewealth/preview?account_id=${accountId}`, file);
      setPreview(data); setLabels({}); setChecked(false); setErrors({});
    });
  }
  function confirm() {
    if (!file || !preview) return;
    const missing = preview.classifications_required.filter(symbol => !labels[symbol]);
    const next = Object.fromEntries(missing.map(symbol => [`kind-${symbol}`, "Informe o tipo deste investimento, incluindo se é REIT."]));
    if (preview.difference_cents && !checked) next.difference = "Confira a diferença entre o resumo e as posições antes de importar.";
    setErrors(next);
    if (Object.keys(next).length) { document.getElementById(missing.length ? `dw-kind-${missing[0]}` : "dw-difference")?.focus(); return; }
    void run(async () => {
      const params = new URLSearchParams({ account_id: String(accountId), preview_sha256: preview.preview_sha256, classifications: JSON.stringify(labels), difference_confirmed: String(checked) });
      await postFile(`/api/investments/imports/drivewealth/confirm?${params}`, file);
      setDone(preview); setPreview(null); setFile(null);
      await Promise.all([readAgain(client, "investments"), readAgain(client, "goal-portfolio"), client.invalidateQueries({ queryKey: ["settings"] })]);
    });
  }
  if (!accounts.length) return <section className="stage"><div className="stage__frame import-form"><h2>Cadastrar a conta do Inter em dólar</h2><p>Cadastre a conta do Inter em dólar antes de importar o extrato.</p><ButtonLink to="/dinheiro/contas">Ver contas</ButtonLink></div></section>;
  return <section className="stage" aria-label="Extrato da DriveWealth"><div className="stage__frame money" aria-busy={busy && !done}>
    {done ? <><h2 ref={heading} tabIndex={-1}>Extrato importado.</h2><p>{plural(done.positions.length, "posição", "posições")} e {plural(done.movements.filter(row => row.kind === "rendimento").length, "dividendo", "dividendos")} de {month} importados.</p><p>As posições e os dividendos aparecem em Investimentos, com a data do extrato.</p><div className="review__actions"><ButtonLink to="/dinheiro/investimentos">Ver investimentos</ButtonLink><Button onClick={reset}>Importar outro extrato</Button></div></> : !preview ? <form className="import-form" onSubmit={read} noValidate>
      <h2 ref={heading} tabIndex={-1}>Escolher o PDF do mês</h2><p>Posições e dividendos em dólar da conta internacional do Inter. Nada é gravado antes da prévia.</p>
      <div className="field"><label className="field__label" htmlFor="dw-account">Conta</label><select id="dw-account" className="field__control" value={accountId} disabled={busy} onChange={event => { setAccountId(Number(event.target.value)); setFile(null); setError(""); }}>{accounts.map(account => <option key={account.id} value={account.id}>{account.name}</option>)}</select></div>
      <div className="field"><label className="field__label" htmlFor="dw-file">Arquivo PDF</label><input key={accountId} id="dw-file" className="field__control" type="file" accept=".pdf" disabled={busy} aria-invalid={Boolean(errors.file) || undefined} aria-describedby={errors.file ? "dw-file-error" : undefined} onChange={event => { setFile(event.target.files?.[0] ?? null); setError(""); setErrors({}); }} /><FieldError id="dw-file-error" message={errors.file} /></div>
      <Button type="submit" variant="primary" aria-disabled={busy}>{busy ? "Lendo o extrato…" : "Ver a prévia"}</Button>
    </form> : <>
      <h2 ref={heading} tabIndex={-1}>Extrato de {month} da DriveWealth</h2>
      <p>Dividendos líquidos: {dollars(preview.net_dividends_native)}, já sem o imposto retido.</p>
      <dl className="investments__facts"><div><dt>Resumo do extrato</dt><dd>{cents(preview.ending_value_cents)}</dd></div><div><dt>Soma das posições</dt><dd>{cents(preview.holdings_value_cents)}</dd></div><div><dt>Diferença</dt><dd>{cents(preview.difference_cents)}</dd></div></dl>
      {preview.difference_cents !== 0 && <p className="notice notice--attention"><Icon name="i-atencao" />O resumo não confere com as posições. Confira as duas somas antes de importar.</p>}
      <div className="import-table"><table><caption>Posições em dólar</caption><thead><tr><th scope="col">Investimento</th><th scope="col">Quantidade</th><th scope="col">Valor</th></tr></thead><tbody>{preview.positions.map((row, i) => <tr key={i}><td>{row.asset.symbol} · {row.asset.name}</td><td>{row.quantity?.replace(".", ",")}</td><td>{dollars(row.value_native ?? null)}</td></tr>)}</tbody></table></div>
      {preview.classifications_required.length > 0 && <fieldset className="import-kinds"><legend>Tipo dos investimentos novos</legend><p>O extrato não distingue REIT de ação. Informe uma vez por investimento.</p>{preview.classifications_required.map(symbol => <div className="field" key={symbol}><label className="field__label" htmlFor={`dw-kind-${symbol}`}>Tipo de {symbol}</label><select id={`dw-kind-${symbol}`} className="field__control" value={labels[symbol] ?? ""} disabled={busy} aria-invalid={Boolean(errors[`kind-${symbol}`]) || undefined} aria-describedby={errors[`kind-${symbol}`] ? `dw-kind-${symbol}-error` : undefined} onChange={event => { setLabels(previous => ({ ...previous, [symbol]: event.target.value as Kind })); setErrors(previous => ({ ...previous, [`kind-${symbol}`]: "" })); setError(""); }}><option value="">Escolha o tipo</option><option value="acao">Ação</option><option value="etf">ETF</option><option value="reit">REIT</option></select><FieldError id={`dw-kind-${symbol}-error`} message={errors[`kind-${symbol}`]} /></div>)}</fieldset>}
      {preview.movements.length > 0 && <details className="money-fold"><summary><Icon name="i-chevron" />Dividendos e imposto retido</summary><ul>{preview.movements.map((row, i) => <li key={i}>{row.posted_on.split("-").reverse().join("/")} · {row.asset?.symbol} · {row.kind === "imposto_retido" ? "Imposto retido" : "Dividendo"} · {dollars(row.native_amount)}</li>)}</ul></details>}
      {preview.unknown_activities.map((row, i) => <p className="notice notice--attention" key={i}><Icon name="i-atencao" />{row.activity_type === "BUY" ? "Compra (BUY)" : row.activity_type} em {row.posted_on.split("-").reverse().join("/")}: atividade não reconhecida, não será importada.</p>)}
      <p className="money-note">Reimportar o mesmo mês troca as posições e os movimentos daquele mês. Custo inicial e remessas não mudam.</p>
      {preview.difference_cents !== 0 && <div className="field"><label className="money-check"><input id="dw-difference" type="checkbox" disabled={busy} checked={checked} aria-invalid={Boolean(errors.difference) || undefined} aria-describedby={errors.difference ? "dw-difference-error" : undefined} onChange={event => { setChecked(event.target.checked); setErrors(previous => ({ ...previous, difference: "" })); setError(""); }} /><span>Conferi a diferença e quero importar as posições do extrato.</span></label><FieldError id="dw-difference-error" message={errors.difference} /></div>}
      <div className="review__actions"><Button variant="primary" aria-disabled={busy} onClick={confirm}>{busy ? "Importando…" : "Importar o extrato"}</Button><Button aria-disabled={busy} onClick={() => { if (!busyRef.current) reset(); }}>Escolher outro arquivo</Button></div>
    </>}
    {error && <p className="notice notice--attention" role="alert"><Icon name="i-atencao" />{error}</p>}
  </div></section>;
}
