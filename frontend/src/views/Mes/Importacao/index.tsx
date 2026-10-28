// Mês › Importação (F-11 a F-13, F-04; draft mes-importacao.html, crítica D7 iteração 6). Extrato e
// fatura dos bancos pelas rotas /api/imports: o arquivo vira prévia, o que parece repetido pede uma
// decisão, e só a confirmação grava. Investimentos (B3, OKX) seguem na importação de Dinheiro.
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { ApiError, del, patchJson, postFile, postJson, request } from "../../../api/client";
import type { components } from "../../../api/types";
import { monthLabel, parseMonth } from "../../../app/month";
import { Icon } from "../../../app/Icons";
import Button, { ButtonLink } from "../../../components/Button";
import PageHeader from "../../../components/PageHeader";
import { useAccounts } from "../../Dinheiro/api";
import { money, plural, shortDate, signedMoney } from "../../Dinheiro/model";
import { FieldError, LoadState, Pill } from "../../Dinheiro/shared";
import { useRefreshMonth } from "../api";
import MesNav from "../MesNav";
import { bankImportHeadline } from "../model";
import Batches, { type Batch } from "./Batches";
import Manual from "./Manual";
import "../../Metas/Kit.css";
import "../Mes.css";

type Preview = components["schemas"]["BatchPreview"];
type Row = components["schemas"]["RowOut"];
type Accepted = components["schemas"]["PreviewAccepted"];
type Job = components["schemas"]["JobOut"];
type Candidate = Row["candidates"][number];

const TO_CHECK = new Set<Row["decision"]>(["revisar", "conflito"]);
const fileName = (file: File) => file.name.replace(/[\\/:*?"<>|]/g, "_").slice(0, 120) || "arquivo.ofx";
const todayText = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const PAGE = 500;
const candidateText = (item: Candidate) => `${shortDate(item.posted_on)} · ${item.description_original} · ${signedMoney(item.amount_cents, item.kind)}`;

/** A leitura roda num job (03 §6 `/jobs`); a prévia só existe depois que ele termina. */
async function waitJob(id: number) {
  for (let attempt = 0; attempt < 100; attempt++) {
    const job = await request<Job>(`/api/jobs/${id}`);
    if (job.status === "succeeded") return;
    if (job.status === "failed" || job.status === "cancelled") return;
    await wait(300);
  }
  throw new ApiError(0, "job_timeout", "A leitura está demorando. Veja a prévia em Últimas importações daqui a pouco.");
}

function RowLine({ row }: { row: Row }) {
  const kind = row.kind ?? (row.amount_cents < 0 ? "despesa" : "receita");
  return <><span className="import-row__date">{shortDate(row.posted_on)}</span>
    <span className="import-row__text">{row.description_original}</span>
    <span className="import-row__amount tabular-nums">{signedMoney(row.amount_cents, kind)}</span></>;
}

export default function Importacao({ month }: { month: string }) {
  const label = monthLabel(parseMonth(month)!);
  const client = useQueryClient();
  const accounts = useAccounts();
  const refreshMonth = useRefreshMonth();
  const [accountId, setAccountId] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [done, setDone] = useState<Batch | null>(null);
  const [chosen, setChosen] = useState<Record<number, number>>({});
  const [unchosen, setUnchosen] = useState<number | null>(null);
  const busyRef = useRef(false);
  const focusHeading = useRef(false);
  const form = useRef<HTMLFormElement>(null);

  const usable = (accounts.data ?? []).filter((item) => !item.archived_at && item.kind !== "investimento");
  const account = usable.find((item) => String(item.id) === accountId) ?? usable[0];
  const nameOf = (id: number) => (accounts.data ?? []).find((item) => item.id === id)?.name ?? "Conta";
  const batch = preview?.batch;
  const toCheck = batch?.pending_count ?? 0;
  const toCreate = preview?.rows.filter((row) => row.decision === "nova" || row.decision === "distinta").length ?? 0;
  const already = preview?.rows.filter((row) => row.decision === "duplicata").length ?? 0;
  const title = done ? `${plural(done.created_count, "lançamento importado", "lançamentos importados")} em ${label.name}.`
    : batch ? bankImportHeadline(batch.row_count, toCheck) : `Extratos e faturas de ${label.name} entram por aqui.`;
  useEffect(() => { document.title = `${title} · TomorrowPath`; }, [title]);
  useEffect(() => {
    if (!focusHeading.current) return;
    // O título muda com a etapa (arquivo, prévia, resultado); o foco acompanha para não cair no body.
    focusHeading.current = false;
    const h1 = document.querySelector<HTMLHeadingElement>("h1.headline__title");
    if (h1) { h1.tabIndex = -1; h1.focus(); }
  }, [title]);

  async function run(action: () => Promise<void>) {
    if (busyRef.current) return;
    busyRef.current = true; setBusy(true); setError("");
    try { await action(); }
    catch (failure) { setError(failure instanceof ApiError ? failure.message : "Não foi possível ler o arquivo. Nada foi gravado."); }
    finally { busyRef.current = false; setBusy(false); }
  }
  const refreshAll = () => Promise.all([client.invalidateQueries({ queryKey: ["imports"] }), refreshMonth()]);
  async function load(batchId: number) {
    const data = await request<Preview>(`/api/imports/${batchId}?limit=${PAGE}`);
    if (data.batch.state === "failed") throw new ApiError(0, data.batch.error_code ?? "failed", "Não foi possível ler este arquivo como OFX do banco. Nada foi gravado.");
    if (data.batch.state !== "preview") throw new ApiError(0, "already", "Este arquivo já foi importado. Ele aparece em Últimas importações.");
    // A API pagina a prévia, mas a decisão e o commit valem para o lote inteiro: a tela lê todas as linhas.
    const rows = [...data.rows];
    while (rows.length < data.total) {
      const next = await request<Preview>(`/api/imports/${batchId}?limit=${PAGE}&offset=${rows.length}`);
      if (!next.rows.length) break;
      rows.push(...next.rows);
    }
    focusHeading.current = true;
    setDone(null); setChosen({}); setUnchosen(null); setPreview({ ...data, rows });
  }
  function askPreview(event: FormEvent) {
    event.preventDefault();
    const problems: Record<string, string> = {};
    if (!file) problems.file = "Escolha o arquivo OFX do extrato ou da fatura.";
    setErrors(problems);
    if (problems.file) { form.current?.querySelector<HTMLElement>('[name="file"]')?.focus(); return; }
    void run(async () => {
      const params = new URLSearchParams({ account_id: String(account!.id), format: "ofx", filename: fileName(file!) });
      const accepted = await postFile<Accepted>(`/api/imports/preview?${params}`, file!);
      if (accepted.job_id !== null) await waitJob(accepted.job_id);
      try { await load(accepted.batch_id); } finally { void client.invalidateQueries({ queryKey: ["imports"] }); }
    });
  }
  function decide(row: Row, decision: "duplicata" | "distinta") {
    const target = row.candidates.length === 1 ? row.candidates[0].transaction_id : chosen[row.row_number];
    if (decision === "duplicata" && target === undefined) {
      setUnchosen(row.row_number);
      document.querySelector<HTMLInputElement>(`input[name="match-${row.row_number}"]`)?.focus();
      return;
    }
    setUnchosen(null);
    return run(async () => {
      const saved = await patchJson<Row>(`/api/imports/${batch!.id}/rows/${row.row_number}`, { expected_revision: batch!.revision, decision, ...(decision === "duplicata" ? { transaction_id: target } : {}) });
      // O PATCH muda só esta linha; o lote é relido para a revisão e a contagem do que falta.
      const head = await request<Preview>(`/api/imports/${batch!.id}?limit=1`);
      setPreview((current) => current && { ...current, batch: head.batch, rows: current.rows.map((item) => (item.row_number === saved.row_number ? saved : item)) });
    });
  }
  const commit = () => run(async () => {
    const result = await postJson<Batch>(`/api/imports/${batch!.id}/commit`, { expected_revision: batch!.revision });
    focusHeading.current = true;
    setPreview(null); setFile(null); setDone(result);
    await refreshAll();
  });
  const discard = () => run(async () => {
    await del(`/api/imports/${batch!.id}/preview`);
    focusHeading.current = true;
    setPreview(null); setFile(null);
    await refreshAll();
  });
  function reset() { focusHeading.current = true; setDone(null); setPreview(null); setFile(null); setError(""); setErrors({}); }

  const checking = preview?.rows.filter((row) => TO_CHECK.has(row.decision)) ?? [];
  const read = preview?.rows.filter((row) => !TO_CHECK.has(row.decision)) ?? [];
  return <>
    <PageHeader kicker={`Mês · ${label.full}`} title={title} long sub={batch ? `${nameOf(batch.account_id)} · ${batch.display_name} · total lido ${money(batch.sum_cents)}` : undefined} />
    <MesNav month={month} />
    <div className="money month-import">
      <LoadState queries={[accounts]} what="as contas" staleTitle="Contas desatualizadas" />
      {done && <section className="next-step" aria-labelledby="import-done">
        <div className="next-step__body"><h2 id="import-done" className="next-step__title">{`Revisar e fechar ${label.name}`}</h2>
          <p className="next-step__meta">{plural(done.created_count, "lançamento novo entra", "lançamentos novos entram")} para revisar no Fechamento{done.linked_count ? `; ${plural(done.linked_count, "já estava", "já estavam")} no TomorrowPath` : ""}.</p>
          {error && <p className="notice notice--attention" role="alert"><Icon name="i-atencao" />{error}</p>}</div>
        <div className="next-step__actions"><ButtonLink variant="primary" to={`/mes/${month}/fechamento`}>Ir para o fechamento</ButtonLink><Button onClick={reset}>Importar outro arquivo</Button></div>
      </section>}
      {accounts.data && !done && !preview && <section className="stage" aria-label="Arquivo"><div className="stage__frame">
        {!usable.length ? <div className="import-form">
          <h2>Extrato ou fatura do banco</h2>
          <p>Cadastre a conta corrente ou o cartão antes de importar.</p>
          <ButtonLink to="/dinheiro/contas">Ver contas</ButtonLink>
        </div> : <form ref={form} className="import-form bank-import" onSubmit={askPreview} noValidate aria-busy={busy}>
          <h2>Extrato ou fatura do banco</h2>
          <div className="field"><label className="field__label" htmlFor="bank-account">Conta</label>
            <select id="bank-account" disabled={busy} className="field__control" value={account?.id} onChange={(event) => setAccountId(event.target.value)}>
              {usable.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select></div>
          <div className="field"><label className="field__label" htmlFor="bank-file">Arquivo OFX</label>
            <input id="bank-file" disabled={busy} name="file" className="field__control" type="file" accept=".ofx" aria-invalid={Boolean(errors.file) || undefined}
              aria-describedby={errors.file ? "bank-file-error" : "bank-file-hint"} onChange={(event) => setFile(event.target.files?.[0] ?? null)} />
            <p id="bank-file-hint" className="field__hint">Por enquanto, só OFX. CSV e PDF dos bancos chegam com os próximos leitores.</p>
            <FieldError id="bank-file-error" message={errors.file} /></div>
          <p className="money-note">Nada é gravado antes de você conferir a prévia.</p>
          {error && <p className="notice notice--attention" role="alert"><Icon name="i-atencao" />{error}</p>}
          <div className="review__actions"><Button type="submit" variant="primary" aria-disabled={busy || undefined}>{busy ? "Lendo o arquivo…" : "Ver a prévia"}</Button></div>
        </form>}
      </div></section>}
      {preview && batch && <>
        <section className="stage" aria-label="Prévia do arquivo"><div className="stage__frame import-preview">
          {(toCheck > 0 || already > 0) && <p className="import-preview__counts">{batch.row_count > toCheck && <span>{plural(batch.row_count - toCheck, "lido", "lidos")}</span>}{toCheck > 0 && <span>{toCheck} para conferir</span>}{already > 0 && <span>{already} já {already === 1 ? "estava" : "estavam"} no TomorrowPath</span>}</p>}
          {checking.length > 0 && <ul className="import-rows">{checking.map((row) => <li key={row.row_number} className="import-row import-row--check">
            <RowLine row={row} />
            <Pill tone="attention" icon="i-atencao">Para conferir</Pill>
            <p className="import-row__note">{row.decision === "conflito" ? "O banco repetiu o código deste lançamento com outro conteúdo." : "Parece com um lançamento que já está no TomorrowPath."}</p>
            {row.candidates.length === 1 && <p className="import-row__match tabular-nums">Já existe: {candidateText(row.candidates[0])}</p>}
            {row.candidates.length > 1 && <fieldset className="import-row__match" aria-describedby={unchosen === row.row_number ? `match-error-${row.row_number}` : undefined}>
              <legend>Qual lançamento é o mesmo?</legend>
              {row.candidates.map((item) => <label key={item.transaction_id} className="import-row__choice tabular-nums">
                <input type="radio" name={`match-${row.row_number}`} checked={chosen[row.row_number] === item.transaction_id}
                  onChange={() => { setChosen((previous) => ({ ...previous, [row.row_number]: item.transaction_id })); setUnchosen(null); }} />
                {candidateText(item)}
              </label>)}
              <FieldError id={`match-error-${row.row_number}`} message={unchosen === row.row_number ? "Escolha qual lançamento é o mesmo." : undefined} />
            </fieldset>}
            <div className="review__actions">
              {row.candidates.length > 0 && <Button aria-disabled={busy || undefined} onClick={() => void decide(row, "duplicata")}>É o mesmo lançamento</Button>}
              <Button aria-disabled={busy || undefined} onClick={() => void decide(row, "distinta")}>São lançamentos diferentes</Button>
            </div>
          </li>)}</ul>}
          {read.length > 0 && <details className="fold import-read" open={checking.length === 0 || undefined}>
            <summary><Icon name="i-chevron" />{plural(read.length, "lançamento lido", "lançamentos lidos")}</summary>
            <ul className="import-rows">{read.map((row) => <li key={row.row_number} className="import-row">
              <RowLine row={row} />
              <span className="import-row__state">{row.decision === "duplicata" ? "Já estava" : "Lido"}</span>
            </li>)}</ul>
          </details>}
        </div></section>
        <section className="next-step" aria-labelledby="import-next">
          <div className="next-step__body">
            <h2 id="import-next" className="next-step__title">{toCheck ? `Falta conferir ${plural(toCheck, "valor", "valores")}.` : `${plural(batch.row_count, "lançamento conferido", "lançamentos conferidos")}.`}</h2>
            <p className="next-step__meta">Cada lançamento entra no mês da própria data, em {nameOf(batch.account_id)}.</p>
            {error && <p className="notice notice--attention" role="alert"><Icon name="i-atencao" />{error}</p>}
          </div>
          <div className="next-step__actions">
            {!toCheck && <Button variant="primary" aria-disabled={busy || undefined} onClick={() => void commit()}>{busy ? "Importando…" : `Importar ${plural(toCreate, "lançamento", "lançamentos")}`}</Button>}
            <Button variant="ghost" aria-disabled={busy || undefined} onClick={() => void discard()}>Descartar prévia</Button>
          </div>
        </section>
      </>}
      {accounts.data && <Manual month={month} accounts={usable} today={todayText()} />}
      {accounts.data && <Batches accounts={accounts.data} openId={batch?.id} onOpen={(item) => void run(() => load(item.id))} />}
      <section className="import-links" aria-labelledby="investments-title">
        <h2 id="investments-title">Relatórios de investimentos</h2>
        <p className="money-note">O relatório mensal da B3 e os arquivos da OKX entram pela importação de investimentos.</p>
        <ButtonLink to="/dinheiro/importar">Importar investimentos</ButtonLink>
      </section>
    </div>
  </>;
}
