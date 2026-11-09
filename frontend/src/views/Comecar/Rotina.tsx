// Começar › Rotina (R-2 item 2): modelo, prévia por aba, carga só sem erro, resultado e a lista de
// cargas com desfazer. Rotas da R-1 (/api/routine-import); a prévia não grava nada.
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ApiError, del, download, postFile } from "../../api/client";
import { Icon } from "../../app/Icons";
import ActionLink from "../../components/ActionLink";
import Button, { ButtonLink } from "../../components/Button";
import PageHeader from "../../components/PageHeader";
import { plural } from "../Dinheiro/model";
import { FieldError, LoadState } from "../Dinheiro/shared";
import { useRoutineBatches } from "./api";
import {
  ROW_STATUS, SHEETS, batchLine, canLoad, loadedHeadline, loadedParts, previewHeadline, rowError, sheetSummary, undoConflict,
  type PreviewRow, type RoutineBatch, type RoutinePreview, type RoutineResult, type SheetPreview,
} from "./model";
import "../Metas/Kit.css";
import "../Dinheiro/Dinheiro.css";
import "./Comecar.css";

const fileName = (file: File) => file.name.replace(/[\\/:*?"<>|]/g, "_").slice(0, 120) || "rotina.xlsx";
const when = (value: string) => {
  const parts = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })
    .formatToParts(new Date(value));
  const part = (type: string) => parts.find((item) => item.type === type)?.value ?? "";
  return { day: `${part("day")}/${part("month")}`, time: `${part("hour")}:${part("minute")}` };
};

function Row({ row }: { row: PreviewRow }) {
  return (
    <li className={row.status === "erro" ? "routine-row routine-row--error" : "routine-row"}>
      <span className="routine-row__line">Linha {row.line}</span>
      <span className="routine-row__title">{row.title || "Sem título"}</span>
      <span className={`status-pill status-pill--${row.status === "erro" ? "attention" : row.status === "ok" ? "done" : "neutral"}`}>
        <Icon name={row.status === "erro" ? "i-erro" : row.status === "ok" ? "i-concluido" : "i-circulo"} />{ROW_STATUS[row.status]}
      </span>
      {row.status === "erro" && <p className="routine-row__error">{rowError(row)}</p>}
    </li>
  );
}

function Sheet({ id, label, sheet }: { id: string; label: string; sheet: SheetPreview }) {
  const errors = sheet.rows.filter((row) => row.status === "erro");
  const others = sheet.rows.filter((row) => row.status !== "erro");
  return (
    <section className="routine-sheet" aria-labelledby={`aba-${id}`}>
      <h2 id={`aba-${id}`} className="routine-sheet__title">{label}</h2>
      <p className="routine-sheet__counts">{sheetSummary(sheet)}</p>
      {errors.length > 0 && <ul className="routine-rows">{errors.map((row) => <Row key={row.line} row={row} />)}</ul>}
      {others.length > 0 && <details className="table-view routine-sheet__more">
        <summary>{`Ver ${plural(others.length, "linha sem erro", "linhas sem erro")}`}</summary>
        <ul className="routine-rows">{others.map((row) => <Row key={row.line} row={row} />)}</ul>
      </details>}
    </section>
  );
}

function Batch({ batch, busy, onUndo }: { batch: RoutineBatch; busy: boolean; onUndo: () => void }) {
  const created = when(batch.created_at);
  return (
    <li className="routine-batch" id={`carga-${batch.id}`} tabIndex={-1}>
      <div className="routine-batch__body">
        <p className="routine-batch__when">Carga de {created.day} às {created.time}</p>
        <p className="routine-batch__counts">{batchLine(batch) || "Nenhum item novo"}</p>
      </div>
      {batch.undone_at
        ? <span className="status-pill status-pill--neutral"><Icon name="i-circulo" />Desfeita em {when(batch.undone_at).day}</span>
        : <Button aria-disabled={busy || undefined} onClick={() => { if (!busy) onUndo(); }}>Desfazer carga</Button>}
    </li>
  );
}

export default function Rotina() {
  const client = useQueryClient();
  const batches = useRoutineBatches();
  const [file, setFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<RoutinePreview | null>(null);
  const [result, setResult] = useState<RoutineResult | null>(null);
  const [notice, setNotice] = useState("");
  const [undoError, setUndoError] = useState<{ text: string; changed: boolean } | null>(null);
  const busyRef = useRef(false);
  const focusHeading = useRef(false);
  const input = useRef<HTMLInputElement>(null);

  const title = result ? loadedHeadline(result) : preview ? previewHeadline(preview) : "Tarefas, hábitos e metas entram por planilha.";
  useEffect(() => {
    if (!focusHeading.current) return;
    // O título muda com a etapa (arquivo, prévia, resultado); o foco acompanha para não cair no body.
    focusHeading.current = false;
    const h1 = document.querySelector<HTMLHeadingElement>("h1.headline__title");
    if (h1) { h1.tabIndex = -1; h1.focus(); }
  }, [title]);
  useEffect(() => { document.title = `${title} · TomorrowPath`; }, [title]);

  async function run(action: () => Promise<void>, fallback: string) {
    if (busyRef.current) return;
    busyRef.current = true; setBusy(true); setError("");
    try { await action(); }
    catch (failure) { setError(failure instanceof ApiError ? failure.message : fallback); }
    finally { busyRef.current = false; setBusy(false); }
  }

  const template = () => run(async () => {
    const blob = await download("/api/routine-import/template.xlsx");
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url; link.download = "modelo-rotina.xlsx";
    document.body.append(link); link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, "Não foi possível baixar o modelo. Tente de novo.");

  function askPreview(event: FormEvent) {
    event.preventDefault();
    if (!file) { setFileError("Escolha o arquivo da planilha, em XLSX ou CSV."); input.current?.focus(); return; }
    setFileError("");
    void run(async () => {
      const data = await postFile<RoutinePreview>(`/api/routine-import/preview?${new URLSearchParams({ filename: fileName(file) })}`, file);
      focusHeading.current = true;
      setPreview(data);
    }, "Não foi possível ler a planilha. Nada foi gravado.");
  }

  const commit = () => run(async () => {
    const params = new URLSearchParams({ filename: fileName(file!), preview_sha256: preview!.preview_sha256 });
    const data = await postFile<RoutineResult>(`/api/routine-import/commit?${params}`, file!);
    focusHeading.current = true;
    setResult(data); setPreview(null); setFile(null); setNotice(""); setUndoError(null);
    await client.invalidateQueries();
  }, "Não foi possível carregar a planilha. Nada foi gravado.");

  function reset() { focusHeading.current = true; setResult(null); setPreview(null); setFile(null); setError(""); setFileError(""); }

  const undo = useMutation({
    mutationFn: (batch: RoutineBatch) => del<unknown>(`/api/routine-import/batches/${batch.id}`),
    onMutate: () => { setNotice(""); setUndoError(null); },
    onSuccess: (_, batch) => {
      // O "Desfazer carga" vira a pílula "Desfeita em…"; o foco fica na própria carga, não cai no body.
      document.getElementById(`carga-${batch.id}`)?.focus();
      setNotice("Carga desfeita."); void client.invalidateQueries();
    },
    onError: (failure) => {
      if (failure instanceof ApiError && failure.code === "lote_alterado") setUndoError({ text: undoConflict(failure.message), changed: true });
      else setUndoError({ text: failure instanceof ApiError ? failure.message : "Não foi possível desfazer a carga. Tente de novo.", changed: false });
      void batches.refetch();
    },
  });

  const sheets = preview ? SHEETS.filter(([key]) => preview[key].rows.length > 0) : [];
  return <>
    <PageHeader kicker="Começar" title={title} long />
    <div className="money start routine">
      {result && <section className="next-step" aria-labelledby="routine-done">
        <div className="next-step__body">
          <h2 id="routine-done" className="next-step__title">Ver o que entrou</h2>
          <p className="next-step__meta">{loadedParts(result)}</p>
        </div>
        <div className="next-step__actions">
          <ButtonLink variant="primary" to="/tempo/tarefas">Ver as tarefas</ButtonLink>
          <ButtonLink to="/tempo/habitos">Ver os hábitos</ButtonLink>
          <ButtonLink to="/metas">Ver as metas</ButtonLink>
          <Button onClick={reset}>Carregar outra planilha</Button>
        </div>
      </section>}

      {!result && !preview && <section className="stage" aria-label="Planilha"><div className="stage__frame routine-file">
        <div className="routine-file__template">
          <h2>Modelo da planilha</h2>
          <p>Abas Tarefas, Hábitos e Metas, com uma linha de exemplo em cada. Campos com * são obrigatórios.</p>
          <Button aria-disabled={busy || undefined} onClick={() => void template()}>Baixar o modelo</Button>
        </div>
        <form className="import-form" onSubmit={askPreview} noValidate aria-busy={busy}>
          <h2>Enviar a planilha</h2>
          <div className="field"><label className="field__label" htmlFor="routine-file">Arquivo da planilha</label>
            <input id="routine-file" ref={input} disabled={busy} name="file" className="field__control" type="file" accept=".xlsx,.csv"
              aria-invalid={Boolean(fileError) || undefined} aria-describedby={fileError ? "routine-file-error" : "routine-file-hint"}
              onChange={(event) => setFile(event.target.files?.[0] ?? null)} />
            <p id="routine-file-hint" className="field__hint">O modelo preenchido, em XLSX, ou uma aba salva como CSV.</p>
            <FieldError id="routine-file-error" message={fileError} /></div>
          <p className="money-note">Nada é gravado antes de você conferir a prévia.</p>
          <div className="review__actions"><Button type="submit" variant="primary" aria-disabled={busy || undefined}>{busy ? "Lendo a planilha…" : "Ver a prévia"}</Button></div>
        </form>
      </div></section>}

      {preview && <section className="stage" aria-label="Prévia da planilha"><div className="stage__frame routine-preview">
        {preview.areas_novas.length > 0 && <p className="routine-preview__areas">
          {preview.areas_novas.length === 1 ? "Área da vida nova, criada na carga: " : "Áreas da vida novas, criadas na carga: "}{preview.areas_novas.join(", ")}.
        </p>}
        {sheets.map(([key, label]) => <Sheet key={key} id={key} label={label} sheet={preview[key]} />)}
        {preview.erros > 0 && <p className="notice notice--attention"><Icon name="i-atencao" />Corrija as linhas com erro na planilha e envie de novo. Nada foi gravado.</p>}
        <div className="review__actions">
          {canLoad(preview) && <Button variant="primary" aria-disabled={busy || undefined} onClick={() => void commit()}>{busy ? "Carregando…" : "Carregar a planilha"}</Button>}
          <Button aria-disabled={busy || undefined} onClick={() => { if (!busy) reset(); }}>Escolher outro arquivo</Button>
        </div>
      </div></section>}

      {error && <p className="notice notice--attention" role="alert"><Icon name="i-atencao" />{error}</p>}

      <section className="routine-batches" aria-labelledby="routine-batches">
        <h2 id="routine-batches">Cargas feitas</h2>
        <LoadState queries={[batches]} what="as cargas" staleTitle="As cargas podem estar desatualizadas" />
        <p role="status" className="routine-batches__notice">{notice}</p>
        {undoError && <div className="notice notice--attention" role="alert"><Icon name="i-atencao" /><div>
          <p>{undoError.text}</p>
          {undoError.changed && <p>Editar, concluir ou marcar um item conta como mudança. A carga fica como está; tire o que quiser em Tarefas, Hábitos e Metas.</p>}
        </div></div>}
        {batches.data && !batches.data.length && <p className="money-note">Nenhuma carga ainda.</p>}
        {batches.data && batches.data.length > 0 && <ul className="routine-batch-list">
          {batches.data.map((batch) => <Batch key={batch.id} batch={batch} busy={undo.isPending} onUndo={() => undo.mutate(batch)} />)}
        </ul>}
      </section>
      <ActionLink icon="i-caminho" to="/comecar">Voltar aos passos</ActionLink>
    </div>
  </>;
}
