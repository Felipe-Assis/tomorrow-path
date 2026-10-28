import { useEffect, useRef, useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { del, postJson, putJson, request, ApiError } from "../../../api/client";
import type { components } from "../../../api/types";
import Button from "../../../components/Button";
import { Icon } from "../../../app/Icons";
import { lastRead } from "../Integracoes";
import "./LastFm.css";

type Status = components["schemas"]["LastFmStatus"];
type Job = components["schemas"]["JobOut"];
const queryKey = ["lastfm"];
const finished = ["succeeded", "failed", "cancelled"];
const messages = {
  username: "Use de 2 a 15 caracteres: letras, números, _ ou -. Confira o nome no seu perfil do Last.fm.",
  api_key: "Cole a chave da API do Last.fm.",
};
type Invalid = Partial<Record<keyof typeof messages, string>>;

export default function LastFm() {
  const client = useQueryClient();
  const query = useQuery({ queryKey, queryFn: () => request<Status>("/api/lastfm") });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [invalid, setInvalid] = useState<Invalid>({});
  const [jobId, setJobId] = useState<number>();
  const section = useRef<HTMLElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const dialogTitle = useRef<HTMLHeadingElement>(null);
  const disconnectButton = useRef<HTMLButtonElement>(null);
  const focusAfterSave = useRef(false);
  const job = useQuery({ queryKey: ["lastfm-job", jobId], queryFn: () => request<Job>(`/api/jobs/${jobId}`), enabled: jobId !== undefined, refetchInterval: data => data.state.data && finished.includes(data.state.data.status) ? false : 1000 });
  useEffect(() => {
    if (!job.data || !finished.includes(job.data.status)) return;
    setJobId(undefined);
    if (job.data.status !== "succeeded") setError("Não foi possível atualizar o Last.fm. Tente de novo.");
    void client.invalidateQueries({ queryKey });
    void client.invalidateQueries({ queryKey: ["ritual", "year"] });
  }, [job.data, client]);
  const data = query.data;
  const working = busy || jobId !== undefined;
  useEffect(() => {
    if (busy || !focusAfterSave.current) return;
    focusAfterSave.current = false;
    section.current?.querySelector<HTMLElement>(data?.enabled ? "[data-lastfm-refresh]" : 'input[name="username"]')?.focus();
  }, [busy, data?.enabled]);
  async function connect(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (working) return;
    const form = event.currentTarget;
    const fields = new FormData(form);
    const username = String(fields.get("username")).trim();
    const apiKey = String(fields.get("api_key")).trim();
    const problems: Invalid = {};
    if (!/^[A-Za-z0-9_-]{2,15}$/.test(username)) problems.username = messages.username;
    if (!apiKey) problems.api_key = messages.api_key;
    setInvalid(problems);
    if (problems.username || problems.api_key) {
      form.querySelector<HTMLElement>(problems.username ? 'input[name="username"]' : 'input[name="api_key"]')?.focus();
      return;
    }
    setBusy(true); setError(undefined);
    try {
      // A chave não passa pelo cache de mutations nem por armazenamento do navegador.
      const response = await putJson<Status>("/api/lastfm/credentials", { username, api_key: apiKey });
      form.reset();
      focusAfterSave.current = true;
      client.setQueryData(queryKey, response);
      setJobId((await postJson<{ job_id: number }>("/api/lastfm/sync")).job_id);
    } catch (failure) {
      form.reset();
      setError(failure instanceof ApiError ? failure.message : "Não foi possível conectar o Last.fm. Tente de novo.");
    } finally { setBusy(false); }
  }
  async function refresh() {
    if (working) return;
    setBusy(true); setError(undefined);
    try { setJobId((await postJson<{ job_id: number }>("/api/lastfm/sync")).job_id); }
    catch { setError("Não foi possível atualizar o Last.fm. Tente de novo."); }
    finally { setBusy(false); }
  }
  async function disconnect() {
    if (working) return;
    dialog.current?.close();
    setBusy(true); setError(undefined);
    try { client.setQueryData(queryKey, await del<Status>("/api/lastfm/credentials")); }
    catch (failure) { setError(failure instanceof ApiError ? failure.message : "Não foi possível desconectar o Last.fm. Tente de novo."); }
    finally {
      await Promise.all([client.invalidateQueries({ queryKey }), client.invalidateQueries({ queryKey: ["ritual", "year"] })]);
      focusAfterSave.current = true;
      setBusy(false);
    }
  }
  const firstRead = data?.enabled && !data.last_success_at && !data.error_code;
  const stale = !firstRead && (data?.status === "atrasada" || data?.status === "precisa_entrar");
  const rejected = data?.status === "precisa_entrar";
  const last = lastRead(data?.last_success_at ?? null);
  const state = !data?.enabled ? "Last.fm desconectado"
    : firstRead ? `Conectado como ${data.username}. A primeira leitura sai em instantes.`
    : stale && data.last_success_at ? `${last.replace("Última leitura em", "Sem atualização desde")}.`
    : `Conectado como ${data.username}`;
  const describedBy = (id: string, problem?: string) => problem ? `${id}-hint ${id}-error` : `${id}-hint`;
  return <section ref={section} id="lastfm" className="ajustes__section" aria-labelledby="lastfm-title">
    <h2 id="lastfm-title">Last.fm</h2>
    <p>Mostra no Ano o que você mais ouviu. Só leitura, com a chave no cofre do Windows.</p>
    {!data && !query.isError && <p role="status">Carregando Last.fm…</p>}
    {query.isError && <><p role="alert">Não foi possível carregar o Last.fm.</p><Button disabled={query.isFetching} onClick={() => void query.refetch()}>Tentar de novo</Button></>}
    {data && <>
      <p className="ajustes__state"><Icon name={stale ? "i-erro" : "i-ajustes"} />{state}</p>
      {data.enabled && data.last_success_at && !stale && <p className="muted">{last}</p>}
      {rejected && <p role="alert">O Last.fm recusou a chave. Desconecte e salve uma chave nova.</p>}
      {data.status === "atrasada" && data.error_code && <p role="status">{data.last_success_at ? "Não foi possível atualizar. O último resumo continua guardado." : "Não foi possível fazer a primeira leitura. Tente de novo mais tarde."}</p>}
      {data.enabled ? <div className="lastfm__actions">
        {!rejected && <Button data-lastfm-refresh variant="primary" aria-disabled={working || undefined} onClick={() => void refresh()}>Atualizar agora</Button>}
        <Button ref={disconnectButton} variant={rejected ? "primary" : "secondary"} disabled={working} onClick={() => { dialog.current?.showModal(); dialogTitle.current?.focus(); }}>Desconectar o Last.fm</Button>
      </div> : <form className="ajustes__form" onSubmit={event => void connect(event)} autoComplete="off" noValidate>
        <label htmlFor="lastfm-username">Usuário do Last.fm</label>
        <input id="lastfm-username" name="username" required maxLength={15} autoComplete="off" disabled={busy} aria-invalid={invalid.username ? true : undefined} aria-describedby={describedBy("lastfm-username", invalid.username)} />
        <p id="lastfm-username-hint" className="muted">O nome que aparece no seu perfil do Last.fm: letras, números, _ ou -.</p>
        {invalid.username && <p id="lastfm-username-error" role="alert">{invalid.username}</p>}
        <label htmlFor="lastfm-key">Chave da API do Last.fm</label>
        <input id="lastfm-key" name="api_key" type="password" required maxLength={512} autoComplete="new-password" disabled={busy} aria-invalid={invalid.api_key ? true : undefined} aria-describedby={describedBy("lastfm-key", invalid.api_key)} />
        <p id="lastfm-key-hint" className="muted">Crie a chave em last.fm/api/account/create, com a sua conta do Last.fm.</p>
        {invalid.api_key && <p id="lastfm-key-error" role="alert">{invalid.api_key}</p>}
        <Button type="submit" disabled={working}>Conectar o Last.fm</Button>
      </form>}
    </>}
    {working && <p role="status">{jobId !== undefined ? "Atualizando o Last.fm…" : "Salvando…"}</p>}
    {job.isError && jobId !== undefined && <p role="alert">Não foi possível acompanhar a atualização. <Button onClick={() => void job.refetch()}>Tentar de novo</Button></p>}
    {error && <p role="alert">{error}</p>}
    <dialog ref={dialog} className="lastfm__dialog" aria-labelledby="lastfm-disconnect-title" aria-describedby="lastfm-disconnect-description" onClose={() => disconnectButton.current?.focus()}>
      <div className="lastfm__confirmation">
        <h3 id="lastfm-disconnect-title" ref={dialogTitle} tabIndex={-1}>Desconectar o Last.fm?</h3>
        <p id="lastfm-disconnect-description">Os resumos guardados saem deste PC.</p>
        <div className="lastfm__actions"><Button onClick={() => dialog.current?.close()}>Manter conectado</Button><Button variant="danger" disabled={working} onClick={() => void disconnect()}>Desconectar o Last.fm</Button></div>
      </div>
    </dialog>
  </section>;
}
