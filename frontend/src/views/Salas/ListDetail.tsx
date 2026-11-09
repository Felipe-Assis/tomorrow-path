// Lista finita (F-33): itens com estado, percentual e o aviso de que tirar um item muda o
// denominador (03 §4.3). Apoio sem primário; a folha confirma a remoção.
import { useId, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";
import { ApiError, del, patchJson, postFile, postJson, request } from "../../api/client";
import type { components } from "../../api/types";
import { Icon } from "../../app/Icons";
import Button from "../../components/Button";
import EmptyState from "../../components/EmptyState";
import ErrorState from "../../components/ErrorState";
import PageHeader from "../../components/PageHeader";
import DocTitle from "../Metas/DocTitle";
import { GoalIcon } from "../Metas/icons";
import { plural } from "../Dinheiro/model";
import { listCount } from "../Metas/model";
import Sheet, { closeSheet } from "../Metas/Sheet";
import { BADGE, DOMAINS, STATES, itemState, listKeys, type ListDetail as Detail, type FiniteList, type ListItem } from "./Lists";
import { doneText, importErrorText, previewText } from "./importText";
import "../Metas/Kit.css";
import "./Salas.css";

type ImportResult = components["schemas"]["ListImportResult"];
type ImportPreview = components["schemas"]["ListImportPreview"];
const VERB = { filme: "viu", serie: "viu", curso: "concluiu" } as const;

export default function ListDetail() {
  const id = Number(useParams().id);
  const valid = Number.isSafeInteger(id) && id > 0;
  const client = useQueryClient();
  // A existência vem do índice: lista inexistente vira estado vazio, sem um 404 no console.
  const lists = useQuery({ queryKey: listKeys.all, queryFn: () => request<FiniteList[]>("/api/lists") });
  const exists = valid && !!lists.data?.some((item) => item.id === id);
  const list = useQuery({ queryKey: listKeys.detail(id), queryFn: () => request<Detail>(`/api/lists/${id}`), enabled: exists, retry: false });
  const [title, setTitle] = useState("");
  const [invalid, setInvalid] = useState(false);
  const [removing, setRemoving] = useState<ListItem | null>(null);
  const field = useId();
  const rows = useRef<HTMLUListElement>(null);
  const removedAt = useRef(0);
  // Cada fechamento da folha de remover encerra a sessão: a resposta atrasada não fecha a próxima.
  const session = useRef(0);
  const refresh = () => client.invalidateQueries({ queryKey: listKeys.all });
  const add = useMutation({
    mutationFn: () => postJson<ListItem>(`/api/lists/${id}/items`, { title: title.trim(), position: list.data?.items.length ?? 0 }),
    onSuccess: () => setTitle(""),
    onSettled: () => refresh(),
  });
  const change = useMutation({
    mutationFn: ({ item, state }: { item: ListItem; state: ListItem["state"] }) =>
      patchJson<ListItem>(`/api/lists/${id}/items/${item.id}`, { expected_revision: item.revision, state }),
    onSettled: () => refresh(),
  });
  const [fileState, setFileState] = useState<ListItem["state"]>("quero");
  const [file, setFile] = useState<File | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  // Escolher o arquivo só lê e mostra a prévia; gravar é o botão "Importar". Desfazer apaga o lote.
  const inspect = useMutation({
    mutationFn: (chosen: File) => postFile<ImportPreview>(`/api/lists/${id}/import/preview`, chosen),
  });
  // Sem resposta, a importação (atômica) pode ter entrado ou não: a lista é relida para mostrar o que ficou.
  const upload = useMutation({
    mutationFn: (chosen: File) => postFile<ImportResult>(`/api/lists/${id}/import?state=${fileState}`, chosen),
    onSuccess: () => setFile(null),
    onSettled: () => refresh(),
  });
  const undo = useMutation({
    mutationFn: (batch: string) => del(`/api/lists/${id}/import/${batch}`),
    onSettled: () => refresh(),
  });
  const resetImport = () => { inspect.reset(); upload.reset(); undo.reset(); };
  const leaveImport = () => { setFile(null); if (fileInput.current) fileInput.current.value = ""; requestAnimationFrame(() => fileInput.current?.focus()); };
  const failed = ([["preview", inspect], ["import", upload], ["undo", undo]] as const).find(([, action]) => action.isError);
  const importError = failed?.[1].error;
  const importStep = failed?.[0];
  const remove = useMutation({
    mutationFn: (item: ListItem) => del(`/api/lists/${id}/items/${item.id}?confirm_scope_change=true`),
    // Espera a lista nova antes de fechar a folha: o foco só sai quando o item já sumiu.
    onSuccess: () => refresh(),
  });

  if (!valid || (lists.data && !exists) || (list.isError && list.error instanceof ApiError && list.error.status === 404)) {
    return (
      <>
        <DocTitle text="Esta lista não existe." />
        <PageHeader kicker={<Link to="/salas">Salas</Link>} title="Esta lista não existe." />
        <EmptyState art="03-metas-sem-meta" title="Nenhuma lista neste endereço" action={{ label: "Ver as listas", to: "/salas" }}>Ela pode ter sido apagada, ou o endereço está incompleto.</EmptyState>
      </>
    );
  }
  if (lists.isError) {
    return (
      <>
        <DocTitle text="Lista" />
        <PageHeader kicker={<Link to="/salas">Salas</Link>} title="Lista" />
        <ErrorState title="Não foi possível carregar a lista" onRetry={() => void lists.refetch()}>Nada foi perdido. Tente de novo em alguns segundos.</ErrorState>
      </>
    );
  }
  if (lists.isPending || list.isPending) return <><DocTitle text="Lista" /><PageHeader kicker={<Link to="/salas">Salas</Link>} title="Lista" /><p className="muted" role="status">Carregando a lista…</p></>;
  if (list.isError || !list.data) {
    return (
      <>
        <DocTitle text="Lista" />
        <PageHeader kicker={<Link to="/salas">Salas</Link>} title="Lista" />
        <ErrorState title="Não foi possível carregar a lista" onRetry={() => void list.refetch()}>Nada foi perdido. Tente de novo em alguns segundos.</ErrorState>
      </>
    );
  }
  const data = list.data;
  const domain = DOMAINS[data.domain];
  const { completed, total } = data.progress;
  const headline = total ? `Você ${VERB[data.domain]} ${completed} de ${total} ${domain.plural}.` : "A lista ainda está vazia.";
  // Depois de tirar um item, o foco vai para o próximo da lista, ou para o anterior quando era o
  // último (MASTER invariante 17); sem itens, para o campo de acrescentar.
  const nextFocus = () => {
    const selects = rows.current?.querySelectorAll<HTMLElement>("select");
    return selects?.length ? selects[Math.min(removedAt.current, selects.length - 1)] : document.getElementById(`${field}-novo`);
  };
  return (
    <>
      <DocTitle text={headline} />
      <PageHeader long kicker={<span><Link to="/salas">Salas</Link> · {domain.label}</span>} title={headline}
        sub={<><span>{data.title}</span> · <span className="nowrap tabular-nums">{listCount(data.progress, data.domain)}</span></>} />
      {data.description && <p className="muted">{data.description}</p>}
      <section className="list-page" aria-labelledby={`${field}-itens`}>
        <h2 id={`${field}-itens`} className="visually-hidden">Itens da lista</h2>
        {data.items.length === 0
          ? <EmptyState art="03-metas-sem-meta" title={domain.none}>{data.domain === "curso" ? "Acrescente o primeiro abaixo." : "Acrescente o primeiro abaixo ou importe o CSV do Letterboxd, do IMDb ou do Trakt."} O percentual aparece com o primeiro item.</EmptyState>
          : (
            <ul className="list-items" ref={rows}>
              {data.items.map((item) => (
                <li key={item.id} className="list-item">
                  <span className={`mini-cover mini-cover--${item.state}`} aria-hidden="true">
                    <GoalIcon name={domain.icon} />
                    <span className="mini-cover__badge"><GoalIcon name={BADGE[item.state]} /></span>
                  </span>
                  <div className="list-item__text"><b>{item.title}</b><span className="muted">{itemState(item, data.domain)}</span></div>
                  <label className="visually-hidden" htmlFor={`${field}-estado-${item.id}`}>{`Estado de ${item.title}`}</label>
                  <select id={`${field}-estado-${item.id}`} className="field__control list-item__state" value={item.state}
                    disabled={change.isPending} onChange={(event) => change.mutate({ item, state: event.target.value as ListItem["state"] })}>
                    {(Object.keys(STATES[data.domain]) as ListItem["state"][]).map((state) => <option key={state} value={state}>{STATES[data.domain][state]}</option>)}
                  </select>
                  <Button variant="ghost" onClick={() => setRemoving(item)}>Tirar<span className="visually-hidden">{` ${item.title}`}</span> da lista</Button>
                </li>
              ))}
            </ul>
          )}
        {change.isError && <p className="notice notice--attention" role="alert">Não foi possível mudar o item. Ele pode ter mudado em outra aba; recarregue e tente de novo.</p>}
        <form className="list-add" noValidate onSubmit={(event) => { event.preventDefault(); if (!title.trim()) { setInvalid(true); return; } add.mutate(); }}>
          <div className="field">
            <label className="field__label" htmlFor={`${field}-novo`}>{`Acrescentar à lista`}</label>
            <input id={`${field}-novo`} className="field__control" value={title} maxLength={500} autoComplete="off"
              aria-invalid={invalid || undefined} aria-describedby={invalid ? `${field}-novo-erro` : undefined}
              onChange={(event) => { setTitle(event.target.value); setInvalid(false); }} />
            {invalid && <p className="field__error" id={`${field}-novo-erro`}><Icon name="i-erro" />Escreva o nome, como “Rashomon”.</p>}
          </div>
          <Button type="submit" disabled={add.isPending}>Acrescentar</Button>
          {add.isError && <p className="notice notice--attention" role="alert">Não foi possível acrescentar. Tente de novo.</p>}
        </form>
        {data.domain !== "curso" && (
          <section className="list-import" aria-labelledby={`${field}-import`} aria-busy={inspect.isPending || upload.isPending || undo.isPending}>
            <h2 id={`${field}-import`} className="list-import__title">Importar de um arquivo</h2>
            <p className="muted">CSV exportado do Letterboxd, do IMDb ou do Trakt. O que já veio do mesmo site não entra de novo.</p>
            <div className="field">
              <label className="field__label" htmlFor={`${field}-import-estado`}>{`${domain.label} sem data de visto entram como`}</label>
              <select id={`${field}-import-estado`} className="field__control" value={fileState} aria-describedby={`${field}-import-dica`} onChange={(event) => setFileState(event.target.value as ListItem["state"])}>
                <option value="quero">{STATES[data.domain].quero}</option>
                <option value="concluido">{STATES[data.domain].concluido}</option>
              </select>
              <p id={`${field}-import-dica`} className="field__hint">{`O que tem data ou nota no arquivo entra como ${STATES[data.domain].concluido.toLowerCase()}.`}</p>
            </div>
            <div className="field">
              <label className="field__label" htmlFor={`${field}-import-arquivo`}>Arquivo CSV</label>
              <input ref={fileInput} id={`${field}-import-arquivo`} className="field__control" type="file" accept=".csv,text/csv" disabled={inspect.isPending || upload.isPending}
                onChange={(event) => {
                  const chosen = event.target.files?.[0] ?? null;
                  resetImport();
                  setFile(chosen);
                  if (chosen) inspect.mutate(chosen);
                }} />
            </div>
            <div role="status">
              {inspect.isPending && <p className="muted">Lendo o arquivo…</p>}
              {file && inspect.data && !upload.isPending && <p>{`${file.name} · ${previewText(data.domain as "filme" | "serie", inspect.data)}`}</p>}
              {upload.isPending && <p className="muted">Importando…</p>}
              {upload.data && <p>{doneText(data.domain as "filme" | "serie", upload.data)}</p>}
              {undo.isSuccess && <p>Importação desfeita.</p>}
            </div>
            {file && inspect.data && !upload.isPending && (
              <div className="list-import__actions">
                {inspect.data.new > 0 && <Button variant="primary" onClick={() => upload.mutate(file, { onSuccess: leaveImport })}>Importar</Button>}
                <Button variant="ghost" onClick={() => { resetImport(); leaveImport(); }}>Cancelar</Button>
              </div>
            )}
            {upload.data?.batch && !undo.isSuccess && (
              <div className="list-import__actions">
                <Button disabled={undo.isPending} onClick={() => undo.mutate(upload.data!.batch!, { onSuccess: leaveImport })}>Desfazer importação</Button>
              </div>
            )}
            {importError && (
              <p className="notice notice--attention" role="alert">
                <Icon name="i-atencao" />{importError instanceof ApiError ? importErrorText(importError.code, importStep, importError.status) : importErrorText(undefined, importStep)}
              </p>
            )}
          </section>
        )}
      </section>
      <Sheet open={removing !== null} title={removing ? `Tirar ${removing.title} da lista?` : "Tirar da lista?"}
        onClose={() => { session.current += 1; setRemoving(null); if (!remove.isPending) remove.reset(); }} busy={remove.isPending}
        fallbackFocus={nextFocus}
        onSubmit={() => {
          if (!removing) return;
          removedAt.current = data.items.findIndex((item) => item.id === removing.id);
          const started = session.current;
          remove.mutate(removing, { onSuccess: () => { if (started === session.current) document.getElementById(`${field}-remover`)?.closest("dialog")?.close(); } });
        }}>
        <p>{`A lista passa de ${total} para ${plural(Math.max(0, total - 1), "item", "itens")}, e o percentual muda junto.`}</p>
        {remove.isError && <p className="notice notice--attention" role="alert">{remove.error instanceof ApiError ? remove.error.message : "Não foi possível tirar o item."}</p>}
        <div className="sheet__actions" id={`${field}-remover`}>
          <Button type="submit" aria-disabled={remove.isPending || undefined}>Tirar da lista</Button>
          <Button variant="ghost" aria-disabled={remove.isPending || undefined} onClick={closeSheet}>Cancelar</Button>
        </div>
      </Sheet>
    </>
  );
}
