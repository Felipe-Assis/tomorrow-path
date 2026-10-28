import { useLayoutEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiError, patchJson, postJson, request } from "../../../api/client";
import type { components } from "../../../api/types";
import Button from "../../../components/Button";
import "./RevisaoAgendada.css";

type ReviewSettings = components["schemas"]["ReviewSettings"];

function Command({ label, copyLabel, value, id }: { label: string; copyLabel: string; value: string; id: string }) {
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const text = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    const element = text.current;
    if (!element) return;
    let width = 0;
    const resize = () => {
      if (element.clientWidth === width) return;
      width = element.clientWidth;
      element.style.height = "auto";
      element.style.height = `${element.scrollHeight + element.offsetHeight - element.clientHeight}px`;
    };
    const observer = new ResizeObserver(resize);
    observer.observe(element);
    resize();
    return () => observer.disconnect();
  }, [value]);
  async function copy() {
    setNotice(""); setError("");
    try { await navigator.clipboard.writeText(value); setNotice("Comando copiado."); }
    catch { setError("Não foi possível copiar o comando. Selecione o texto e copie."); text.current?.focus(); text.current?.select(); }
  }
  return <div className="ajustes__form">
    <label htmlFor={id}>{label}</label>
    <textarea ref={text} className="revisao-agendada__command" id={id} readOnly rows={1} value={value} onFocus={event => event.currentTarget.select()} />
    <Button onClick={() => void copy()}>{copyLabel}</Button>
    <p role="status">{notice}</p>
    {error && <p role="alert">{error}</p>}
  </div>;
}

export default function RevisaoAgendada() {
  const client = useQueryClient();
  const query = useQuery({ queryKey: ["reviews", "settings"], queryFn: () => request<ReviewSettings>("/api/reviews/settings"), retry: false });
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const busy = useRef(false);
  const change = useMutation({
    mutationFn: (enabled: boolean) => patchJson<ReviewSettings>("/api/reviews/settings", { enabled, expected_revision: query.data!.revision }),
    onSuccess: data => { client.setQueryData(["reviews", "settings"], data); setNotice("Ajuste salvo."); },
    onError: () => { setError("Não foi possível salvar o ajuste. Atualize e tente de novo."); void query.refetch(); },
    onSettled: () => { busy.current = false; },
  });
  const test = useMutation({
    mutationFn: () => postJson("/api/reviews/test"),
    onSuccess: () => { setNotice("Preparando a revisão. Você pode continuar usando o app."); void client.invalidateQueries({ queryKey: ["reviews"] }); },
    onError: failure => setError(failure instanceof ApiError ? failure.message : "Não foi possível preparar a revisão. Tente de novo."),
    onSettled: () => { busy.current = false; },
  });
  const data = query.data;
  return <section id="revisao-agendada" className="ajustes__section" aria-labelledby="review-settings-title">
    <h2 id="review-settings-title">Revisão agendada</h2>
    <p>Quando o Claude usa estas ferramentas, as respostas delas vão para a Anthropic junto com a conversa. Antes de ligar, confira em claude.ai que o uso das conversas para treino está desligado. Assim elas ficam guardadas por 30 dias, não 5 anos.</p>
    {!data && !query.isError && <p role="status">Carregando a revisão agendada…</p>}
    {query.isError && <><p role="alert">{data ? "Os ajustes podem estar desatualizados." : "Não foi possível carregar a revisão agendada."}</p><Button onClick={() => void query.refetch()}>Atualizar revisão agendada</Button></>}
    {data && <>
      <div className="ajustes__setting">
        <h3 id="review-enable-label">Preparar as revisões da semana e do mês</h3>
        <button type="button" className="switch" aria-labelledby="review-enable-label review-enable-state" aria-pressed={data.enabled} aria-disabled={change.isPending || query.isError} aria-busy={change.isPending} onClick={() => {
          if (busy.current || query.isError) return;
          busy.current = true; setError(""); setNotice(""); change.mutate(!data.enabled);
        }}><span className="switch__track" aria-hidden="true" /><span id="review-enable-state">{data.enabled ? "Ligado" : "Desligado"}</span></button>
      </div>
      <p>Domingo às 08:00 para a semana; dia 1 às 08:00 para o mês. Se o PC estiver desligado ou dormindo nesse horário, a revisão é preparada uns 10 minutos depois de você ligar.</p>
      <p>{data.last_run ? `Última revisão automática: ${new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" }).format(new Date(data.last_run))}.` : "Nenhuma revisão automática registrada."}</p>
      {data.enabled && <>
        <Command id="review-login" label="Entrar na conta do Claude" copyLabel="Copiar o comando de entrar na conta do Claude" value={data.login_command} />
        <Command id="review-scheduler" label="Criar a tarefa no Agendador" copyLabel="Copiar o comando que cria a tarefa no Agendador" value={data.scheduler_command} />
        <Button disabled={change.isPending || test.isPending || query.isError} onClick={() => {
          if (busy.current) return;
          busy.current = true; setError(""); setNotice(""); test.mutate();
        }}>Testar agora</Button>
      </>}
    </>}
    <p role="status">{change.isPending ? "Salvando ajuste…" : test.isPending ? "Preparando a revisão…" : notice}</p>
    {error && <p role="alert">{error}</p>}
  </section>;
}
