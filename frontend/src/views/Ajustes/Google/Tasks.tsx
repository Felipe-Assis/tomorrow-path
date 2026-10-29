import { useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiError, del, postJson, request } from "../../../api/client";
import type { components } from "../../../api/types";
import Button from "../../../components/Button";
import { Icon } from "../../../app/Icons";
import { refreshTasks } from "../../Tempo/Tarefas/api";

type Status = components["schemas"]["GoogleTasksStatus"];
const queryKey = ["google", "tasks"];
const base = "/api/time/google-tasks";

export default function GoogleTasks() {
  const cache = useQueryClient();
  const query = useQuery({ queryKey, queryFn: () => request<Status>(`${base}/status`) });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const permission = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const data = query.data;

  async function act(action: () => Promise<Status>) {
    if (busy) return;
    setBusy(true); setError("");
    try {
      cache.setQueryData(queryKey, await action());
      await refreshTasks(cache);
    } catch (failure) {
      setError(failure instanceof ApiError ? failure.message : "Não foi possível importar as tarefas. Tente de novo.");
      await query.refetch();
    } finally { setBusy(false); }
  }

  async function start() {
    if (busy) return;
    setBusy(true); setError("");
    try {
      const result = await postJson<components["schemas"]["GoogleLogin"]>(`${base}/connect`);
      window.location.assign(result.authorization_url);
    } catch (failure) {
      permission.current?.close();
      setError(failure instanceof ApiError ? failure.message : "Não foi possível abrir o Google. Tente de novo.");
    } finally { setBusy(false); }
  }

  const when = data?.last_success_at ? new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", year: "numeric",
    hour: "2-digit", minute: "2-digit",
  }).format(new Date(data.last_success_at)) : null;
  return <section id="google-tasks" className="google__tasks" aria-labelledby="google-tasks-title" aria-busy={busy}>
    <h3 id="google-tasks-title">Google Tasks</h3>
    <p>Traz as tarefas abertas do Google Tasks para cá. Nada muda no Google.</p>
    {!data && !query.isError && <p role="status">Carregando Google Tasks…</p>}
    {query.isError && <><p role="alert">Não foi possível ler os ajustes do Google Tasks.</p><Button onClick={() => void query.refetch()}>Tentar de novo</Button></>}
    {data && <>
      <p role="status">{when ? `Última importação em ${when}: ${data.new_count} ${data.new_count === 1 ? "nova" : "novas"}, ${data.existing_count} já ${data.existing_count === 1 ? "estava" : "estavam"} aqui` : "Nenhuma importação ainda"}</p>
      {!data.connected && <p>Conecte o Google Agenda acima antes de ligar a importação.</p>}
      {!error && data.last_error_code && <p role="alert"><Icon name="i-erro" /> {data.last_error_code === "unauthorized" || data.last_error_code === "tasks_identity"
        ? "Reconecte o Google e permita ver a lista de agendas e ler suas tarefas. As tarefas de antes continuam aqui."
        : data.last_error_code === "tasks_title_too_long" ? "Uma tarefa no Google passa de 500 caracteres. Encurte o título no Google Tasks e importe de novo. Nenhuma tarefa foi importada."
        : "Não foi possível importar as tarefas. As tarefas de antes continuam aqui. Tente de novo."}</p>}
      <div className="ajustes__actions">
        {data.connected && (!data.enabled || ["unauthorized", "tasks_identity", "forbidden"].includes(data.last_error_code ?? "")) && <Button ref={opener} disabled={busy} onClick={() => permission.current?.showModal()}>Ligar importação do Google Tasks</Button>}
        {data.enabled && <><Button disabled={busy} onClick={() => void act(() => postJson<Status>(`${base}/import`))}>Importar agora</Button><Button disabled={busy} onClick={() => void act(() => del<Status>(`${base}/connection`))}>Desligar importação</Button></>}
      </div>
    </>}
    {busy && <p role="status">Atualizando Google Tasks…</p>}
    {error && <p role="alert">{error}</p>}
    <dialog ref={permission} className="sheet-dialog" aria-labelledby="google-tasks-permission" onClose={() => opener.current?.focus()}>
      <div className="sheet google__dialog-body">
        <span className="sheet__handle" aria-hidden="true" />
        <h3 id="google-tasks-permission" className="sheet__title">Ligar importação do Google Tasks</h3>
        <p>O TomorrowPath vai pedir permissão para ler suas listas e tarefas. Traz só as tarefas abertas. Nada muda no Google.</p>
        <p>As tarefas importadas ficam aqui ao desligar. Suas edições aqui são preservadas ao importar de novo.</p>
        <div className="sheet__actions"><Button onClick={() => permission.current?.close()}>Deixar para depois</Button><Button variant="primary" disabled={busy} onClick={() => void start()}>Continuar no Google</Button></div>
      </div>
    </dialog>
  </section>;
}
