// Áreas da vida (WP G-1): criar, renomear, arquivar e reativar sobre /api/goals/areas.
// Arquivar não apaga: a área sai das escolhas (captura de tarefa, formulário de meta) e o que já
// usa a área continua com ela. O backend aceita nome repetido; a tela só avisa antes de salvar.
import { useRef, useState, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { ApiError, patchJson, postJson } from "../../../api/client";
import Button from "../../../components/Button";
import EmptyState from "../../../components/EmptyState";
import ErrorState from "../../../components/ErrorState";
import PageHeader from "../../../components/PageHeader";
import { goalKeys, useAreas, useGoals } from "../api";
import DocTitle from "../DocTitle";
import { GoalIcon, areaIcon } from "../icons";
import { areaSlug, type Area } from "../model";
import { goalCount, sameName } from "./model";
import "../Kit.css";
import "../Metas.css";
import "./Areas.css";

const MAX_NAME = 120;

function failure(error: unknown): string {
  if (error instanceof ApiError && error.status === 409) return "Esta área mudou em outra aba. A lista foi atualizada; confira e tente de novo.";
  return error instanceof Error ? error.message : "Não foi possível salvar a área.";
}

function DuplicateHint({ id, area }: { id: string; area: Area | undefined }) {
  if (!area) return null;
  return <p className="field__hint" id={id}>Já existe uma área ativa chamada “{area.name}”. Dá para salvar assim mesmo.</p>;
}

export default function Areas() {
  const client = useQueryClient();
  const areas = useAreas();
  const goals = useGoals();
  const [name, setName] = useState("");
  const [nameError, setNameError] = useState<string | null>(null);
  const [editing, setEditing] = useState<{ id: number; name: string } | null>(null);
  const [renameError, setRenameError] = useState<string | null>(null);
  const renameInput = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null);
  const messageRef = useRef<HTMLParagraphElement>(null);
  const createInput = useRef<HTMLInputElement>(null);
  const list = areas.data ?? [];
  const active = list.filter((area) => !area.archived);
  const archived = list.filter((area) => area.archived);

  const refresh = () => client.invalidateQueries({ queryKey: goalKeys.areas });
  const closeRename = (id: number) => {
    setEditing(null);
    setRenameError(null);
    requestAnimationFrame(() => document.getElementById(`area-${id}-rename`)?.focus());
  };
  const announce = (text: string, error = false) => {
    setMessage({ text, error });
    requestAnimationFrame(() => messageRef.current?.focus());
  };

  const create = useMutation({
    mutationFn: (value: string) => postJson<Area>("/api/goals/areas", { name: value, position: list.length }),
    onSuccess: (area) => { setName(""); setMessage({ text: `${area.name} entrou nas escolhas de área.`, error: false }); },
    onError: (error) => setNameError(failure(error)),
    onSettled: refresh,
  });

  const patch = useMutation({
    mutationFn: ({ area, changes }: { area: Area; changes: { name?: string; archived?: boolean } }) =>
      patchJson<Area>(`/api/goals/areas/${area.id}`, { expected_revision: area.revision, ...changes }),
    onSuccess: (saved, { area, changes }) => {
      if (changes.name !== undefined) {
        setEditing(null);
        announce(`${area.name} agora se chama ${saved.name}.`);
      } else announce(saved.archived
        ? `${saved.name} foi arquivada. Metas e tarefas continuam com ela.`
        : `${saved.name} voltou para as escolhas de área.`);
    },
    onError: (error) => announce(failure(error), true),
    onSettled: refresh,
  });

  function submitCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = name.trim();
    if (!value) {
      setNameError("Escreva o nome da área, como “Saúde”.");
      createInput.current?.focus();
      return;
    }
    setNameError(null);
    create.mutate(value);
  }

  function submitRename(event: FormEvent<HTMLFormElement>, area: Area) {
    event.preventDefault();
    const value = editing?.name.trim() ?? "";
    // Como no criar: o erro fica junto do campo e o foco não sai do formulário, para o Esc cancelar.
    if (!value) {
      setRenameError("Escreva o novo nome da área.");
      renameInput.current?.focus();
      return;
    }
    if (value === area.name) return closeRename(area.id);
    patch.mutate({ area, changes: { name: value } });
  }

  if (areas.isPending) {
    return <><DocTitle text="Áreas da vida" /><PageHeader kicker={<Link to="/metas">Metas</Link>} title="Áreas da vida" /><p className="muted" role="status">Carregando as áreas…</p></>;
  }
  if (areas.isError && !areas.data) {
    return (
      <>
        <DocTitle text="Áreas da vida" />
        <PageHeader kicker={<Link to="/metas">Metas</Link>} title="Áreas da vida" />
        <ErrorState title="Não foi possível carregar as áreas" onRetry={() => void areas.refetch()}>
          Nada foi perdido. Tente de novo em alguns segundos.
        </ErrorState>
      </>
    );
  }

  const createDuplicate = sameName(list, name);
  const busy = create.isPending || patch.isPending;

  return (
    <>
      <DocTitle text="Áreas da vida" />
      <PageHeader kicker={<Link to="/metas">Metas</Link>} title="Áreas da vida" />
      {areas.isError && <p className="notice" role="status">Não foi possível atualizar. Mostrando a última leitura.</p>}

      <form className="areas-new" noValidate onSubmit={submitCreate} aria-labelledby="areas-new-t">
        <h2 id="areas-new-t" className="visually-hidden">Nova área</h2>
        <div className="field">
          <label className="field__label" htmlFor="areas-new-name">Nome da nova área</label>
          <input
            id="areas-new-name" ref={createInput} className="field__control" value={name} maxLength={MAX_NAME} autoComplete="off"
            aria-invalid={nameError ? true : undefined}
            aria-describedby={[nameError && "areas-new-error", createDuplicate && "areas-new-dup"].filter(Boolean).join(" ") || undefined}
            onChange={(event) => { setName(event.target.value); setNameError(null); }}
          />
          <DuplicateHint id="areas-new-dup" area={createDuplicate} />
          {nameError && <p className="field__error" id="areas-new-error" role="alert"><GoalIcon name="atencao" />{nameError}</p>}
        </div>
        <Button type="submit" variant="primary" disabled={create.isPending}><GoalIcon name="mais" />Criar área</Button>
      </form>

      <p className={message?.error ? "notice notice--attention areas-message" : "areas-message muted"} ref={messageRef} tabIndex={message ? -1 : undefined} role="status">
        {message?.error && <GoalIcon name="atencao" />}{message?.text}
      </p>

      {!active.length && !archived.length ? (
        <EmptyState art="03-metas-sem-meta" title="Nenhuma área da vida ainda">
          Uma área agrupa metas e tarefas, como Saúde ou Estudo. Crie a primeira acima.
        </EmptyState>
      ) : (
        <section aria-labelledby="areas-ativas-t">
          <h2 id="areas-ativas-t" className="areas-admin__title">Em uso</h2>
          {active.length ? (
            <ul className="areas-admin">
              {active.map((area) => {
                const slug = areaSlug(area.name);
                const renaming = editing?.id === area.id;
                const renameDuplicate = renaming ? sameName(list, editing.name, area.id) : undefined;
                return (
                  <li key={area.id} className="areas-admin__row" data-cat={slug ?? undefined}>
                    <GoalIcon name={areaIcon(slug)} />
                    {renaming ? (
                      <form className="areas-admin__rename" noValidate onSubmit={(event) => submitRename(event, area)}
                        onKeyDown={(event) => { if (event.key === "Escape") closeRename(area.id); }}>
                        <div className="field">
                          <label className="field__label" htmlFor={`area-${area.id}-name`}>Novo nome de {area.name}</label>
                          <input
                            id={`area-${area.id}-name`} ref={renameInput} className="field__control" value={editing.name} maxLength={MAX_NAME} autoComplete="off" autoFocus
                            aria-invalid={renameError ? true : undefined}
                            aria-describedby={[renameError && `area-${area.id}-error`, renameDuplicate && `area-${area.id}-dup`].filter(Boolean).join(" ") || undefined}
                            onChange={(event) => { setEditing({ id: area.id, name: event.target.value }); setRenameError(null); }}
                          />
                          <DuplicateHint id={`area-${area.id}-dup`} area={renameDuplicate} />
                          {renameError && <p className="field__error" id={`area-${area.id}-error`} role="alert"><GoalIcon name="atencao" />{renameError}</p>}
                        </div>
                        <div className="areas-admin__actions">
                          <Button type="submit" variant="primary" disabled={busy}>Salvar o nome</Button>
                          <Button variant="ghost" onClick={() => closeRename(area.id)}>Cancelar</Button>
                        </div>
                      </form>
                    ) : (
                      <>
                        <div className="areas-admin__name">
                          <h3>{area.name}</h3>
                          {goals.data && <span className="area__count">{goalCount(goals.data, area.id)}</span>}
                        </div>
                        <div className="areas-admin__actions">
                          <Button id={`area-${area.id}-rename`} variant="ghost" aria-label={`Renomear ${area.name}`} disabled={busy}
                            onClick={() => { setEditing({ id: area.id, name: area.name }); setRenameError(null); }}>Renomear</Button>
                          <Button variant="ghost" aria-label={`Arquivar ${area.name}`} aria-describedby="areas-arquivar" disabled={busy}
                            onClick={() => patch.mutate({ area, changes: { archived: true } })}>Arquivar</Button>
                        </div>
                      </>
                    )}
                  </li>
                );
              })}
            </ul>
          ) : <p className="muted">Nenhuma área em uso. Crie uma nova ou reative uma arquivada.</p>}
          <p className="footnote" id="areas-arquivar">Arquivar não apaga nada. A área some das escolhas de área; metas e tarefas continuam com ela.</p>
        </section>
      )}

      {archived.length > 0 && (
        <details className="done-list areas-archived">
          <summary>Arquivadas ({archived.length})</summary>
          <ul>
            {archived.map((area) => (
              <li key={area.id}>
                <span>{area.name}{goals.data && <span className="area__count"> · {goalCount(goals.data, area.id)}</span>}</span>
                <Button variant="ghost" aria-label={`Reativar ${area.name}`} disabled={busy}
                  onClick={() => patch.mutate({ area, changes: { archived: false } })}>Reativar</Button>
              </li>
            ))}
          </ul>
        </details>
      )}
    </>
  );
}
