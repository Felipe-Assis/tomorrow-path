// Mapeamento de planilha (I-2, item 2): a amostra do arquivo, uma escolha de coluna para cada campo
// do contrato import-mapping-v1 e, ao lado, as primeiras linhas como vão entrar. Salvar grava o
// perfil (POST ou PATCH /api/imports/profiles) e devolve o perfil para a prévia de sempre.
// O arquivo fica só na memória da tela; a amostra vem da inspeção e não é guardada no navegador.
import { useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import { ApiError, patchJson, postFile, postJson } from "../../../../api/client";
import type { components } from "../../../../api/types";
import { Icon } from "../../../../app/Icons";
import Button from "../../../../components/Button";
import { signedMoney, type Currency } from "../../../Dinheiro/model";
import { FieldError } from "../../../Dinheiro/shared";
import { USD_SHEET, XLSX_CURRENCY_HINT } from "../currency";
import {
  amountCurrencyProblems, baseMapping, cleanMapping, convertSample, DATE_FORMATS, fitToInspection, fullDate, mappingProblems, profileNameFrom, signExample,
  type Inspection, type Mapping, type Problems,
} from "./model";
import IaSugestao from "./IaSugestao";
import "./Mapeamento.css";

export type Profile = components["schemas"]["ProfileOut"];

const fileName = (file: File) => file.name.replace(/[\\/:*?"<>|]/g, "_").slice(0, 120) || "planilha";

/** "Cabeçalho lido na linha 5: Data, Descrição, Valor." Com muitas colunas, as seis primeiras e quantas faltam. */
function headerRead(inspection: Inspection): string {
  const names = inspection.headers.filter(Boolean);
  const shown = !names.length ? "nenhum nome de coluna" : names.length > 6 ? `${names.slice(0, 6).join(", ")} e mais ${names.length - 6}` : names.join(", ");
  return `Cabeçalho lido na linha ${inspection.header_row + 1}: ${shown}.`;
}

export default function Mapeamento({ file, inspection: first, start, profile, currency, onSaved, onCancel }: {
  file: File;
  inspection: Inspection;
  currency: Currency;
  /** Palpite da inspeção, perfil sendo editado ou nada. */
  start: Mapping | null;
  profile?: Profile;
  /** A prévia roda dentro dela; o botão fica ocupado até terminar. */
  onSaved: (profile: Profile) => Promise<void>;
  onCancel: () => void;
}) {
  const [inspection, setInspection] = useState(first);
  // O perfil salvo lê como a amostra na tela (tipo, codificação, separador, aba, linha do cabeçalho).
  const [mapping, setMapping] = useState<Mapping>(() => fitToInspection(start ?? baseMapping(first), first));
  const [savedProfile, setSavedProfile] = useState(profile);
  const [name, setName] = useState(profile?.name ?? profileNameFrom(file.name));
  const [ignore, setIgnore] = useState((start?.ignore_rows_containing ?? []).join("\n"));
  const [headerRow, setHeaderRow] = useState(String(first.header_row + 1));
  const [errors, setErrors] = useState<Problems & { name?: string; header?: string; reviewed?: string }>({});
  // Sugestão da IA entra no formulário como rascunho: o dono confere e marca antes de salvar.
  const [suggested, setSuggested] = useState<{ missing: string[] } | null>(null);
  const [reviewed, setReviewed] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const form = useRef<HTMLFormElement>(null);
  const id = useId();

  const current: Mapping = { ...mapping, ignore_rows_containing: ignore.split("\n").map((text) => text.trim()).filter(Boolean) };
  const currencyProblems = amountCurrencyProblems(current, currency, inspection.columns);
  const incompatibleCurrency = Object.keys(currencyProblems).length > 0;
  const hasIgnoreRules = current.ignore_rows_containing.length > 0;
  // A inspeção agrega moedas por coluna, antes de aplicar as regras de ignorar.
  const blockingCurrencyProblems = hasIgnoreRules ? {} : currencyProblems;
  const fieldErrors = { ...errors, ...blockingCurrencyProblems };
  const converted = incompatibleCurrency ? [] : convertSample(inspection, current, 5, currency);
  const example = signExample(converted, currency);
  const debitCredit = mapping.sign === "debit_credit";
  const setColumn = (key: keyof Mapping["columns"], value: string) => setMapping((previous) => ({ ...previous, columns: { ...previous.columns, [key]: value || null } }));
  const setDescription = (index: number, value: string) => setMapping((previous) => {
    const description = [...previous.columns.description];
    description[index] = value;
    return { ...previous, columns: { ...previous.columns, description: description.filter((item, position) => item || position === 0 || position < index) } };
  });

  async function run(action: () => Promise<void>) {
    if (busyRef.current) return;
    busyRef.current = true; setBusy(true); setError("");
    try { await action(); }
    catch (failure) { setError(failure instanceof ApiError ? failure.message : "Não foi possível falar com o servidor local. Tente de novo."); }
    finally { busyRef.current = false; setBusy(false); }
  }

  function applySuggested(next: Mapping, missing: string[]) {
    setMapping(next);
    setIgnore(next.ignore_rows_containing.join("\n"));
    setSuggested({ missing });
    setReviewed(false);
    setErrors({});
  }

  /** Lê o arquivo de novo com a aba e a linha do cabeçalho escolhidas (POST /inspect, que não grava). */
  function reread(sheet: string | null, row: number) {
    void run(async () => {
      const params = new URLSearchParams({ filename: fileName(file), header_row: String(row) });
      if (sheet) params.set("sheet", sheet);
      try {
        const next = await postFile<components["schemas"]["InspectionOut"]>(`/api/imports/inspect?${params}`, file);
        setInspection(next.inspection);
        setMapping((previous) => fitToInspection(previous, next.inspection));
        setHeaderRow(String(next.inspection.header_row + 1));
        setErrors((previous) => ({ ...previous, header: undefined }));
      } catch (failure) {
        if (failure instanceof ApiError && failure.code === "linha_cabecalho_invalida") {
          setErrors((previous) => ({ ...previous, header: "Essa linha não existe neste arquivo. Use uma linha com os nomes das colunas." }));
          return;
        }
        throw failure;
      }
    });
  }
  function applyHeaderRow() {
    const row = Number(headerRow);
    if (!/^\d+$/.test(headerRow.trim()) || row < 1 || row > 201) {
      setErrors((previous) => ({ ...previous, header: "Use um número de 1 a 201." }));
      document.getElementById(`${id}-header`)?.focus();
      return;
    }
    reread(inspection.sheet, row - 1);
  }

  function save(event: FormEvent) {
    event.preventDefault();
    const problems: typeof errors = mappingProblems(current);
    if (!name.trim()) problems.name = "Dê um nome ao perfil, como o do banco.";
    if (suggested && !reviewed) problems.reviewed = "Confira as colunas sugeridas e marque que revisou antes de salvar.";
    setErrors(problems);
    const firstKey = Object.keys({ ...problems, ...blockingCurrencyProblems })[0];
    if (firstKey) { form.current?.querySelector<HTMLElement>(`[data-field="${firstKey}"]`)?.focus(); return; }
    void run(async () => {
      const body = { name: name.trim(), header_fingerprint: inspection.header_fingerprint, mapping: cleanMapping(current) };
      const saved = savedProfile
        ? await patchJson<Profile>(`/api/imports/profiles/${savedProfile.id}`, { expected_revision: savedProfile.revision, ...body })
        : await postJson<Profile>("/api/imports/profiles", { ...body, origin: suggested ? "ia" : "manual" });
      setSavedProfile(saved);
      await onSaved(saved);
    });
  }

  const describe = (key: keyof typeof errors, hasHint = false) => ({
    "data-field": key, "aria-invalid": Boolean(fieldErrors[key]) || undefined,
    "aria-describedby": [fieldErrors[key] ? `${id}-${key}-error` : "", hasHint ? `${id}-${key}-hint` : ""].filter(Boolean).join(" ") || undefined,
  });
  const columnSelect = (key: keyof Problems | "installment" | "category", label: string, value: string | null, onChange: (value: string) => void, optional: boolean, hint?: string): ReactNode =>
    <div className="field">
      <label className="field__label" htmlFor={`${id}-${key}`}>{label}</label>
      <select id={`${id}-${key}`} className="field__control" value={value ?? ""} disabled={busy} onChange={(event) => onChange(event.target.value)} {...describe(key as keyof typeof errors, Boolean(hint))}>
        <option value="">{optional ? "Não tem" : "Escolha a coluna"}</option>
        {inspection.headers.map((header, index) => header && <option key={`${index}-${header}`} value={header}>{header}</option>)}
      </select>
      {hint && <p id={`${id}-${key}-hint`} className="field__hint">{hint}</p>}
      <FieldError id={`${id}-${key}-error`} message={fieldErrors[key as keyof typeof errors]} />
    </div>;

  return <section className="stage mapping" aria-labelledby={`${id}-title`}><div className="stage__frame mapping__frame">
    <h2 id={`${id}-title`}>{profile ? `Editar o perfil “${profile.name}”` : "Como ler esta planilha"}</h2>
    <p className="money-note">Escolha a coluna de cada informação. Ao lado, as primeiras linhas aparecem como vão entrar. Os lançamentos só são importados após a confirmação da prévia.</p>
    {currency === "USD" && <p className="money-note">{USD_SHEET}</p>}
    {!profile && <IaSugestao inspection={inspection} disabled={busy} onSuggested={applySuggested} focusAfter={() => document.getElementById(`${id}-suggested`)} />}
    {suggested && <div className="mapping__reviewed">
      <p id={`${id}-suggested`} className="notice" tabIndex={-1}><Icon name="i-atencao" /><span>A IA sugeriu as colunas abaixo. Confira cada escolha e as linhas ao lado antes de salvar; nada foi salvo.{suggested.missing.length ? ` A sugestão citou colunas que não existem nesta planilha (${suggested.missing.join(", ")}); escolha-as à mão.` : ""}</span></p>
    </div>}
    <div className="import-table mapping__sample" role="region" aria-labelledby={`${id}-sample`} tabIndex={0}>
      <table>
        <caption id={`${id}-sample`}>{`Amostra do arquivo: ${inspection.sample_rows.length === 1 ? "1 linha" : `${inspection.sample_rows.length} linhas`} depois do cabeçalho`}</caption>
        <thead><tr><th scope="col" className="num">Linha</th>{inspection.headers.map((header, index) => <th key={index} scope="col">{header || `Coluna ${index + 1}`}</th>)}</tr></thead>
        <tbody>{inspection.sample_rows.map((row, index) => <tr key={index}><th scope="row" className="num">{inspection.header_row + 2 + index}</th>{inspection.headers.map((_, column) => <td key={column}>{row[column] ?? ""}</td>)}</tr>)}</tbody>
      </table>
    </div>
    <form ref={form} className="mapping__grid" onSubmit={save} noValidate aria-busy={busy}>
      <div className="mapping__fields">
        <fieldset className="mapping__group">
          <legend>Onde estão os lançamentos</legend>
          {inspection.kind === "xlsx" && inspection.sheets.length > 1 && <div className="field">
            <label className="field__label" htmlFor={`${id}-sheet`}>Aba</label>
            <select id={`${id}-sheet`} className="field__control" value={inspection.sheet ?? ""} disabled={busy} onChange={(event) => reread(event.target.value, inspection.header_row)}>
              {inspection.sheets.map((sheet) => <option key={sheet} value={sheet}>{sheet}</option>)}
            </select>
          </div>}
          <div className="field">
            <label className="field__label" htmlFor={`${id}-header`}>Linha do cabeçalho</label>
            <div className="mapping__inline">
              <input id={`${id}-header`} className="field__control" inputMode="numeric" value={headerRow} disabled={busy} onChange={(event) => setHeaderRow(event.target.value)} {...describe("header", true)} />
              <Button aria-disabled={busy || undefined} onClick={applyHeaderRow}>Ler esta linha como cabeçalho</Button>
            </div>
            <p id={`${id}-header-hint`} className="field__hint">A linha do arquivo com os nomes das colunas. As linhas antes dela são ignoradas.</p>
            <p className="money-note mapping__header-read">{headerRead(inspection)}</p>
            <FieldError id={`${id}-header-error`} message={errors.header} />
          </div>
        </fieldset>
        <fieldset className="mapping__group">
          <legend>Colunas</legend>
          {columnSelect("date", "Data", mapping.columns.date, (value) => setMapping((previous) => ({ ...previous, columns: { ...previous.columns, date: value } })), false)}
          {columnSelect("description", "Descrição", mapping.columns.description[0] ?? "", (value) => setDescription(0, value), false)}
          {mapping.columns.description[0] && columnSelect("description2" as keyof Problems, "Descrição, 2ª coluna", mapping.columns.description[1] ?? "", (value) => setDescription(1, value), true, "Junta com a primeira, separada por um espaço.")}
          {mapping.columns.description[1] && columnSelect("description3" as keyof Problems, "Descrição, 3ª coluna", mapping.columns.description[2] ?? "", (value) => setDescription(2, value), true)}
          <fieldset className="mapping__choice">
            <legend>{currency === "USD" ? "Valor lançado em USD" : "Valor"}</legend>
            <label className="money-check"><input type="radio" name={`${id}-value`} checked={!debitCredit} disabled={busy} onChange={() => setMapping((previous) => ({ ...previous, sign: "natural" }))} /><span>Uma coluna de valor</span></label>
            <label className="money-check"><input type="radio" name={`${id}-value`} checked={debitCredit} disabled={busy} onChange={() => setMapping((previous) => ({ ...previous, sign: "debit_credit" }))} /><span>Débito e crédito em colunas separadas</span></label>
          </fieldset>
          {!debitCredit && columnSelect("amount", "Coluna do valor", mapping.columns.amount, (value) => setColumn("amount", value), false)}
          {debitCredit && <>
            {columnSelect("debit", "Débito (saídas)", mapping.columns.debit, (value) => setColumn("debit", value), false)}
            {columnSelect("credit", "Crédito (entradas)", mapping.columns.credit, (value) => setColumn("credit", value), false)}
          </>}
          {columnSelect("installment", "Parcela", mapping.columns.installment, (value) => setColumn("installment", value), true, "Como 2/3 ou PARC 2/3.")}
          {columnSelect("category", "Categoria", mapping.columns.category, (value) => setColumn("category", value), true, "Da planilha antiga. Na prévia do histórico você diz a que categoria cada uma corresponde.")}
          {columnSelect("original_amount", "Valor original (outra moeda)", mapping.columns.original_amount, (value) => setColumn("original_amount", value), true)}
          {columnSelect("original_currency", "Moeda original", mapping.columns.original_currency, (value) => setColumn("original_currency", value), true, "Código de três letras, como USD.")}
        </fieldset>
        <fieldset className="mapping__group">
          <legend>Formato</legend>
          <div className="field">
            <label className="field__label" htmlFor={`${id}-date-format`}>Formato da data</label>
            <select id={`${id}-date-format`} className="field__control" value={mapping.date_format} disabled={busy} onChange={(event) => setMapping((previous) => ({ ...previous, date_format: event.target.value as Mapping["date_format"] }))}>
              {DATE_FORMATS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </div>
          <fieldset className="mapping__choice">
            <legend>Separador decimal</legend>
            <label className="money-check"><input type="radio" name={`${id}-decimal`} checked={mapping.decimal === ","} disabled={busy} onChange={() => setMapping((previous) => ({ ...previous, decimal: "," }))} /><span>Vírgula, como 1.600,00</span></label>
            <label className="money-check"><input type="radio" name={`${id}-decimal`} checked={mapping.decimal === "."} disabled={busy} onChange={() => setMapping((previous) => ({ ...previous, decimal: "." }))} /><span>Ponto, como 1,600.00</span></label>
          </fieldset>
          {!debitCredit && <fieldset className="mapping__choice" aria-describedby={`${id}-sign-example`}>
            <legend>Sinal do valor</legend>
            <label className="money-check"><input type="radio" name={`${id}-sign`} checked={mapping.sign === "natural"} disabled={busy} onChange={() => setMapping((previous) => ({ ...previous, sign: "natural" }))} /><span>Negativo é saída</span></label>
            <label className="money-check"><input type="radio" name={`${id}-sign`} checked={mapping.sign === "invertido"} disabled={busy} onChange={() => setMapping((previous) => ({ ...previous, sign: "invertido" }))} /><span>Positivo é saída, comum em fatura de cartão</span></label>
          </fieldset>}
          <p id={`${id}-sign-example`} className="mapping__example" aria-live="polite">{example ?? "Escolha as colunas para ver como uma linha entra."}</p>
          <div className="field">
            <label className="field__label" htmlFor={`${id}-ignore`}>Ignorar linhas com estes textos</label>
            <textarea id={`${id}-ignore`} className="field__control mapping__ignore" rows={3} value={ignore} disabled={busy} onChange={(event) => setIgnore(event.target.value)} {...describe("ignore", true)} />
            <p id={`${id}-ignore-hint`} className="field__hint">Um texto por linha, como SALDO DO DIA. Vale para a descrição.</p>
            <FieldError id={`${id}-ignore-error`} message={errors.ignore} />
          </div>
        </fieldset>
      </div>
      <aside className="mapping__result" aria-labelledby={`${id}-result`}>
        <h3 id={`${id}-result`}>Como as primeiras linhas vão entrar</h3>
        <p className="money-note">{hasIgnoreRules ? "A prévia valida as linhas que não foram ignoradas." : "A prévia valida o arquivo completo."}</p>
        {incompatibleCurrency ? <p role="status" className="notice notice--attention"><Icon name="i-atencao" />{hasIgnoreRules ? "A amostra indica outra moeda. Confira o resultado na prévia." : "Corrija as colunas de valor para ver a amostra."}</p>
          : converted.length === 0 ? <p className="money-note">Nenhuma linha da amostra para mostrar.</p> : <ul className="import-rows">
          {converted.map((row, index) => <li key={index} className={`import-row${row.ok ? "" : " import-row--check"}`}>
            {row.ok ? <>
              <span className="import-row__date">{fullDate(row.date)}</span>
              <span className="import-row__text">{row.description || "Sem descrição"}</span>
              <span className="import-row__amount tabular-nums">{signedMoney(row.cents, row.cents < 0 ? "despesa" : "receita", currency)}</span>
            </> : <>
              <span className="import-row__date"><Icon name="i-atencao" /></span>
              <span className="import-row__text">{row.description || "Sem descrição"}</span>
              <span className="import-row__state">{row.reason === "data" ? "Data não lida" : "Valor não lido"}</span>
            </>}
          </li>)}
        </ul>}
        {incompatibleCurrency && inspection.kind === "xlsx" && <p className="money-note">{XLSX_CURRENCY_HINT}</p>}
        {converted.some((row) => !row.ok) && <p className="notice notice--attention"><Icon name="i-atencao" />Confira o formato da data, o separador decimal e se os valores estão na moeda da conta.</p>}
      </aside>
      <div className="mapping__save">
        <div className="field">
          <label className="field__label" htmlFor={`${id}-name`}>Nome do perfil</label>
          <input id={`${id}-name`} className="field__control" maxLength={120} autoComplete="off" value={name} disabled={busy} onChange={(event) => setName(event.target.value)} {...describe("name", true)} />
          <p id={`${id}-name-hint`} className="field__hint">Da próxima vez, um arquivo com as mesmas colunas é reconhecido por este perfil.</p>
          <FieldError id={`${id}-name-error`} message={errors.name} />
        </div>
        {suggested && <div className="field">
          <label className="money-check"><input type="checkbox" checked={reviewed} disabled={busy} onChange={(event) => { setReviewed(event.target.checked); setErrors((previous) => ({ ...previous, reviewed: undefined })); }} {...describe("reviewed")} />
            <span>Conferi as colunas sugeridas pela IA</span></label>
          <FieldError id={`${id}-reviewed-error`} message={errors.reviewed} />
        </div>}
        {error && <p className="notice notice--attention" role="alert"><Icon name="i-atencao" />{error}</p>}
        <div className="review__actions">
          <Button type="submit" variant="primary" aria-disabled={busy || undefined}>{busy ? "Salvando…" : "Salvar perfil e ver a prévia"}</Button>
          <Button variant="ghost" aria-disabled={busy || undefined} onClick={() => { if (!busyRef.current) onCancel(); }}>Escolher outro arquivo</Button>
        </div>
      </div>
    </form>
  </div></section>;
}
