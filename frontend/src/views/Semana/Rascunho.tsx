import { useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiError, postJson, request } from "../../api/client";
import type { components } from "../../api/types";
import Button, { ButtonLink } from "../../components/Button";
import "./Rascunho.css";

type Status = components["schemas"]["ReviewStatus"];

export default function Rascunho({ kind, period, onUse }: { kind: "semana" | "mes"; period: string; onUse?: (text: string) => void }) {
  const client = useQueryClient();
  const key = ["reviews", kind, period];
  const url = `/api/reviews/${kind}/${period}`;
  const query = useQuery({ queryKey: key, queryFn: () => request<Status>(url), retry: false, refetchInterval: q => q.state.data?.busy ? 3000 : false });
  const [working, setWorking] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const busy = useRef(false);
  const field = useRef<HTMLTextAreaElement>(null);
  const data = query.data;
  const change = useMutation({
    mutationFn: (action: "use" | "discard" | "prepare") => action === "prepare" ? postJson("/api/reviews/prepare") : postJson<Status>(`${url}/${action}`, { digest: data!.digest }),
    onSuccess: (_, action) => {
      if (action === "use") {
        const text = (data!.draft.frases ?? []).join("\n\n");
        setWorking(text); onUse?.(text);
        setNotice("O rascunho está pronto para você conferir e editar.");
        requestAnimationFrame(() => field.current?.focus());
      } else setNotice(action === "discard" ? "Rascunho descartado." : "Preparando a revisão. Você pode continuar usando o app.");
      void client.invalidateQueries({ queryKey: key });
    },
    onError: failure => setError(failure instanceof ApiError ? failure.message : "Não foi possível salvar a escolha. Tente de novo."),
    onSettled: () => { busy.current = false; },
  });
  function act(action: "use" | "discard" | "prepare") {
    if (busy.current || query.isError) return;
    busy.current = true; setError(""); setNotice(""); change.mutate(action);
  }
  if (data && !data.enabled && data.draft.status === "ausente") return null;
  if (data && ["usado", "descartado"].includes(data.draft.status) && working === null && !notice) return null;
  const id = `rascunho-${kind}`;
  return <section className="rascunho" aria-labelledby={`${id}-title`}>
    <h2 id={`${id}-title`}>Rascunho do Claude</h2>
    {!data && !query.isError && <p role="status">Carregando o rascunho…</p>}
    {query.isError && <><p role="alert">{data ? "O rascunho pode estar desatualizado. Atualize antes de continuar." : "Não foi possível ler o rascunho da revisão."}</p><Button onClick={() => void query.refetch()}>Atualizar rascunho</Button></>}
    {data?.draft.status === "pronto" && working === null && <>
      <p>Rascunho da revisão, preparado pelo Claude {data.draft.gerado_em ? new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" }).format(new Date(data.draft.gerado_em)) : ""}. Os números foram conferidos.</p>
      {(data.draft.frases ?? []).map((text, index) => <p key={index}>{text}</p>)}
      {!!data.draft.sugestoes?.length && <ul>{data.draft.sugestoes.map((item, index) => <li key={index}>{item.acao ? <ButtonLink to={item.acao === "mover_tarefa" ? "/tempo/tarefas" : "/tempo/habitos"}>{item.texto}</ButtonLink> : item.texto}</li>)}</ul>}
      <div className="rascunho__actions"><Button disabled={change.isPending || query.isError || data.busy} onClick={() => act("use")}>Usar como ponto de partida</Button><Button variant="ghost" disabled={change.isPending || query.isError || data.busy} onClick={() => act("discard")}>Descartar</Button></div>
    </>}
    {working !== null && <><label htmlFor={`${id}-text`}>Seu ponto de partida</label><textarea ref={field} id={`${id}-text`} rows={6} value={working} onChange={event => { setWorking(event.target.value); onUse?.(event.target.value); }} /><p>Nenhuma sugestão muda seus dados sozinha.</p></>}
    {data?.draft.message && <p role="status">{data.draft.message}</p>}
    {data?.enabled && data.pending && <>
      {data.draft.status === "ausente" && <p>A revisão {kind === "semana" ? "da semana" : "do mês"} ainda não foi preparada.</p>}
      <Button disabled={change.isPending || data.busy || query.isError} onClick={() => act("prepare")}>Preparar agora</Button>
    </>}
    {data?.busy && <p role="status">Preparando a revisão…</p>}
    <p role="status">{notice}</p>
    {error && <p role="alert">{error}</p>}
  </section>;
}
