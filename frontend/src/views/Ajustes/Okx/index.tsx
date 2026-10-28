import { useEffect, useRef, useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { del, postJson, putJson, request, ApiError } from "../../../api/client";
import type { components } from "../../../api/types";
import Button from "../../../components/Button";
import { Icon } from "../../../app/Icons";
import { lastRead } from "../Integracoes";
import "./Okx.css";

type Status = components["schemas"]["SyncResult"];
type Account = components["schemas"]["AccountOut"];
type Job = components["schemas"]["JobOut"];
const queryKey = ["okx"];
const errors: Record<string, string> = {
  okx_permission: "a chave da OKX tem permissão demais; crie outra só de leitura",
  okx_region: "não disponível na sua região",
};
const warnings: Record<string, string> = {
  okx_valuation_difference: "A soma da carteira difere mais de 2% da avaliação da OKX. Confira os saldos.",
  okx_valuation_incomplete: "Falta cotação para conferir a soma com a avaliação da OKX.",
  okx_price_missing: "Há moeda sem cotação. O valor aparece como sem dado.",
  okx_csv_needed: "A última atualização foi há mais de 60 dias. Importe um CSV novo para completar o histórico.",
};

export default function Okx() {
  const client = useQueryClient();
  const query = useQuery({ queryKey, queryFn: () => request<Status>("/api/okx") });
  const accounts = useQuery({ queryKey: ["okx-accounts"], queryFn: () => request<Account[]>("/api/money/accounts") });
  const choices = accounts.data?.filter(item => item.kind === "investimento" && item.custodian === "OKX" && !item.archived_at) ?? [];
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [jobId, setJobId] = useState<number>();
  const section = useRef<HTMLElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const dialogTitle = useRef<HTMLHeadingElement>(null);
  const disconnectButton = useRef<HTMLButtonElement>(null);
  const focusAfterSave = useRef(false);
  const job = useQuery({ queryKey: ["okx-job", jobId], queryFn: () => request<Job>(`/api/jobs/${jobId}`), enabled: jobId !== undefined, refetchInterval: data => data.state.data && ["succeeded", "failed", "cancelled"].includes(data.state.data.status) ? false : 1000 });
  useEffect(() => {
    if (!job.data || !["succeeded", "failed", "cancelled"].includes(job.data.status)) return;
    setJobId(undefined);
    if (job.data.status !== "succeeded") setError("Não foi possível atualizar a OKX. Tente de novo.");
    void client.invalidateQueries({ queryKey });
    void client.invalidateQueries({ queryKey: ["settings"] });
  }, [job.data, client]);
  const data = query.data;
  const working = busy || jobId !== undefined;
  const cleanupPending = !data?.enabled && data?.error_code === "okx_vault_cleanup";
  useEffect(() => {
    if (busy || !focusAfterSave.current) return;
    focusAfterSave.current = false;
    section.current?.querySelector<HTMLElement>(data?.enabled ? '[data-okx-refresh]' : cleanupPending ? '[data-okx-cleanup]' : 'select,input[name="api_key"]')?.focus();
  }, [busy, data?.enabled, cleanupPending]);
  async function connect(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (working) return;
    const form = event.currentTarget;
    const fields = new FormData(form);
    const credentials = { api_key: String(fields.get("api_key")), secret_key: String(fields.get("secret_key")), passphrase: String(fields.get("passphrase")), ...(fields.get("account_id") ? { account_id: Number(fields.get("account_id")) } : {}) };
    setBusy(true); setError(undefined);
    try {
      // Credenciais não passam pelo cache de mutations nem por armazenamento do navegador.
      const response = await putJson<Status>("/api/okx/credentials", credentials);
      form.reset();
      focusAfterSave.current = true;
      client.setQueryData(queryKey, response);
      await client.invalidateQueries({ queryKey: ["settings"] });
    } catch (failure) {
      form.reset();
      setError(failure instanceof ApiError ? failure.message : "Não foi possível conectar a OKX. Tente de novo.");
    } finally { setBusy(false); }
  }
  async function refresh() {
    if (working) return;
    setBusy(true); setError(undefined);
    try { setJobId((await postJson<{ job_id: number }>("/api/okx/sync")).job_id); }
    catch { setError("Não foi possível atualizar a OKX. Tente de novo."); }
    finally { setBusy(false); }
  }
  async function disconnect() {
    if (working) return;
    dialog.current?.close();
    setBusy(true); setError(undefined);
    try {
      client.setQueryData(queryKey, await del<Status>("/api/okx/credentials"));
    } catch (failure) {
      setError(failure instanceof ApiError ? failure.message : "Não foi possível desconectar a OKX. Tente de novo.");
    } finally {
      await Promise.all([client.invalidateQueries({ queryKey }), client.invalidateQueries({ queryKey: ["settings"] })]);
      focusAfterSave.current = true;
      setBusy(false);
    }
  }
  const firstRead = data?.enabled && !data.last_success_at && !data.error_code;
  const stale = !firstRead && (data?.status === "atrasada" || data?.status === "erro");
  const last = data?.last_success_at ? lastRead(data.last_success_at) : "Nenhuma leitura registrada";
  return <section ref={section} id="okx" className="ajustes__section" aria-labelledby="okx-title">
    <h2 id="okx-title">OKX</h2>
    <p>Saldos de trading, funding e Earn, com atualização diária. Só leitura.</p>
    {!data && !query.isError && <p role="status">Carregando OKX…</p>}
    {query.isError && <><p role="alert">{data ? "Os dados da OKX podem estar desatualizados." : "Não foi possível carregar a OKX."}</p><Button disabled={query.isFetching} onClick={() => void query.refetch()}>Tentar de novo</Button></>}
    {data && <>
      <p className="ajustes__state"><Icon name={stale ? "i-erro" : "i-ajustes"} />{!data.enabled ? "OKX desconectada" : firstRead ? "Conectada, só leitura. A primeira busca sai em instantes." : data.status === "ok" ? "Conectada, só leitura" : data.last_success_at ? `${last.replace("Última leitura em", "Sem atualização desde")}.` : "Nenhuma leitura registrada"}</p>
      {data.last_success_at && !stale && <p className="muted">{last}</p>}
      {data.error_code && <p role="alert">{cleanupPending ? "A OKX foi desligada, mas não foi possível remover a chave do cofre. Tente de novo." : errors[data.error_code] ?? "Não foi possível atualizar a OKX. A última leitura continua guardada."}</p>}
      {data.warnings.map(code => warnings[code] && <p key={code}>{warnings[code]}</p>)}
      {data.enabled ? <div className="okx__actions"><Button data-okx-refresh variant="primary" disabled={working} onClick={() => void refresh()}>Atualizar agora</Button><Button ref={disconnectButton} variant="secondary" disabled={working} onClick={() => { dialog.current?.showModal(); dialogTitle.current?.focus(); }}>Desconectar</Button></div> : cleanupPending ? <Button data-okx-cleanup disabled={working} onClick={() => void disconnect()}>Tentar limpar de novo</Button> : <form className="ajustes__form okx__form" onSubmit={event => void connect(event)} autoComplete="off">
        {choices.length > 1 && <label className="okx__accounts">Conta da OKX<select name="account_id" required defaultValue=""><option value="">Escolha a conta</option>{choices.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>}
        <label>Chave da API<input type="password" name="api_key" required maxLength={512} autoComplete="new-password" disabled={busy} /></label>
        <label>Segredo da API<input type="password" name="secret_key" required maxLength={512} autoComplete="new-password" disabled={busy} /></label>
        <label>Passphrase<input type="password" name="passphrase" required maxLength={512} autoComplete="new-password" disabled={busy} /></label>
        <Button type="submit" disabled={working || accounts.isPending || accounts.isError}>Conectar OKX</Button>
        {accounts.isError && <p role="alert">Não foi possível carregar as contas. <Button onClick={() => void accounts.refetch()}>Tentar de novo</Button></p>}
      </form>}
    </>}
    {working && <p role="status">{jobId !== undefined ? "Atualizando OKX…" : "Salvando…"}</p>}
    {job.isError && jobId !== undefined && <p role="alert">Não foi possível acompanhar a atualização. <Button onClick={() => void job.refetch()}>Tentar de novo</Button></p>}
    {error && <p role="alert">{error}</p>}
    <dialog ref={dialog} className="okx__dialog" aria-labelledby="okx-disconnect-title" aria-describedby="okx-disconnect-description" onClose={() => disconnectButton.current?.focus()}>
      <div className="okx__confirmation">
        <h3 id="okx-disconnect-title" ref={dialogTitle} tabIndex={-1}>Desconectar a OKX?</h3>
        <p id="okx-disconnect-description">A chave sai do cofre deste PC; o histórico continua.</p>
        <div className="okx__actions"><Button onClick={() => dialog.current?.close()}>Cancelar</Button><Button variant="danger" disabled={working} onClick={() => void disconnect()}>Desconectar</Button></div>
      </div>
    </dialog>
    <p className="muted">A chave, o segredo e a passphrase ficam no cofre do Windows. Depois de conectar, apague as linhas da OKX do .env. Se deixar de usar o app, apague a chave na OKX.</p>
  </section>;
}
