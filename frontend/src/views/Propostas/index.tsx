import { useId, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiError, postJson, request } from "../../api/client";
import type { components } from "../../api/types";
import Button from "../../components/Button";
import "./Propostas.css";

type Proposal = components["schemas"]["ProposalView"];
type Props = { kind: Proposal["tipo"]; goalId?: number; month?: string };

export default function Propostas({ kind, goalId, month }: Props) {
  const params = new URLSearchParams({ kind });
  if (goalId !== undefined) params.set("goal_id", String(goalId));
  if (month !== undefined) params.set("month", month);
  const url = `/api/review-proposals?${params}`;
  return <ProposalInbox key={url} url={url} kind={kind} />;
}

function ProposalInbox({ url, kind }: { url: string; kind: Proposal["tipo"] }) {
  const id = useId();
  const client = useQueryClient();
  const key = ["proposals", url];
  const query = useQuery({ queryKey: key, queryFn: () => request<Proposal[]>(url), retry: false });
  const [working, setWorking] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [stale, setStale] = useState(false);
  const busy = useRef(false);
  const feedback = useRef<HTMLParagraphElement>(null);

  async function act(item: Proposal, action: "apply" | "discard") {
    if (busy.current || query.isError || (stale && action === "apply")) return;
    busy.current = true;
    setWorking(item.id); setError(""); setNotice("");
    try {
      await postJson(`/api/review-proposals/${item.id}/${action}`, { digest: item.digest });
      client.setQueryData<Proposal[]>(key, previous => previous?.filter(p => p.id !== item.id));
      setNotice(action === "apply" ? "Proposta aplicada." : "Proposta descartada.");
      if (action === "apply") {
        const families = kind === "tarefa" ? [["time", "tasks"], ["ritual"]]
          : kind === "partes_da_meta" ? [["goals"]] : [["money"], ["ritual"], ["goals"]];
        await Promise.all(families.map(queryKey => client.invalidateQueries({ queryKey })));
      }
      await client.invalidateQueries({ queryKey: key });
    } catch (failure) {
      setError(failure instanceof ApiError ? failure.message : "Não foi possível salvar a escolha. Atualize e tente de novo.");
      setStale(true);
    } finally {
      busy.current = false; setWorking(null);
      requestAnimationFrame(() => feedback.current?.focus());
    }
  }

  async function refresh() {
    const result = await query.refetch();
    if (!result.isError) { setStale(false); setError(""); }
  }

  if (query.data?.length === 0 && !notice && !error && !query.isError) return null;
  return <section className="propostas" aria-labelledby={`${id}-title`} aria-busy={working !== null}>
    <h2 id={`${id}-title`}>Proposta do Claude</h2>
    {query.isPending && <p role="status">Carregando propostas…</p>}
    {query.isError && <p role="alert">{query.data ? "As propostas podem estar desatualizadas. Atualize antes de aplicar." : "Não foi possível ler as propostas. Atualize e tente de novo."}</p>}
    {!!query.data?.length && <p>Só muda seus dados quando você aplica.</p>}
    {query.data?.map(item => <article key={item.id} className="propostas__item" aria-labelledby={`${id}-${item.id}`}>
      <h3 id={`${id}-${item.id}`}>{item.titulo}</h3>
      <ul>{item.resumo.map((line, index) => <li key={index}>{line}</li>)}</ul>
      <div className="propostas__actions">
        <Button disabled={working !== null || query.isError || stale} onClick={() => void act(item, "apply")}>Aplicar proposta</Button>
        <Button variant="ghost" disabled={working !== null || query.isError} onClick={() => void act(item, "discard")}>Descartar</Button>
      </div>
    </article>)}
    <p ref={feedback} tabIndex={-1} role={error ? "alert" : "status"}>{error || notice}</p>
    {(query.isError || stale) && <Button disabled={working !== null || query.isFetching} onClick={() => void refresh()}>Atualizar propostas</Button>}
  </section>;
}
