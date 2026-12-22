import { useEffect, useLayoutEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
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
import { accountGoneText, driveWealthCheck, fileName, lostText, targetAccount, wasRefused } from "./envios";

type Preview = components["schemas"]["DriveWealthPreview"];
type Kind = "acao" | "etf" | "reit";
const cents = (value: number) => {
  const amount = BigInt(value);
  const abs = amount < 0n ? -amount : amount;
  return dollars(`${amount < 0n ? "-" : ""}${abs / 100n}.${String(abs % 100n).padStart(2, "0")}`);
};

type Props = {
  accounts: Account[]; onTitleChange: (title: string) => void;
  /** Os avisos ficam com a tela Importar, que os guarda mesmo quando a resposta chega depois de a pessoa sair daqui. */
  lostNotices: ReactNode; onLost: (sha: string, text: string) => void; onImported: (sha: string) => void;
};

export default function DriveWealth({ accounts, onTitleChange, lostNotices, onLost, onImported }: Props) {
  const client = useQueryClient();
  const usable = accounts.filter(item => !item.archived_at && item.kind === "investimento" && item.custodian === "DriveWealth" && item.currency === "USD");
  const [accountId, setAccountId] = useState("");
  const account = targetAccount(usable, accountId);
  const accountGone = Boolean(accountId && !account);
  const [file, setFile] = useState<File | null>(null);
  // Depois de um envio sem confirmação, o arquivo e os tipos informados continuam valendo.
  const [fileKept, setFileKept] = useState(false);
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
    // Um envio em andamento espera a resposta: só ela diz se vira aviso, resultado ou recusa.
    if (!accountGone || busy) return;
    setError(""); setFileKept(true); setPreview(null);
  }, [accountGone, busy, preview]);
  useLayoutEffect(() => {
    if (previousStep.current !== step) heading.current?.focus();
    previousStep.current = step;
  }, [step]);
  const period = preview ?? done;
  const month = period ? monthLabel(parseMonth(period.month)!).full : "";
  const title = done ? `O extrato de ${month} da DriveWealth entrou.` : preview ? `Confira o extrato de ${month} da DriveWealth.` : "O extrato da DriveWealth entra por aqui.";
  useEffect(() => onTitleChange(title), [title, onTitleChange]);

  function reset() {
    setFile(null); setFileKept(false); setPreview(null); setLabels({}); setChecked(false); setError(""); setErrors({}); setDone(null);
  }
  async function run(action: () => Promise<void>, lost?: () => void) {
    if (busyRef.current) return;
    busyRef.current = true; setBusy(true); setError("");
    try { await action(); }
    catch (failure) {
      if (lost && !wasRefused(failure)) lost();
      else {
        // A recusa pode ser da conta, arquivada em outra aba depois da última leitura da lista.
        if (failure instanceof ApiError && failure.status === 422) void client.invalidateQueries({ queryKey: ["money", "accounts"] });
        setError(failure instanceof ApiError ? failure.message : "Não foi possível ler o extrato. Tente de novo.");
      }
    }
    finally { busyRef.current = false; setBusy(false); }
  }
  function read(event: FormEvent) {
    event.preventDefault();
    if (!account) { setErrors({ account: "Escolha a conta." }); document.getElementById("dw-account")?.focus(); return; }
    if (!file) { setErrors({ file: "Escolha o extrato mensal em PDF." }); document.getElementById("dw-file")?.focus(); return; }
    void run(async () => {
      const data = await postFile<Preview>(`/api/investments/imports/drivewealth/preview?account_id=${account.id}`, file);
      setPreview(data); if (!fileKept) setLabels({}); setChecked(false); setErrors({});
    });
  }
  function confirm() {
    if (!account || !file || !preview) return;
    const missing = preview.classifications_required.filter(symbol => !labels[symbol]);
    const next = Object.fromEntries(missing.map(symbol => [`kind-${symbol}`, "Informe o tipo deste investimento, incluindo se é REIT."]));
    if (preview.difference_cents && !checked) next.difference = "Confira a diferença entre o resumo e as posições antes de importar.";
    setErrors(next);
    if (Object.keys(next).length) { document.getElementById(missing.length ? `dw-kind-${missing[0]}` : "dw-difference")?.focus(); return; }
    const sentAt = new Date();
    void run(async () => {
      const params = new URLSearchParams({ account_id: String(account.id), preview_sha256: preview.preview_sha256, classifications: JSON.stringify(labels), difference_confirmed: String(checked) });
      await postFile(`/api/investments/imports/drivewealth/confirm?${params}`, file);
      onImported(preview.preview_sha256);
      setDone(preview); setPreview(null); setFile(null);
      await Promise.all([readAgain(client, "investments"), readAgain(client, "goal-portfolio"), client.invalidateQueries({ queryKey: ["settings"] })]);
    }, () => {
      onLost(preview.preview_sha256, lostText(file.name, `${account.name} (${month})`, sentAt, driveWealthCheck(preview)));
      setFileKept(true); setPreview(null);
    });
  }
  const goneNotice = accountGone && <p className="notice notice--attention" role="alert"><Icon name="i-atencao" />{accountGoneText(accounts.find(item => String(item.id) === accountId)?.name, usable.length > 0)}</p>;
  if (!usable.length && !preview && !done) return <section className="stage"><div className="stage__frame import-form"><h2 ref={heading} tabIndex={-1}>Cadastrar a conta do Inter em dólar</h2><p>Cadastre a conta do Inter em dólar antes de importar o extrato.</p>{goneNotice}{lostNotices}<ButtonLink to="/dinheiro/contas">Ver contas</ButtonLink></div></section>;
  return <section className="stage" aria-label="Extrato da DriveWealth"><div className="stage__frame money" aria-busy={busy && !done}>
    {done ? <><h2 ref={heading} tabIndex={-1}>Extrato importado.</h2><p>{plural(done.positions.length, "posição", "posições")} e {plural(done.movements.filter(row => row.kind === "rendimento").length, "dividendo", "dividendos")} de {month} importados.</p><p>As posições e os dividendos aparecem em Investimentos, com a data do extrato.</p>{lostNotices}<div className="review__actions"><ButtonLink to="/dinheiro/investimentos">Ver investimentos</ButtonLink><Button onClick={reset}>Importar outro extrato</Button></div></> : !preview ? <form className="import-form" onSubmit={read} noValidate>
      <h2 ref={heading} tabIndex={-1}>Escolher o PDF do mês</h2><p>Posições e dividendos em dólar da conta internacional do Inter. Nada é gravado antes da prévia.</p>
      {goneNotice}
      <div className="field"><label className="field__label" htmlFor="dw-account">Conta</label><select id="dw-account" className="field__control" value={account?.id ?? ""} disabled={busy} aria-invalid={Boolean(errors.account) || undefined} aria-describedby={errors.account ? "dw-account-error" : undefined} onChange={event => { setAccountId(event.target.value); if (account) setFile(null); setFileKept(!account && Boolean(file)); setError(""); setErrors({}); }}>{!account && <option value="" disabled>Escolha a conta</option>}{usable.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select><FieldError id="dw-account-error" message={errors.account} /></div>
      <div className="field"><label className="field__label" htmlFor="dw-file">Arquivo PDF</label><input key={accountId || account?.id} id="dw-file" className="field__control" type="file" accept=".pdf" disabled={busy} aria-invalid={Boolean(errors.file) || undefined} aria-describedby={[fileKept && file && "dw-file-kept", errors.file && "dw-file-error"].filter(Boolean).join(" ") || undefined} onChange={event => { setFile(event.target.files?.[0] ?? null); setFileKept(false); setLabels({}); if (account) setAccountId(String(account.id)); setError(""); setErrors({}); }} />{fileKept && file && <p id="dw-file-kept" className="money-note" style={{ overflowWrap: "anywhere" }}>Arquivo escolhido: {fileName(file)}</p>}<FieldError id="dw-file-error" message={errors.file} /></div>
      {lostNotices}
      <Button type="submit" variant="primary" aria-disabled={busy}>{busy ? "Lendo o extrato…" : "Ver a prévia"}</Button>
      {lostNotices && <ButtonLink to="/dinheiro/investimentos">Ver investimentos</ButtonLink>}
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
