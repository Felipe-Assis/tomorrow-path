import { useEffect, useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { del, postJson, putJson, request, ApiError } from "../../../api/client";
import type { components } from "../../../api/types";
import Button from "../../../components/Button";
import { Icon } from "../../../app/Icons";
import { date } from "../Integracoes";
import "./LastFm.css";

type Status = components["schemas"]["LastFmStatus"];
type Job = components["schemas"]["JobOut"];
const queryKey = ["lastfm"];
const finished = ["succeeded", "failed", "cancelled"];

export default function LastFm() {
  const client = useQueryClient();
  const query = useQuery({ queryKey, queryFn: () => request<Status>("/api/lastfm") });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [jobId, setJobId] = useState<number>();
  const job = useQuery({ queryKey: ["lastfm-job", jobId], queryFn: () => request<Job>(`/api/jobs/${jobId}`), enabled: jobId !== undefined, refetchInterval: data => data.state.data && finished.includes(data.state.data.status) ? false : 1000 });
  useEffect(() => {
    if (!job.data || !finished.includes(job.data.status)) return;
    setJobId(undefined);
    void client.invalidateQueries({ queryKey });
    void client.invalidateQueries({ queryKey: ["ritual", "year"] });
  }, [job.data, client]);
  const data = query.data;
  const working = busy || jobId !== undefined;
  async function connect(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (working) return;
    const form = event.currentTarget;
    const fields = new FormData(form);
    setBusy(true); setError(undefined);
    try {
      // A chave não passa pelo cache de mutations nem por armazenamento do navegador.
      client.setQueryData(queryKey, await putJson<Status>("/api/lastfm/credentials", { username: String(fields.get("username")).trim(), api_key: String(fields.get("api_key")).trim() }));
      form.reset();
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
    setBusy(true); setError(undefined);
    try { client.setQueryData(queryKey, await del<Status>("/api/lastfm/credentials")); }
    catch (failure) { setError(failure instanceof ApiError ? failure.message : "Não foi possível desconectar o Last.fm. Tente de novo."); }
    finally {
      await Promise.all([client.invalidateQueries({ queryKey }), client.invalidateQueries({ queryKey: ["ritual", "year"] })]);
      setBusy(false);
    }
  }
  const stale = data?.status === "atrasada" || data?.status === "precisa_entrar";
  const since = data?.last_success_at ? `Sem atualização desde ${date(data.last_success_at)}.` : "Nenhuma leitura registrada.";
  return <section id="lastfm" className="ajustes__section" aria-labelledby="lastfm-title">
    <h2 id="lastfm-title">Last.fm</h2>
    <p>Mostra no Ano o que você mais ouviu. Só leitura, com a chave no cofre do Windows.</p>
    {!data && !query.isError && <p role="status">Carregando Last.fm…</p>}
    {query.isError && <><p role="alert">Não foi possível carregar o Last.fm.</p><Button disabled={query.isFetching} onClick={() => void query.refetch()}>Tentar de novo</Button></>}
    {data && <>
      <p className="ajustes__state"><Icon name={stale ? "i-erro" : "i-ajustes"} />{!data.enabled ? "Last.fm desconectado" : data.status === "ok" ? `Leitura concluída em ${date(data.last_success_at!)}` : stale ? since : "Conectado. A primeira leitura sai em instantes."}</p>
      {data.enabled && <p className="muted">Usuário: {data.username}</p>}
      {data.status === "precisa_entrar" && <p role="alert">O Last.fm recusou a chave. Desconecte e salve uma chave nova.</p>}
      {data.status === "atrasada" && data.error_code && <p role="status">Não foi possível atualizar. O último resumo continua guardado.</p>}
      {data.enabled ? <div className="lastfm__actions"><Button variant="primary" disabled={working} onClick={() => void refresh()}>Atualizar agora</Button><Button variant="secondary" disabled={working} onClick={() => void disconnect()}>Desconectar o Last.fm</Button></div> : <form className="ajustes__form" onSubmit={event => void connect(event)} autoComplete="off">
        <label htmlFor="lastfm-username">Usuário do Last.fm</label>
        <input id="lastfm-username" name="username" required minLength={2} maxLength={15} pattern="[A-Za-z0-9_\-]+" autoComplete="off" disabled={busy} />
        <label htmlFor="lastfm-key">Chave da API do Last.fm</label>
        <input id="lastfm-key" name="api_key" type="password" required maxLength={512} autoComplete="new-password" disabled={busy} />
        <Button type="submit" disabled={working}>Conectar o Last.fm</Button>
      </form>}
    </>}
    {working && <p role="status">{jobId !== undefined ? "Atualizando o Last.fm…" : "Salvando…"}</p>}
    {error && <p role="alert">{error}</p>}
  </section>;
}
