// Listas finitas em Salas (draft salas.html, F-33): filmes, séries e cursos como fileiras de capas,
// com a contagem e o percentual. "Nova lista" é botão fantasma: Salas não tem primário (decisão 19).
import { useId, useRef, useState } from "react";
import { useMutation, useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { ApiError, postJson, request } from "../../api/client";
import type { components } from "../../api/types";
import { Icon } from "../../app/Icons";
import Button from "../../components/Button";
import { GoalIcon, type GoalIconName } from "../Metas/icons";
import { listCount } from "../Metas/model";
import Sheet, { closeSheet } from "../Metas/Sheet";

export type FiniteList = components["schemas"]["FiniteList"];
export type ListDetail = components["schemas"]["ListDetail"];
export type ListItem = components["schemas"]["ListItem"];
export type Domain = FiniteList["domain"];

export const DOMAINS: Record<Domain, { label: string; icon: GoalIconName; plural: string; none: string }> = {
  filme: { label: "Filmes", icon: "filme", plural: "filmes", none: "Nenhum filme ainda" },
  serie: { label: "Séries", icon: "serie", plural: "séries", none: "Nenhuma série ainda" },
  curso: { label: "Cursos", icon: "curso", plural: "cursos", none: "Nenhum curso ainda" },
};

/** O estado do item no nome de cada lista: "Visto", "Vendo", "Encerrada", "Quero ver". */
export const STATES: Record<Domain, Record<ListItem["state"], string>> = {
  filme: { quero: "Quero ver", em_andamento: "Vendo", concluido: "Visto", desisti: "Deixado de lado" },
  serie: { quero: "Quero ver", em_andamento: "Vendo", concluido: "Vista", desisti: "Encerrada" },
  curso: { quero: "Quero fazer", em_andamento: "Fazendo", concluido: "Concluído", desisti: "Encerrado" },
};

export const BADGE: Record<ListItem["state"], GoalIconName> = {
  quero: "circulo", em_andamento: "andamento", concluido: "concluido", desisti: "encerrado",
};

export const listKeys = {
  all: ["lists"] as const,
  detail: (id: number) => ["lists", id] as const,
};

export default function Lists() {
  const lists = useQuery({ queryKey: listKeys.all, queryFn: () => request<FiniteList[]>("/api/lists") });
  const visible = (lists.data ?? []).filter((list) => !list.archived);
  const details = useQueries({ queries: visible.map((list) => ({ queryKey: listKeys.detail(list.id), queryFn: () => request<ListDetail>(`/api/lists/${list.id}`) })) });
  const [creating, setCreating] = useState(false);
  const opener = useRef<HTMLButtonElement>(null);
  return (
    <section className="lists-area" aria-labelledby="listas">
      <div className="section-head lists-head">
        <h2 id="listas">Listas</h2>
        <Button ref={opener} variant="ghost" onClick={() => setCreating(true)}><GoalIcon name="mais" />Nova lista</Button>
      </div>
      {lists.isPending ? <p className="muted" role="status">Carregando as listas…</p>
        : lists.isError ? <p role="alert">Não foi possível carregar as listas. <Button variant="ghost" onClick={() => void lists.refetch()}>Tentar de novo</Button></p>
          : !visible.length ? <p className="muted">Nenhuma lista ainda. Filmes, séries e cursos com começo e fim entram aqui, com o percentual de cada lista.</p>
            : (
              <div className="lists">
                {visible.map((list, index) => {
                  const query = details[index];
                  const detail = query?.data;
                  const domain = DOMAINS[list.domain];
                  return (
                    <article key={list.id} className="list" aria-labelledby={`lista-${list.id}`}>
                      <span className="list__kind"><GoalIcon name={domain.icon} />{domain.label}</span>
                      <h3 className="list__title" id={`lista-${list.id}`}><Link to={`/listas/${list.id}`}>{list.title}</Link></h3>
                      <p className="list__count tabular-nums">{detail ? listCount(detail.progress, list.domain) : query?.isPending ? "Carregando o progresso…" : "Progresso indisponível"}</p>
                      {query?.isError && <p role="alert">{detail ? "Não foi possível atualizar. Mostrando a última leitura." : "Não foi possível carregar o progresso."} <Button variant="ghost" disabled={query.isFetching} onClick={() => void query.refetch()}>Tentar de novo</Button></p>}
                      {detail && detail.items.length > 0 && (
                        <ul className="row" aria-label={`Itens da lista ${list.title}`}>
                          {detail.items.slice(0, 5).map((item) => (
                            <li key={item.id}>
                              <span className={`mini-cover mini-cover--${item.state}`} aria-hidden="true">
                                <GoalIcon name={domain.icon} />
                                <span className="mini-cover__badge"><GoalIcon name={BADGE[item.state]} /></span>
                              </span>
                              <span className="row__state"><b>{item.title}</b><br />{itemState(item, list.domain)}</span>
                            </li>
                          ))}
                        </ul>
                      )}
                      {detail && detail.items.length > 0 && (
                        <Link className="list__more" to={`/listas/${list.id}`}>
                          {detail.items.length > 5 ? `Ver os ${detail.items.length} ${domain.plural}` : "Abrir a lista"}<GoalIcon name="seta" />
                        </Link>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
      <NewList open={creating} onClose={() => setCreating(false)} />
    </section>
  );
}

export function itemState(item: ListItem, domain: Domain): string {
  const base = STATES[domain][item.state];
  if (item.state === "concluido" && item.completed_at) {
    const day = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", timeZone: "America/Sao_Paulo" }).format(new Date(item.completed_at));
    return `${base} em ${day}`;
  }
  if (item.progress != null && item.total != null) return `${base}, ${Number(item.progress)} de ${Number(item.total)}${item.unit ? ` ${item.unit}` : ""}`;
  return base;
}

function NewList({ open, onClose }: { open: boolean; onClose: () => void }) {
  const id = useId();
  const client = useQueryClient();
  const [title, setTitle] = useState("");
  const [domain, setDomain] = useState<Domain>("filme");
  const [invalid, setInvalid] = useState(false);
  // Cada fechamento encerra a sessão: a resposta atrasada não fecha a folha aberta de novo.
  const session = useRef(0);
  const save = useMutation({
    mutationFn: (_session: number) => postJson<FiniteList>("/api/lists", { title: title.trim(), domain }),
    onSuccess: (_list, started) => {
      void client.invalidateQueries({ queryKey: listKeys.all });
      if (started === session.current) document.getElementById(`${id}-titulo`)?.closest("dialog")?.close();
    },
  });
  return (
    <Sheet open={open} title="Nova lista" onClose={() => { session.current += 1; onClose(); setTitle(""); setInvalid(false); if (!save.isPending) save.reset(); }} busy={save.isPending}
      onSubmit={() => { if (!title.trim()) { setInvalid(true); return; } save.mutate(session.current); }}>
      <div className="field">
        <label className="field__label" htmlFor={`${id}-titulo`}>Nome da lista</label>
        <input id={`${id}-titulo`} className="field__control" value={title} maxLength={500} autoComplete="off"
          aria-invalid={invalid || undefined} aria-describedby={invalid ? `${id}-erro` : undefined}
          onChange={(event) => { setTitle(event.target.value); setInvalid(false); }} />
        {invalid && <p className="field__error" id={`${id}-erro`}><Icon name="i-erro" />Escreva um nome, como “Clássicos do Kurosawa”.</p>}
      </div>
      <div className="field">
        <label className="field__label" htmlFor={`${id}-tipo`}>Tipo</label>
        <select id={`${id}-tipo`} className="field__control" value={domain} onChange={(event) => setDomain(event.target.value as Domain)}>
          {(Object.keys(DOMAINS) as Domain[]).map((key) => <option key={key} value={key}>{DOMAINS[key].label}</option>)}
        </select>
      </div>
      {save.isError && <p className="notice notice--attention" role="alert">{save.error instanceof ApiError ? save.error.message : "Não foi possível criar a lista."}</p>}
      <div className="sheet__actions">
        <Button type="submit" aria-disabled={save.isPending || undefined}>Criar a lista</Button>
        <Button variant="ghost" aria-disabled={save.isPending || undefined} onClick={closeSheet}>Cancelar</Button>
      </div>
    </Sheet>
  );
}
