import { useRef, useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiError, del, postJson, putJson, request } from "../../../api/client";
import type { components } from "../../../api/types";
import Button, { ButtonLink } from "../../../components/Button";
import { Icon } from "../../../app/Icons";
import GoogleBlocks, { useBlocksStatus } from "./Blocks";
import "./Google.css";
import GoogleTasks from "./Tasks";

type Status = components["schemas"]["GoogleStatus"];
const queryKey = ["google", "status"];

export function GoogleFreshness({ status, last, code, issues = [], onRemove, busy = false, always = false }: {
  status: string; last: string | null; code?: string | null;
  issues?: components["schemas"]["CalendarIssue"][];
  onRemove?: (id: string) => void; busy?: boolean;
  /** Ajustes mostra a data da leitura mesmo em dia; Hoje, Semana e Agenda só quando há atraso. */
  always?: boolean;
}) {
  const when = last ? new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(new Date(last)) : null;
  const inaccessible = issues.filter(issue => ["not_found", "forbidden"].includes(issue.code));
  // Uma falha transitória de outra agenda não pode esconder o que precisa de ação.
  const cause = ["unauthorized", "invalid_request", "forbidden", "not_found", "unavailable", "quota"]
    .find(candidate => candidate === code || issues.some(issue => issue.code === candidate)) ?? code;
  const needsLogin = status === "precisa_entrar" || cause === "unauthorized";
  const message = cause === "invalid_request" ? "Não deu para buscar a agenda. Isso é um defeito do TomorrowPath. Os eventos de antes continuam aqui."
    : inaccessible.length ? null
    : cause === "not_found" ? "Uma agenda não está mais acessível. Os eventos de antes continuam aqui."
    : cause === "forbidden" ? "O Google não deu acesso à agenda. Confira as permissões em Ajustes."
    : cause === "unavailable" ? "Sem conexão com o Google. Mostrando os eventos da última sincronização."
    : cause === "quota" ? (!last || Date.now() - Date.parse(last) > 3600000 ? "Agenda atrasada. O TomorrowPath tenta de novo sozinho." : null)
    : "A agenda está atrasada. Os eventos de antes continuam aqui.";
  if (status === "ok" && !needsLogin && !always) return null;
  return <div className="google__freshness">
    {needsLogin ? <p className="google__notice"><Icon name="i-erro" /><span>O Google pediu para entrar de novo. A agenda mostra os eventos até a última sincronização.</span></p>
      : status === "atrasada" && message ? <p className="google__notice"><Icon name="i-erro" /><span>{message}</span></p> : null}
    {status === "atrasada" && inaccessible.map(issue => <p className="google__notice" key={issue.calendar_id}><Icon name="i-erro" />
      <span>A agenda “{issue.name}” não está mais acessível. {issue.last_success_at ? `Os eventos mostrados são de ${new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo" }).format(new Date(issue.last_success_at))}.` : "Nenhuma sincronização dessa agenda foi concluída."}</span>
      {onRemove ? <Button disabled={busy} onClick={() => onRemove(issue.calendar_id)}>Tirar da lista</Button> : <ButtonLink to="/ajustes/google">Tirar da lista</ButtonLink>}
    </p>)}
    {needsLogin && !onRemove && <ButtonLink to="/ajustes/google">Entrar no Google</ButtonLink>}
    <p className="muted">{when ? `Última sincronização em ${when}.` : "Nenhuma sincronização concluída."}</p>
  </div>;
}

export default function Google() {
  const cache = useQueryClient();
  const query = useQuery({ queryKey, queryFn: () => request<Status>("/api/time/calendar/status") });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const permission = useRef<HTMLDialogElement>(null);
  const removal = useRef<HTMLDialogElement>(null);
  const connectButton = useRef<HTMLButtonElement>(null);
  const disconnectButton = useRef<HTMLButtonElement>(null);
  const data = query.data;
  const blocks = useBlocksStatus();
  async function act(action: () => Promise<Status>) {
    if (busy) return false;
    setBusy(true); setError("");
    try {
      cache.setQueryData(queryKey, await action());
      await cache.invalidateQueries({ queryKey: ["google", "tasks"] });
      await Promise.all([cache.invalidateQueries({ queryKey: ["time", "events"] }), cache.invalidateQueries({ queryKey: ["ritual"] }), cache.invalidateQueries({ queryKey: ["settings"] }), cache.invalidateQueries({ queryKey: ["google", "blocks"] })]);
      return true;
    } catch (failure) {
      setError(failure instanceof ApiError ? failure.message : "Não foi possível atualizar o Google. Tente de novo.");
      await query.refetch();
      return false;
    } finally { setBusy(false); }
  }
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const fields = new FormData(form);
    const client_id = String(fields.get("client_id") ?? "").trim();
    const client_secret = String(fields.get("client_secret") ?? "").trim();
    if (!client_id || !client_secret) { setError("Preencha o Client ID e o Client Secret do cliente Desktop app."); form.querySelector<HTMLInputElement>(!client_id ? '[name="client_id"]' : '[name="client_secret"]')?.focus(); return; }
    // Credenciais não passam pelo cache de mutations nem pelo armazenamento do navegador.
    if (await act(() => putJson<Status>("/api/time/calendar/credentials", { client_id, client_secret }))) form.reset();
  }
  async function start() {
    if (busy) return;
    setBusy(true); setError("");
    try {
      const result = await postJson<components["schemas"]["GoogleLogin"]>("/api/time/calendar/connect");
      window.location.assign(result.authorization_url);
    } catch (failure) {
      permission.current?.close();
      setError(failure instanceof ApiError ? failure.message : "Não foi possível abrir o Google. Tente de novo.");
    } finally { setBusy(false); }
  }
  return <section id="google" className="ajustes__section" aria-labelledby="google-title">
    <h2 id="google-title">Google Agenda</h2>
    <p>Eventos das agendas escolhidas, só para leitura.</p>
    {!data && !query.isError && <p role="status">Carregando Google Agenda…</p>}
    {query.isError && <><p role="alert">Não foi possível ler os ajustes do Google.</p><Button onClick={() => void query.refetch()}>Tentar de novo</Button></>}
    {data && <>
      {!data.configured && <p>Crie o projeto no Google Cloud, ative a Google Calendar API e crie um cliente do tipo Desktop app. Publique o app como In production, sem pedir verificação. Depois, cole os dois dados abaixo.</p>}
      {!data.connected && <form className="ajustes__form" autoComplete="off" noValidate onSubmit={event => void save(event)}>
        <label htmlFor="google-client-id">Client ID</label>
        <input id="google-client-id" name="client_id" maxLength={512} autoComplete="off" disabled={busy} aria-describedby="google-vault" />
        <label htmlFor="google-client-secret">Client Secret</label>
        <input id="google-client-secret" name="client_secret" type="password" maxLength={512} autoComplete="new-password" disabled={busy} aria-describedby="google-vault" />
        <p id="google-vault" className="muted">Os dois dados ficam no cofre do Windows, neste PC. {data.configured ? "Dados já guardados. Preencha só para trocar." : "Cole os dados do cliente criado no Google Cloud."}</p>
        <Button type="submit" disabled={busy}>Salvar dados do Google</Button>
      </form>}
      {data.connected && <GoogleFreshness always status={data.status} last={data.last_success_at} code={data.last_error_code} issues={data.calendar_errors} busy={busy} onRemove={id => void act(() => putJson<Status>("/api/time/calendar/calendars", { calendar_ids: data.calendars.filter(c => c.selected && c.calendar_id !== id).map(c => c.calendar_id) }))} />}
      {data.connected && !data.list_allowed && <p>O Google não deu acesso à lista de agendas. O TomorrowPath vai ler só a agenda principal.</p>}
      {data.connected && data.calendars.length > 0 && <form noValidate onSubmit={event => { event.preventDefault(); const fields = new FormData(event.currentTarget); void act(() => putJson<Status>("/api/time/calendar/calendars", { calendar_ids: fields.getAll("calendars") })); }}>
        <fieldset className="ajustes__choice" disabled={busy} key={data.calendars.map(c => `${c.calendar_id}:${c.selected}`).join("|")}>
          <legend>Agendas que entram no dia</legend>
          {data.calendars.map(item => <label className="google__choice" key={item.calendar_id}><input type="checkbox" name="calendars" value={item.calendar_id} defaultChecked={item.selected} /><span>{item.name}{item.status !== "ok" && item.last_success_at ? " · leitura atrasada" : ""}</span></label>)}
        </fieldset>
        <Button type="submit" disabled={busy}>Salvar agendas</Button>
      </form>}
      <div className="ajustes__actions">
        {data.configured && (!data.connected || data.status === "precisa_entrar" || !data.list_allowed) && <Button ref={connectButton} disabled={busy} onClick={() => permission.current?.showModal()}>{data.connected ? "Entrar no Google" : "Conectar o Google Agenda"}</Button>}
        {data.connected && <><Button disabled={busy} onClick={() => void act(() => postJson<Status>("/api/time/calendar/sync"))}>Buscar eventos agora</Button><Button ref={disconnectButton} disabled={busy} onClick={() => removal.current?.showModal()}>Desconectar o Google</Button></>}
      </div>
      <GoogleBlocks connected={data.connected} />
      <GoogleTasks />
    </>}
    {busy && <p role="status">Atualizando o Google…</p>}
    {error && <p role="alert">{error}</p>}
    <dialog ref={permission} className="sheet-dialog" aria-labelledby="google-permission-title" onClose={() => connectButton.current?.focus()}>
      <div className="sheet google__dialog-body">
        <span className="sheet__handle" aria-hidden="true" />
        <h3 id="google-permission-title" className="sheet__title">Conectar o Google Agenda</h3>
        <p>O TomorrowPath vai pedir ao Google permissão {blocks.data?.enabled ? "para" : "só para"} <strong>ler os eventos</strong> e <strong>ver a lista das suas agendas</strong>, para mostrar reuniões e o tempo livre na tela Hoje.</p>
        <ul><li>{blocks.data?.enabled ? "Cria e edita eventos só na agenda TomorrowPath, que o próprio app cria." : "Não cria, não muda e não apaga eventos."}</li><li>Não lê e-mails.</li><li>A chave de acesso fica no cofre do Windows, neste PC.</li></ul>
        <p>O Google vai mostrar o aviso de app não verificado. É esperado: este app é de uso pessoal. Para continuar, abra "Avançado" e escolha seguir para o app.</p>
        <div className="sheet__actions"><Button onClick={() => permission.current?.close()}>Deixar para depois</Button><Button variant="primary" disabled={busy} onClick={() => void start()}>Continuar no Google</Button></div>
      </div>
    </dialog>
    <dialog ref={removal} className="sheet-dialog" aria-labelledby="google-removal-title" onClose={() => disconnectButton.current?.focus()}>
      <div className="sheet google__dialog-body"><span className="sheet__handle" aria-hidden="true" /><h3 id="google-removal-title" className="sheet__title">Desconectar o Google?</h3><p>O acesso será revogado e os eventos guardados neste PC serão apagados. Os eventos no Google continuam lá.</p><div className="sheet__actions"><Button onClick={() => removal.current?.close()}>Manter conectado</Button><Button variant="danger" disabled={busy} onClick={() => { removal.current?.close(); void act(() => del<Status>("/api/time/calendar/connection")); }}>Desconectar o Google</Button></div></div>
    </dialog>
  </section>;
}
