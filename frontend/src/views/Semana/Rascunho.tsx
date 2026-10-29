import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiError, postJson, putJson, request } from "../../api/client";
import type { components } from "../../api/types";
import Button, { ButtonLink } from "../../components/Button";
import { plural } from "../Dinheiro/model";
import "./Rascunho.css";

type Status = components["schemas"]["ReviewStatus"];
// name entra no nome da região ("Rascunho do Claude: outubro"), para mês e faturas não se confundirem;
// label diz no aviso qual fatura é. O preparo é um só para todas as revisões, então só o mês mostra
// "Preparar agora" e conta as faturas que esperam (others).
type Props = {
  kind: "semana" | "mes" | "fatura"; period: string; name?: string; label?: string; others?: string[];
  onUse?: (text: string, digest: string) => void;
};

export default function Rascunho({ kind, period, name, label, others = [], onUse }: Props) {
  const client = useQueryClient();
  const key = ["reviews", kind, period];
  const url = `/api/reviews/${kind}/${period}`;
  const [preparing, setPreparing] = useState(false);
  const sawBusy = useRef(false);
  const query = useQuery({ queryKey: key, queryFn: () => request<Status>(url), retry: false, refetchInterval: q => !preparing && q.state.data?.busy ? 3000 : false });
  const [working, setWorking] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const busy = useRef(false);
  const field = useRef<HTMLTextAreaElement>(null);
  const feedback = useRef<HTMLParagraphElement>(null);
  const data = query.data;
  // O preparo vale para todas as revisões e a trava (busy) pode durar menos que uma consulta. Por isso,
  // enquanto ele corre, todas as revisões são atualizadas, e termina quando nenhuma espera mais.
  useEffect(() => {
    if (!preparing) return;
    if (data?.busy) sawBusy.current = true;
    const settled = !!data && !data.busy && (!data.pending || data.draft.status === "pronto");
    if ((settled && !others.length) || (sawBusy.current && !data?.busy)) {
      setPreparing(false);
      void client.invalidateQueries({ queryKey: ["reviews"] });
    }
  }, [data, preparing, others.length, client]);
  useEffect(() => {
    if (!preparing) return;
    const poll = window.setInterval(() => void client.invalidateQueries({ queryKey: ["reviews"] }), 3000);
    const timer = window.setTimeout(() => {
      setPreparing(false);
      setError("A revisão não terminou a tempo. Você pode preparar de novo.");
      void client.invalidateQueries({ queryKey: ["reviews"] });
    }, 360000);
    return () => { window.clearInterval(poll); window.clearTimeout(timer); };
  }, [preparing, client]);
  const change = useMutation({
    mutationFn: (action: "use" | "discard" | "prepare" | "save") => action === "prepare"
      ? postJson("/api/reviews/prepare")
      : action === "save" ? putJson<Status>(`${url}/text`, { digest: data!.digest, text: working ?? data!.draft.texto ?? "" })
        : postJson<Status>(`${url}/${action}`, { digest: data!.digest }),
    onSuccess: (result, action) => {
      if (action === "prepare") {
        sawBusy.current = false;
        setPreparing(true);
      } else {
        client.setQueryData(key, result);
        if (action === "use") {
          setWorking(null);
          setNotice("O texto está salvo neste fechamento. Você pode conferir e editar.");
          requestAnimationFrame(() => field.current?.focus());
        } else {
          setNotice(action === "discard" ? "Rascunho descartado." : "Texto salvo.");
          if (action === "save") setWorking(null);
          else requestAnimationFrame(() => feedback.current?.focus());
        }
      }
      void client.invalidateQueries({ queryKey: action === "prepare" ? ["reviews"] : key });
    },
    onError: failure => setError(failure instanceof ApiError ? failure.message : "Não foi possível salvar a escolha. Tente de novo."),
    onSettled: () => { busy.current = false; },
  });
  function act(action: "use" | "discard" | "prepare" | "save") {
    if (busy.current || query.isError) return;
    setError(""); setNotice("");
    if (action === "use" && onUse && data?.digest) {
      onUse((data.draft.frases ?? []).join("\n\n"), data.digest);
      return;
    }
    busy.current = true;
    change.mutate(action);
  }
  // Na primeira leitura o bloco não aparece: se vier desligado ou vazio, a tela não pula.
  if (!data && !query.isError && !notice) return null;
  if (data && !data.enabled && data.draft.status === "ausente") return null;
  if (data?.draft.status === "descartado" && !notice && !others.length) return null;
  // Cada cartão tem a sua fatura: só aparece quando há rascunho ou uma revisão a preparar.
  if (kind === "fatura" && data && data.draft.status === "ausente" && !data.pending && !data.busy && !preparing && !notice) return null;
  const id = `rascunho-${kind}${kind === "fatura" ? `-${period}` : ""}`;
  const title = name ? `Rascunho do Claude: ${name}` : "Rascunho do Claude";
  const mine = !!data?.pending;
  const waiting = kind === "fatura" ? (mine ? "A revisão desta fatura ainda não foi preparada." : "")
    : !others.length ? (mine ? `A revisão ${kind === "semana" ? "da semana" : "do mês"} ainda não foi preparada.` : "")
      : mine ? `As revisões do mês e de ${plural(others.length, "fatura", "faturas")} ainda não foram preparadas.`
        : others.length === 1 ? `A revisão da ${others[0]} ainda não foi preparada.` : `As revisões de ${others.length} faturas ainda não foram preparadas.`;
  const preparingNow = preparing || data?.busy;
  const ready = data?.draft.status === "pronto";
  const used = data?.draft.status === "usado";
  const card = ready || used || data?.draft.status === "descartado";
  const message = preparingNow ? "Preparando a revisão…" : notice || data?.draft.message || (!data ? "Carregando o rascunho…" : waiting);
  return <section className={card ? "rascunho" : "notice"} aria-labelledby={card ? `${id}-title` : undefined} aria-label={card ? undefined : name ? title : "Revisão do Claude"}>
    {card && <h2 id={`${id}-title`}>{title}</h2>}
    {!ready && !used && label && <p className="rascunho__label">{label}</p>}
    {query.isError && <><p role="alert">{data ? "O rascunho pode estar desatualizado. Atualize antes de continuar." : "Não foi possível ler o rascunho da revisão."}</p><Button onClick={() => void query.refetch()}>Atualizar rascunho</Button></>}
    {ready && <>
      <p>Rascunho da revisão, preparado pelo Claude {data.draft.gerado_em ? new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" }).format(new Date(data.draft.gerado_em)) : ""}. Os números foram conferidos.</p>
      {(data.draft.frases ?? []).map((text, index) => <p key={index}>{text}</p>)}
      {!!data.draft.sugestoes?.length && <ul>{data.draft.sugestoes.map((item, index) => <li key={index}>{item.acao ? <ButtonLink to={item.acao === "mover_tarefa" ? "/tempo/tarefas" : "/tempo/habitos"}>{item.texto}</ButtonLink> : item.texto}</li>)}</ul>}
      <div className="rascunho__actions">{kind !== "fatura" && <Button disabled={change.isPending || query.isError || data.busy} onClick={() => act("use")}>Usar como ponto de partida</Button>}<Button variant="ghost" disabled={change.isPending || query.isError || data.busy} onClick={() => act("discard")}>Descartar</Button></div>
    </>}
    {used && kind === "semana" && <p>O rascunho foi para a sua revisão.</p>}
    {used && kind === "mes" && <>
      <label htmlFor={`${id}-text`}>Seu ponto de partida</label>
      <textarea ref={field} id={`${id}-text`} rows={6} maxLength={100000} disabled={change.isPending && change.variables === "save"} value={working ?? data.draft.texto ?? ""} onChange={event => setWorking(event.target.value)} />
      <Button disabled={change.isPending || working === null || query.isError} onClick={() => act("save")}>Salvar texto</Button>
      <p>Nenhuma sugestão muda seus dados sozinha.</p>
    </>}
    <p ref={feedback} tabIndex={-1} role="status">{message}</p>
    {data?.enabled && kind !== "fatura" && (mine || others.length > 0) && !preparingNow && <Button disabled={change.isPending || query.isError} onClick={() => act("prepare")}>Preparar agora</Button>}
    {error && <p role="alert">{error}</p>}
  </section>;
}
