import { parseDateInput, parseMonthInput } from "../../../components/FormInput/parse";
// Mês › Importação (F-11 a F-13, F-04; draft mes-importacao.html, crítica D7 iteração 6; I-2). Extrato e
// fatura dos bancos pelas rotas /api/imports: OFX e PDF Inter vão para a prévia; CSV e XLSX passam pela
// inspeção, que reconhece um perfil salvo ou abre o mapeamento. O que parece repetido pede uma
// decisão, e só a confirmação grava. Investimentos (B3, OKX) seguem na importação de Dinheiro.
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { ApiError, del, patchJson, postFile, postJson, request } from "../../../api/client";
import type { components } from "../../../api/types";
import { monthLabel, parseMonth } from "../../../app/month";
import { Icon } from "../../../app/Icons";
import Button, { ButtonLink } from "../../../components/Button";
import PageHeader from "../../../components/PageHeader";
import { StartTrail } from "../../Comecar/StartLink";
import { useAccounts, useCategories, useRules } from "../../Dinheiro/api";
import { useInvoicePayments, useTransferGroups } from "../../Dinheiro/Transferencias/api";
import { doubleWarning } from "../../Dinheiro/Transferencias/statementTransfers";
import { money, plural, shortDate, signedMoney, type Account, type Currency } from "../../Dinheiro/model";
import { FieldError, LoadState, Pill } from "../../Dinheiro/shared";
import { useRefreshMonth } from "../api";
import MesNav from "../MesNav";
import { bankImportHeadline } from "../model";
import Batches, { type Batch } from "./Batches";
import Historico, { type Choice, type NewCategory } from "./Historico";
import Manual from "./Manual";
import Mapeamento, { type Profile } from "./Mapeamento";
import { fullDate, importKind, type Inspection, type Mapping } from "./Mapeamento/model";
import MoverAbertura from "./MoverAbertura";
import NovaConta from "./NovaConta";
import ExtratoConta from "./ExtratoConta";
import type { PartyChoice } from "./accountStatement";
import FaturaResumo from "./FaturaResumo";
import { pdfFailure, statementReady, type StatementDates } from "./cardStatement";
import { accountLabel, CURRENCY_MISMATCH, USD_SHEET, XLSX_CURRENCY_HINT } from "./currency";
import { ofxFailure } from "./ofxFailure";
import "../../Metas/Kit.css";
import "../Mes.css";
import "./Importacao.css";

type Preview = components["schemas"]["BatchPreview"];
type Row = components["schemas"]["RowOut"];
type Accepted = components["schemas"]["PreviewAccepted"];
type Job = components["schemas"]["JobOut"];
type Inspected = components["schemas"]["InspectionOut"];
type Candidate = Row["candidates"][number];

const TO_CHECK = new Set<Row["decision"]>(["revisar", "conflito"]);
const fileName = (file: File) => file.name.replace(/[\\/:*?"<>|]/g, "_").slice(0, 120) || "arquivo";
const todayText = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const PAGE = 500;
const candidateText = (item: Candidate, pdf: boolean, currency: Currency | undefined) => `${(pdf ? fullDate : shortDate)(item.posted_on)} · ${item.description_original} · ${signedMoney(item.amount_cents, item.kind, currency)}`;

/** Erros da inspeção (422 com o código do leitor) que pedem uma ação diferente da mensagem genérica. */
const INSPECT_FAILURE: Record<string, string> = {
  xls_antigo: "Este arquivo está no formato antigo do Excel. Abra no Excel, salve como .xlsx e escolha de novo.",
  arquivo_grande_demais: "A planilha passa de 20 mil linhas ou 60 colunas. Divida o arquivo e importe por partes.",
  arquivo_invalido: "Não foi possível ler a planilha. Confira se o arquivo é CSV ou XLSX. Nada foi gravado.",
};
/** Leitura com o perfil que falhou no job: o perfil volta para edição com o motivo. */
const TABULAR_FAILURE: Record<string, string> = {
  linhas_invalidas: "Algumas linhas não puderam ser lidas com este perfil. Confira o formato da data, o separador decimal e o sinal. Nada foi gravado.",
  coluna_ausente: "Uma coluna do perfil não está neste arquivo. Edite o perfil ou crie outro. Nada foi gravado.",
  aba_ausente: "A aba do perfil não está neste arquivo. Edite o perfil. Nada foi gravado.",
  formato_incompativel: "O perfil é de outro tipo de arquivo. Escolha outro perfil ou crie um novo. Nada foi gravado.",
};
const TABULAR = new Set(["csv", "xlsx"]);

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

function RowLine({ row, pdf, currency, category }: { row: Row; pdf: boolean; currency?: Currency; category?: string }) {
  const kind = row.kind ?? (row.amount_cents < 0 ? "despesa" : "receita");
  const original = row.original_currency && row.original_scale !== null && row.original_minor_units !== null
    ? new Intl.NumberFormat("pt-BR", {
      style: "currency", currency: row.original_currency, currencyDisplay: "code",
      minimumFractionDigits: row.original_scale, maximumFractionDigits: row.original_scale,
    }).format(Math.abs(row.original_minor_units) / 10 ** row.original_scale)
    : null;
  return <><span className="import-row__date">{(pdf ? fullDate : shortDate)(row.posted_on)}</span>
    <span className="import-row__text">{row.description_original}{pdf && <span className="ledger__meta">{category ?? "Sem categoria"}{row.category_source === "regra" ? " · por regra" : row.category_source === "manual" ? " · manual" : ""}</span>}
      {original && <span className="ledger__meta">Valor original {original}</span>}</span>
    <span className="import-row__amount tabular-nums">{signedMoney(row.amount_cents, kind, currency)}</span></>;
}

export default function Importacao({ month }: { month: string }) {
  const label = monthLabel(parseMonth(month)!);
  const client = useQueryClient();
  const accounts = useAccounts();
  const categories = useCategories();
  const rules = useRules();
  const refreshMonth = useRefreshMonth();
  const [accountId, setAccountId] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [previewStale, setPreviewStale] = useState(false);
  const [statementDates, setStatementDates] = useState<StatementDates>({ competence_month: "", closes_on: "" });
  const [statementConflict, setStatementConflict] = useState(false);
  const [statementError, setStatementError] = useState("");
  const [done, setDone] = useState<Batch | null>(null);
  const [chosen, setChosen] = useState<Record<number, number>>({});
  const [unchosen, setUnchosen] = useState<number | null>(null);
  // Planilha: o arquivo e a inspeção ficam só na memória da tela, para gerar a prévia de novo.
  const [sheet, setSheet] = useState<{ file: File; data: Inspected; account: Account } | null>(null);
  const [profileId, setProfileId] = useState<number | null>(null);
  const [mapping, setMapping] = useState<{ start: Mapping | null; profile?: Profile; inspection?: Inspection } | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [historical, setHistorical] = useState(false);
  const [creating, setCreating] = useState(false);
  // Frases que dizem o que acabou de mudar quando o título fica igual (prévia refeita, abertura movida).
  const [status, setStatus] = useState("");
  const [doneStatus, setDoneStatus] = useState("");
  const [moving, setMoving] = useState(false);
  // Cada pedido é um objeto novo: o foco vai para o alvo mesmo quando o título não muda.
  const [focusTarget, setFocusTarget] = useState<{ id: string } | null>(null);
  const busyRef = useRef(false);
  const form = useRef<HTMLFormElement>(null);
  const focusOn = (id: string) => setFocusTarget({ id });

  const usable = (accounts.data ?? []).filter((item) => !item.archived_at && item.kind !== "investimento");
  const pdf = file !== null && importKind(file.name) === "pdf";
  const destinations = pdf ? usable.filter((item) => item.kind === "cartao" && item.currency === "BRL") : usable;
  const selected = usable.find((item) => String(item.id) === accountId) ?? usable[0];
  const account = pdf && selected?.currency === "USD"
    ? undefined
    : destinations.find((item) => String(item.id) === accountId) ?? destinations[0];
  const accountOf = (id: number) => accounts.data?.find((item) => item.id === id);
  const batch = preview?.batch;
  const batchAccount = batch && accountOf(batch.account_id);
  const nameOf = (id: number) => accountLabel(accountOf(id));
  const statement = batch?.card_statement;
  const statementAllowed = batch?.format !== "pdf" || Boolean(statement && !statementConflict && statementReady(statement, statementDates));
  const tabular = batch ? TABULAR.has(batch.format) : false;
  const toCheck = batch?.pending_count ?? 0;
  const toCreate = preview?.rows.filter((row) => row.decision === "nova" || row.decision === "distinta").length ?? 0;
  const already = preview?.rows.filter((row) => row.decision === "duplicata").length ?? 0;
  const bankAccount = preview?.statement;
  // Transferência não tem categoria: no extrato da conta, ela não é pendência.
  const noCategory = bankAccount ? preview.rows.filter((row) => row.category_id === null && row.kind !== "transferencia").length : batch?.uncategorized_count ?? 0;
  // Depois de importar: o que o extrato e as faturas deixaram para conferir em Transferências.
  const groups = useTransferGroups(done !== null);
  const payments = useInvoicePayments(done !== null);
  const waiting = done ? (groups.data ?? []).reduce((sum, group) => sum + group.legs.length, 0) : 0;
  const double = done ? doubleWarning(payments.data ?? []) : "";
  const matches = sheet?.data.profiles ?? [];
  const recognized = !preview && !done && !mapping && sheet && matches.length > 0 ? matches.find((item) => item.id === profileId) ?? matches[0] : null;
  const doneMonth = done?.card_statement?.competence_month ?? month;
  const title = done ? `${plural(done.created_count, "lançamento importado", "lançamentos importados")} em ${monthLabel(parseMonth(doneMonth)!).name}.`
    : batch ? bankImportHeadline(batch.row_count, toCheck)
    : mapping ? (mapping.profile ? `Editar o perfil “${mapping.profile.name}”.` : "Escolha as colunas desta planilha.")
    : recognized ? `Planilha reconhecida como “${recognized.name}”.`
    : `Extratos e faturas de ${label.name} entram por aqui.`;
  useEffect(() => { document.title = `${title} · TomorrowPath`; }, [title]);
  useEffect(() => {
    if (!focusTarget) return;
    // A etapa troca o conteúdo (arquivo, mapeamento, prévia, resultado); o foco vai para o título ou para
    // a frase do que mudou, para não cair no body quando o botão some.
    const element = focusTarget.id === "h1" ? document.querySelector<HTMLElement>("h1.headline__title") : document.getElementById(focusTarget.id);
    if (!element) return;
    if (!element.hasAttribute("tabindex")) element.tabIndex = -1;
    element.focus();
  }, [focusTarget]);

  async function run(action: () => Promise<void>, datesError = false) {
    if (busyRef.current) return;
    busyRef.current = true; setBusy(true); setError(""); setStatementError("");
    try { await action(); }
    catch (failure) {
      if (failure instanceof ApiError && failure.status === 409 && statement) setStatementConflict(true);
      if (batch && tabular && failure instanceof ApiError && failure.code === "preview_stale") {
        setPreviewStale(true);
        setError("Gere uma nova prévia antes de importar.");
        focusOn("import-error");
        return;
      }
      const format = sheet?.data.inspection.kind ?? batch?.format;
      const message = failure instanceof ApiError
        ? failure.code === "currency_mismatch" ? (format === "xlsx" ? `${CURRENCY_MISMATCH} ${XLSX_CURRENCY_HINT}` : CURRENCY_MISMATCH)
          : failure.code.startsWith("pdf_") || failure.code === "total_divergente" ? pdfFailure(failure.code) : failure.message
        : "Não foi possível concluir. Tente de novo.";
      if (datesError) { setStatementError(message); focusOn("statement-error"); }
      else setError(message);
    }
    finally { busyRef.current = false; setBusy(false); }
  }
  const refreshAll = () => Promise.all([client.invalidateQueries({ queryKey: ["imports"] }), client.invalidateQueries({ queryKey: ["money", "accounts"] }), refreshMonth()]);
  async function load(batchId: number, focus = "h1") {
    const data = await request<Preview>(`/api/imports/${batchId}?limit=${PAGE}`);
    if (data.batch.state === "failed") {
      const code = data.batch.error_code ?? "failed";
      throw new ApiError(0, code, TABULAR.has(data.batch.format)
        ? TABULAR_FAILURE[code] ?? "Não foi possível ler esta planilha com o perfil escolhido. Nada foi gravado."
        : data.batch.format === "pdf" ? pdfFailure(code)
        : `${ofxFailure(code) ?? "Não foi possível ler este arquivo como OFX do banco."} Nada foi gravado.`);
    }
    if (data.batch.state !== "preview") throw new ApiError(0, "already", "Este arquivo já foi importado. Ele aparece em Últimas importações.");
    // A API pagina a prévia, mas a decisão e o commit valem para o lote inteiro: a tela lê todas as linhas.
    const rows = [...data.rows];
    while (rows.length < data.total) {
      const next = await request<Preview>(`/api/imports/${batchId}?limit=${PAGE}&offset=${rows.length}`);
      if (!next.rows.length) break;
      rows.push(...next.rows);
    }
    focusOn(focus);
    setDone(null); setChosen({}); setUnchosen(null); setMapping(null); setPreview({ ...data, rows });
    setPreviewStale(false);
    setStatementDates((current) => ({
      competence_month: data.batch.card_statement?.competence_month ?? (batch?.id === batchId ? current.competence_month : ""),
      closes_on: data.batch.card_statement?.closes_on ?? (batch?.id === batchId ? current.closes_on : ""),
    }));
    if (batch?.id !== batchId) setStatementConflict(false);
    setHistorical((current) => current || data.batch.historical || data.batch.cutoff_on !== null);
  }
  /** A amostra para editar um perfil: reconhecido pela aba e linha dele (cabeçalho detectado diferente),
   * o arquivo é lido de novo nessa posição, para a tela mostrar o que o perfil vai ler. */
  async function profileInspection(target: Profile): Promise<Inspection> {
    const current = sheet!;
    const saved = (target.mapping as unknown as Mapping).file;
    const detected = current.data.inspection;
    if (target.header_fingerprint === detected.header_fingerprint || saved.kind !== detected.kind) return detected;
    const params = new URLSearchParams({ filename: fileName(current.file), header_row: String(saved.header_row) });
    if (saved.kind === "xlsx" && saved.sheet) params.set("sheet", saved.sheet);
    return (await postFile<Inspected>(`/api/imports/inspect?${params}`, current.file)).inspection;
  }
  async function editProfile(target: Profile) {
    const inspection = await profileInspection(target).catch(() => sheet!.data.inspection);
    focusOn("h1");
    setPreview(null); setMapping({ start: target.mapping as unknown as Mapping, profile: target, inspection });
  }
  /** Prévia de planilha com o perfil; uma prévia anterior do mesmo arquivo é descartada. */
  async function previewSheet(chosenProfile: Profile, cutoff: string | null, replaces?: number, focus = "h1") {
    const current = sheet!;
    const params = new URLSearchParams({ account_id: String(current.account.id), format: current.data.inspection.kind, filename: fileName(current.file), profile_id: String(chosenProfile.id) });
    if (cutoff) params.set("cutoff_on", cutoff);
    const accepted = await postFile<Accepted>(`/api/imports/preview?${params}`, current.file);
    if (accepted.job_id !== null) await waitJob(accepted.job_id);
    setProfile(chosenProfile);
    try {
      await load(accepted.batch_id, focus);
      if (replaces !== undefined && replaces !== accepted.batch_id) await del(`/api/imports/${replaces}/preview`).catch(() => undefined);
    } catch (failure) {
      // Quem veio de um perfil reconhecido volta para edição. Um formulário já aberto mantém o rascunho.
      if (!mapping && failure instanceof ApiError && failure.code in TABULAR_FAILURE) await editProfile(chosenProfile);
      throw failure;
    } finally { void client.invalidateQueries({ queryKey: ["imports"] }); }
  }
  function askPreview(event: FormEvent) {
    event.preventDefault();
    const problems: Record<string, string> = {};
    const kind = file ? importKind(file.name) : null;
    if (!file) problems.file = "Escolha o arquivo do extrato ou da fatura.";
    else if (!kind) problems.file = "Escolha um arquivo OFX, CSV, XLSX ou PDF Inter.";
    if (!account) problems.account = kind === "pdf" ? "Escolha uma conta de cartão ativa em reais para a fatura Inter." : "Escolha uma conta de destino.";
    else if (kind === "ofx" && account.currency === "USD") problems.account = "Para importar OFX, escolha uma conta em BRL. Em uma conta em USD, use uma planilha genérica.";
    setErrors(problems);
    if (problems.file) { form.current?.querySelector<HTMLElement>('[name="file"]')?.focus(); return; }
    if (problems.account) { document.getElementById("bank-account")?.focus(); return; }
    void run(async () => {
      if (kind === "ofx" || kind === "pdf") {
        const params = new URLSearchParams({ account_id: String(account!.id), format: kind, filename: fileName(file!) });
        const accepted = await postFile<Accepted>(`/api/imports/preview?${params}`, file!);
        if (accepted.job_id !== null) await waitJob(accepted.job_id);
        try { await load(accepted.batch_id); } finally { void client.invalidateQueries({ queryKey: ["imports"] }); }
        return;
      }
      let data: Inspected;
      try { data = await postFile<Inspected>(`/api/imports/inspect?${new URLSearchParams({ filename: fileName(file!) })}`, file!); }
      catch (failure) {
        if (failure instanceof ApiError && INSPECT_FAILURE[failure.code]) throw new ApiError(failure.status, failure.code, INSPECT_FAILURE[failure.code]);
        throw failure;
      }
      if (data.statement) {
        if (account!.currency === "USD") throw new ApiError(0, "currency_mismatch", CURRENCY_MISMATCH);
        const params = new URLSearchParams({ account_id: String(account!.id), format: "csv", filename: fileName(file!) });
        const accepted = await postFile<Accepted>(`/api/imports/preview?${params}`, file!);
        if (accepted.job_id !== null) await waitJob(accepted.job_id);
        setHistorical(false); setStatus("");
        try { await load(accepted.batch_id); } finally { void client.invalidateQueries({ queryKey: ["imports"] }); }
        return;
      }
      focusOn("h1");
      setSheet({ file: file!, data, account: account! }); setProfileId(data.profiles[0]?.id ?? null); setHistorical(false); setStatus("");
      setMapping(data.profiles.length ? null : { start: data.guess_mapping as unknown as Mapping | null });
    });
  }
  function decide(row: Row, decision: "duplicata" | "distinta") {
    if (previewStale) return;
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
  const commit = () => {
    if (busyRef.current || toCheck || !statementAllowed || previewStale) return;
    return run(async () => {
      const result = await postJson<Batch>(`/api/imports/${batch!.id}/commit`, { expected_revision: batch!.revision, ...(tabular ? { historical } : {}) });
      focusOn("h1");
      setPreview(null); setFile(null); setSheet(null); setStatus(""); setDoneStatus(""); setDone(result);
      // Sem await: a tela de concluído já tem botões, e o run ocupado engoliria o clique.
      void refreshAll();
    });
  };
  const confirmStatement = () => {
    if (busyRef.current || !statement || statement.difference_cents !== 0 || !statementDates.competence_month || !statementDates.closes_on) return;
    const competence_month = parseMonthInput(statementDates.competence_month);
    const closes_on = parseDateInput(statementDates.closes_on);
    if (!competence_month || !closes_on || closes_on > statement.due_on) return;
    return run(async () => {
      await patchJson<Batch>(`/api/imports/${batch!.id}/card-statement`, { expected_revision: batch!.revision, competence_month, closes_on });
      await load(batch!.id, "statement-title");
      setStatementConflict(false);
      await refreshAll();
    }, true);
  };
  const saveStatement = (holder_name: string | null, choices: Record<string, PartyChoice | null>, text: string) => run(async () => {
    await patchJson<Batch>(`/api/imports/${batch!.id}/account-statement`, { expected_revision: batch!.revision, holder_name, choices });
    await load(batch!.id, "statement-status");
    setStatus(text);
  });
  const discard = () => run(async () => {
    await del(`/api/imports/${batch!.id}/preview`);
    focusOn("h1");
    if (previewStale) setAccountId(String(batch!.account_id));
    setPreview(null); setPreviewStale(false); setFile(null); setSheet(null);
    setStatus(previewStale ? "Prévia descartada. Escolha o arquivo novamente para gerar uma nova prévia." : "Prévia descartada. Nenhum lançamento foi importado.");
    await refreshAll();
  });
  const reread = () => run(async () => {
    const profiles = await request<Profile[]>("/api/imports/profiles");
    const currentProfile = profiles.find((item) => item.id === profile!.id) ?? profile!;
    const cutoff = batch!.cutoff_on ?? null;
    await del(`/api/imports/${batch!.id}/preview`);
    // Se a releitura for recusada, mantenha o arquivo e o perfil na tela para edição.
    await editProfile(currentProfile);
    setPreviewStale(false);
    void refreshAll();
    await previewSheet(currentProfile, cutoff);
  });
  function reset() {
    focusOn("h1");
    setDone(null); setPreview(null); setPreviewStale(false); setFile(null); setSheet(null); setMapping(null); setProfile(null); setError(""); setErrors({}); setStatus(""); setDoneStatus("");
  }
  async function saveCategories(choices: Record<string, Choice>, create: NewCategory[], created: (keys: string[], id: number) => void) {
    const ids: Record<string, number> = {};
    try {
      // Cada nome novo uma vez; o que já foi criado vira escolha de categoria na tela, para repetir
      // depois de uma falha não criar de novo.
      for (const item of create) {
        const category = await postJson<{ id: number }>("/api/money/categories", { name: item.name, type: item.type });
        for (const key of item.keys) ids[key] = category.id;
        created(item.keys, category.id);
      }
    } finally { await client.invalidateQueries({ queryKey: ["money", "categories"] }); }
    const map: Record<string, number | null> = { ...profile!.category_map };
    for (const [key, choice] of Object.entries(choices)) {
      if (choice.kind === "nome") delete map[key];
      else if (choice.kind === "nenhuma") map[key] = null;
      else if (choice.kind === "categoria") map[key] = choice.id;
      else map[key] = ids[key];
    }
    const saved = await patchJson<Profile>(`/api/imports/profiles/${profile!.id}`, { expected_revision: profile!.revision, category_map: map });
    await redo("Prévia refeita com a correspondência das categorias.", () => previewSheet(saved, batch!.cutoff_on ?? null, batch!.id, "import-status"));
  }
  /** A frase entra antes da prévia nova, para o foco ter onde cair quando o título não muda. */
  async function redo(text: string, action: () => Promise<void>) {
    setStatus(text);
    try { await action(); } catch (failure) { setStatus(""); throw failure; }
  }
  const redoCutoff = (cutoff: string | null) => redo(cutoff ? `Prévia refeita com a data de corte em ${fullDate(cutoff)}.` : "Prévia refeita sem a data de corte.",
    () => previewSheet(profile!, cutoff, batch!.id, "import-status"));
  function moved(saved: Account, cents: number) {
    setDoneStatus(`Abertura movida para ${fullDate(saved.opening_date)}, com saldo de ${money(cents, saved.currency)} nesse dia.`);
    void client.invalidateQueries({ queryKey: ["money", "accounts"] });
  }

  const doneAccount = done ? (accounts.data ?? []).find((item) => item.id === done.account_id) : undefined;
  const checking = preview?.rows.filter((row) => TO_CHECK.has(row.decision)) ?? [];
  const read = preview?.rows.filter((row) => !TO_CHECK.has(row.decision)) ?? [];
  const notice = error ? <div id="import-error" className="notice notice--attention" role="alert" tabIndex={-1}><Icon name="i-atencao" /><span>{error}</span>
    {batch && !previewStale && <Button variant="ghost" disabled={busy} onClick={() => void run(() => load(batch.id))}>Atualizar prévia</Button>}</div> : null;
  return <>
    <PageHeader kicker={`Mês · ${label.full}`} title={title} long sub={batch ? `${nameOf(batch.account_id)} · ${batch.display_name}${statement ? "" : ` · total lido ${money(batch.sum_cents, batchAccount?.currency)}`}` : sheet && !done ? `${accountLabel(sheet.account)} · ${sheet.file.name}` : undefined} />
    <MesNav month={month} />
    <div className="money month-import">
      <StartTrail />
      <LoadState queries={[accounts]} what="as contas" staleTitle="Contas desatualizadas" />
      {done && <section className="next-step" aria-labelledby="import-done">
        <div className="next-step__body"><h2 id="import-done" className="next-step__title">{done.card_statement ? "Revisar os itens da fatura" : `Revisar e fechar ${monthLabel(parseMonth(doneMonth)!).name}`}</h2>
          <p className="next-step__meta">{plural(done.created_count, "lançamento novo entra", "lançamentos novos entram")} para revisar {done.card_statement ? "na fatura" : "no Fechamento"}{done.linked_count ? `; ${plural(done.linked_count, "já estava", "já estavam")} no TomorrowPath` : ""}.</p>
          {doneAccount?.currency === "USD" && <p className="next-step__meta">Conta de destino em USD · {doneAccount.name}</p>}
          {done.historical && <p className="next-step__meta">Backup feito antes da carga.</p>}
          {done.historical && <p className="next-step__meta">{`Histórico: ${plural(done.reviewed_count, "lançamento entrou revisado", "lançamentos entraram revisados")} e ${plural(done.unreviewed_count, "ficou", "ficaram")} para revisar.`}</p>}
          {!done.card_statement && doneAccount && done.before_opening_count > 0 && done.first_row_on && !doneStatus && <>
            <p className="next-step__meta">{`${plural(done.before_opening_count, "lançamento é", "lançamentos são")} de antes da abertura de ${doneAccount.name}, em ${fullDate(doneAccount.opening_date)}. O saldo da conta não mudou. Se quiser incluir esses lançamentos no cálculo do saldo, você pode mover a abertura; o saldo de abertura será ajustado para manter o saldo atual.`}</p>
            <div className="review__actions"><Button aria-disabled={busy || undefined} onClick={() => { if (!busy) setMoving(true); }}>{`Mover a abertura para ${fullDate(done.first_row_on)}`}</Button></div>
          </>}
          {doneStatus && <p id="import-done-status" className="next-step__meta" role="status" tabIndex={-1}>{doneStatus}</p>}
          {waiting > 0 && <p className="next-step__meta">{plural(waiting, "transferência espera", "transferências esperam")} a outra conta.</p>}
          {double && <p className="notice notice--attention"><Icon name="i-atencao" />{double}</p>}
          {notice}</div>
        <div className="next-step__actions">{done.card_statement?.invoice_id != null
          ? <ButtonLink variant="primary" to={`/dinheiro/faturas/${done.card_statement.invoice_id}`}>Revisar fatura</ButtonLink>
          : <ButtonLink variant="primary" to={`/mes/${doneMonth}/fechamento`}>Ir para o fechamento</ButtonLink>}<ButtonLink to={`/dinheiro/lancamentos?mes=${doneMonth}&conta=${done.account_id}&resolver=rapido`}>Resolver rápido os lançamentos</ButtonLink>{(waiting > 0 || double) && <ButtonLink to="/dinheiro/transferencias">Conferir transferências</ButtonLink>}<Button onClick={reset}>Importar outro arquivo</Button></div>
      </section>}
      {accounts.data && !done && !preview && !sheet && <section className="stage" aria-label="Arquivo"><div className="stage__frame">
        {!usable.length ? <div className="import-form">
          <h2>Extrato ou fatura do banco</h2>
          <p>Cadastre a conta corrente ou o cartão antes de importar.</p>
          <div className="review__actions"><Button variant="primary" onClick={() => setCreating(true)}>Nova conta</Button><ButtonLink to="/dinheiro/contas">Ver contas</ButtonLink></div>
        </div> : <form ref={form} className="import-form bank-import" onSubmit={askPreview} noValidate aria-busy={busy}>
          <h2>Extrato ou fatura do banco</h2>
          <div className="field"><label className="field__label" htmlFor="bank-account">Conta</label>
            <div className="bank-import__account">
              <select id="bank-account" disabled={busy} className="field__control" value={account?.id ?? ""} aria-invalid={Boolean(errors.account) || undefined} aria-describedby={errors.account ? "bank-account-error bank-account-hint" : "bank-account-hint"} onChange={(event) => { setAccountId(event.target.value); setErrors({}); setError(""); }}>
                {!destinations.length && <option value="">Cadastre um cartão em reais</option>}
                {!account && destinations.length > 0 && <option value="" disabled>Escolha um cartão em reais</option>}
                {destinations.map((item) => <option key={item.id} value={item.id}>{accountLabel(item)}</option>)}
              </select>
              <Button aria-disabled={busy || undefined} onClick={() => { if (!busy) setCreating(true); }}>Nova conta</Button>
            </div><p id="bank-account-hint" className="field__hint">{pdf ? "Fatura Inter em PDF: escolha uma conta de cartão ativa em reais." : account?.currency === "USD" ? USD_SHEET : "Moeda da conta de destino: BRL."}</p><FieldError id="bank-account-error" message={errors.account} /></div>
          <div className="field"><label className="field__label" htmlFor="bank-file">Arquivo do banco</label>
            <input id="bank-file" disabled={busy} name="file" className="field__control" type="file" accept=".ofx,.csv,.xlsx,.xls,.pdf" aria-invalid={Boolean(errors.file) || undefined}
              aria-describedby={errors.file ? "bank-file-error" : "bank-file-hint"} onChange={(event) => { setFile(event.target.files?.[0] ?? null); setErrors({}); setError(""); }} />
            <p id="bank-file-hint" className="field__hint">OFX, CSV ou planilha XLSX do banco. Para a fatura do cartão Inter, envie o PDF baixado no app ou site do Inter. Alguns formatos de fatura ainda não são reconhecidos.</p>
            <FieldError id="bank-file-error" message={errors.file} /></div>
          <p className="money-note">Nenhum lançamento é importado antes de você conferir e confirmar a prévia.</p>
          {status && <p className="money-note" role="status">{status}</p>}
          {notice}
          <div className="review__actions"><Button type="submit" variant="primary" aria-disabled={busy || undefined}>{busy ? "Lendo o arquivo…" : "Ver a prévia"}</Button></div>
        </form>}
      </div></section>}
      {recognized && sheet && <section className="stage" aria-label="Perfil da planilha"><div className="stage__frame import-form" aria-busy={busy}>
        <h2>{`Perfil “${recognized.name}”`}</h2>
        <p className="money-note">As colunas deste arquivo são as do perfil salvo. A prévia usa o mesmo mapeamento.</p>
        {sheet.account.currency === "USD" && <p className="money-note">{USD_SHEET}</p>}
        {matches.length > 1 && <div className="field"><label className="field__label" htmlFor="sheet-profile">Perfil</label>
          <select id="sheet-profile" className="field__control" disabled={busy} value={recognized.id} onChange={(event) => setProfileId(Number(event.target.value))}>
            {matches.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select></div>}
        {notice}
        <div className="review__actions">
          <Button variant="primary" aria-disabled={busy || undefined} onClick={() => void run(() => previewSheet(recognized, null))}>{busy ? "Lendo o arquivo…" : "Ver a prévia"}</Button>
          <Button aria-disabled={busy || undefined} onClick={() => void run(() => editProfile(recognized))}>Editar o perfil</Button>
          <Button aria-disabled={busy || undefined} onClick={() => { if (!busy) { focusOn("h1"); setMapping({ start: sheet.data.guess_mapping as unknown as Mapping | null }); } }}>Criar outro perfil</Button>
          <Button variant="ghost" aria-disabled={busy || undefined} onClick={() => { if (!busy) reset(); }}>Escolher outro arquivo</Button>
        </div>
      </div></section>}
      {mapping && sheet && !preview && !done && <>
        {notice}
        <Mapeamento key={mapping.profile?.id ?? "novo"} file={sheet.file} inspection={mapping.inspection ?? sheet.data.inspection} start={mapping.start} profile={mapping.profile} currency={sheet.account.currency}
          onCancel={reset} onSaved={(saved) => run(() => previewSheet(saved, null))} />
      </>}
      {preview && batch && <>
        {statement && <p className="money-note"><ButtonLink variant="ghost" to="/dinheiro/regras">Dinheiro › Regras</ButtonLink> · {rules.data ? plural(rules.data.filter(rule => rule.active).length, "regra ativa", "regras ativas") : rules.isError ? "Não foi possível carregar a contagem de regras." : "Carregando regras…"}. Categorias atribuídas por regras são preservadas.</p>}
        {statement && <FaturaResumo statement={statement} dates={statementDates} busy={busy} needsConfirmation={statementConflict}
          error={statementError} onRefresh={() => void run(() => load(batch.id))}
          newAmount={preview.rows.filter((row) => row.decision === "nova" || row.decision === "distinta").reduce((sum, row) => sum - row.amount_cents, 0)}
          onChange={setStatementDates} onConfirm={() => void confirmStatement()} />}
        {bankAccount && <ExtratoConta key={batch.id} statement={bankAccount} already={already} busy={busy} status={status} error={error}
          onSave={(holder, choices, text) => void saveStatement(holder, choices, text)} />}
        {tabular && <section className="stage" aria-label="Tipo de importação"><div className="stage__frame import-kind">
          <fieldset className="import-kinds" disabled={busy}>
            <legend>{bankAccount ? "Como importar" : "O que é esta planilha"}</legend>
            <label className="money-check"><input type="radio" name="import-mode" checked={!historical} onChange={() => setHistorical(false)} /><span>Extrato do mês <span className="money-note">· os lançamentos entram para revisar</span></span></label>
            <label className="money-check"><input type="radio" name="import-mode" checked={historical} onChange={() => setHistorical(true)} /><span>{bankAccount ? "Histórico" : "Histórico (planilha antiga)"} <span className="money-note">· o que já tem categoria entra revisado</span></span></label>
          </fieldset>
          {status && !bankAccount && <p id="import-status" className="money-note" role="status" tabIndex={-1}>{status}</p>}
          <Historico key={batch.id} batch={batch} historical={historical} account={batchAccount} canRedo={Boolean(sheet && profile)} busy={busy || previewStale}
            onCutoff={(cutoff) => void run(() => redoCutoff(cutoff))}
            onCategories={(choices, create, created) => void run(() => saveCategories(choices, create, created))} />
        </div></section>}
        <section className="stage" aria-label="Prévia do arquivo"><div className="stage__frame import-preview">
          {(toCheck > 0 || already > 0) && <p className="import-preview__counts">{batch.row_count > toCheck && <span>{plural(batch.row_count - toCheck, "lido", "lidos")}</span>}{toCheck > 0 && <span>{toCheck} para conferir</span>}{already > 0 && <span>{already} já {already === 1 ? "estava" : "estavam"} no TomorrowPath</span>}</p>}
          {checking.length > 0 && <ul className="import-rows">{checking.map((row) => <li key={row.row_number} className={`import-row import-row--check${batch.format === "pdf" ? " import-row--pdf" : ""}`}>
            <RowLine row={row} pdf={batch.format === "pdf"} currency={batchAccount?.currency} category={categories.data?.find(category => category.id === row.category_id)?.name} />
            <Pill tone="attention" icon="i-atencao">Para conferir</Pill>
            <p className="import-row__note">{row.decision === "conflito" ? "O banco repetiu o código deste lançamento com outro conteúdo." : "Parece com um lançamento que já está no TomorrowPath."}</p>
            {row.candidates.length === 1 && <p className="import-row__match tabular-nums">Já existe: {candidateText(row.candidates[0], batch.format === "pdf", batchAccount?.currency)}</p>}
            {row.candidates.length > 1 && <fieldset className="import-row__match" aria-describedby={unchosen === row.row_number ? `match-error-${row.row_number}` : undefined}>
              <legend>Qual lançamento é o mesmo?</legend>
              {row.candidates.map((item) => <label key={item.transaction_id} className="import-row__choice tabular-nums">
                <input type="radio" name={`match-${row.row_number}`} checked={chosen[row.row_number] === item.transaction_id}
                  disabled={previewStale} onChange={() => { setChosen((previous) => ({ ...previous, [row.row_number]: item.transaction_id })); setUnchosen(null); }} />
                {candidateText(item, batch.format === "pdf", batchAccount?.currency)}
              </label>)}
              <FieldError id={`match-error-${row.row_number}`} message={unchosen === row.row_number ? "Escolha qual lançamento é o mesmo." : undefined} />
            </fieldset>}
            <div className="review__actions">
              {row.candidates.length > 0 && <Button aria-disabled={busy || previewStale || undefined} onClick={() => void decide(row, "duplicata")}>É o mesmo lançamento</Button>}
              <Button aria-disabled={busy || previewStale || undefined} onClick={() => void decide(row, "distinta")}>São lançamentos diferentes</Button>
            </div>
          </li>)}</ul>}
          {read.length > 0 && <details className="fold import-read" open={(checking.length === 0 && !bankAccount) || undefined}>
            <summary><Icon name="i-chevron" />{plural(read.length, "lançamento lido", "lançamentos lidos")}</summary>
            <ul className="import-rows">{read.map((row) => <li key={row.row_number} className={`import-row${batch.format === "pdf" ? " import-row--pdf" : ""}`}>
              <RowLine row={row} pdf={batch.format === "pdf"} currency={batchAccount?.currency} category={categories.data?.find(category => category.id === row.category_id)?.name} />
              <span className="import-row__state">{row.decision === "duplicata" ? "Já estava" : "Lido"}</span>
            </li>)}</ul>
          </details>}
          {(batch.format === "pdf" || tabular && noCategory > 0) && <p className="money-note">{`${plural(noCategory, "lançamento fica", "lançamentos ficam")} sem categoria por enquanto.`}</p>}
        </div></section>
        <section className="next-step" aria-labelledby="import-next">
          <div className="next-step__body">
            <h2 id="import-next" className="next-step__title">{batch.format === "pdf" && !statementAllowed
              ? statement?.difference_cents !== 0 ? "Não foi possível conferir esta fatura." : "Falta confirmar as datas da fatura."
              : toCheck ? `Falta conferir ${plural(toCheck, "valor", "valores")}.`
              : batch.format === "pdf" ? `${plural(batch.row_count, "lançamento pronto", "lançamentos prontos")} para importar.`
              : `${plural(batch.row_count, "lançamento conferido", "lançamentos conferidos")}.`}</h2>
            <p className="next-step__meta">{batch.format === "pdf"
              ? statementAllowed ? `As compras entram em ${monthLabel(parseMonth(statement!.competence_month!)!).full}, em ${nameOf(batch.account_id)}.` : statement?.difference_cents !== 0 ? pdfFailure("total_divergente") : "Confirme a competência e o fechamento da fatura antes de importar."
              : `Cada lançamento entra no mês da própria data, em ${nameOf(batch.account_id)}.`}</p>
            {notice}
          </div>
          <div className="next-step__actions">
            {previewStale && sheet && profile && <Button variant="primary" disabled={busy} onClick={() => void reread()}>Descartar e reler arquivo</Button>}
            {!toCheck && !previewStale && <Button variant="primary" aria-disabled={busy || !statementAllowed || undefined} onClick={() => void commit()}>{busy ? "Importando…" : `Importar ${plural(toCreate, "lançamento", "lançamentos")}`}</Button>}
            <Button variant="ghost" aria-disabled={busy || undefined} onClick={() => void discard()}>Descartar prévia</Button>
          </div>
        </section>
      </>}
      {accounts.data && <Manual month={month} accounts={usable} today={todayText()} />}
      {accounts.data && <Batches accounts={accounts.data} openId={batch?.id} onOpen={(item) => void run(async () => { await load(item.id); setSheet(null); setProfile(null); setHistorical(item.historical || item.cutoff_on !== null); setStatus(""); setFile(null); setAccountId(String(item.account_id)); })} />}
      <section className="import-links" aria-labelledby="investments-title">
        <h2 id="investments-title">Relatórios de investimentos</h2>
        <p className="money-note">Importe os relatórios da B3, os arquivos da OKX e o extrato mensal da DriveWealth em PDF.</p>
        <ButtonLink to="/dinheiro/importar">Importar investimentos</ButtonLink>
      </section>
    </div>
    {moving && !done?.card_statement && done?.first_row_on && doneAccount && <MoverAbertura account={doneAccount} date={done.first_row_on} onClose={() => setMoving(false)} onMoved={moved} />}
    {creating && <NovaConta today={todayText()} onClose={() => setCreating(false)} onCreated={(created) => {
      setAccountId(String(created.id));
      void client.invalidateQueries({ queryKey: ["money", "accounts"] });
    }} />}
  </>;
}
