import { useRef, useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiError, del, postJson, putJson, request } from "../../../api/client";
import type { components } from "../../../api/types";
import { Icon } from "../../../app/Icons";
import Button, { ButtonLink } from "../../../components/Button";
import { useAccounts } from "../../Dinheiro/api";
import { money, shortDate } from "../../Dinheiro/model";
import { date, lastRead } from "../Integracoes";
import "./Pluggy.css";

type State = components["schemas"]["PluggyOut"];
type SyncResult = components["schemas"]["SyncOut"];
const key = ["pluggy"];

export function PluggyCard() {
  return <article id="integration-pluggy" className="ajustes__integration">
    <h3>Meu Pluggy</h3><a className="button button--secondary" href="#pluggy">Abrir ajustes do Meu Pluggy</a>
  </article>;
}

export default function Pluggy() {
  const query = useQuery({ queryKey: key, queryFn: () => request<State>("/api/pluggy") });
  const cache = useQueryClient();
  const accounts = useAccounts();
  const data = query.data;
  const secret = useRef<HTMLInputElement>(null);
  const clientId = useRef<HTMLInputElement>(null);
  const busyRef = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [confirmDelete, setConfirmDelete] = useState<number | null>(null);
  const [confirmRemove, setConfirmRemove] = useState<string | null>(null);

  async function run(action: () => Promise<State>, success = "") {
    if (busyRef.current) return;
    busyRef.current = true; setBusy(true); setError(""); setMessage("");
    try {
      const next = await action();
      cache.setQueryData(key, next); setMessage(success);
      await cache.invalidateQueries({ queryKey: ["settings"] });
    } catch (failure) {
      setError(failure instanceof ApiError ? failure.message : "Não foi possível atualizar o Meu Pluggy. Tente de novo.");
    } finally { busyRef.current = false; setBusy(false); }
  }

  function saveCredentials(event: FormEvent) {
    event.preventDefault();
    if (!data || busyRef.current) return;
    if (!clientId.current?.value.trim() || !secret.current?.value) {
      setError("Confira o Client ID e o Client Secret no Dashboard.");
      (clientId.current?.value.trim() ? secret.current : clientId.current)?.focus(); return;
    }
    const client_id = clientId.current.value.trim();
    const client_secret = secret.current.value;
    // O segredo fica no campo e nesta chamada, fora do cache de consultas e mutações.
    void run(async () => {
      const next = await putJson<State>("/api/pluggy/credentials", { client_id, client_secret, expected_revision: data.revision });
      if (secret.current) secret.current.value = "";
      return next;
    }, "Credenciais salvas.");
  }

  function addBank(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    const item_id = String(values.get("item_id") ?? "").trim();
    const label = String(values.get("label") ?? "").trim();
    if (!item_id || !label) { setError("Confira o banco e o código da conexão no Dashboard."); form.querySelector<HTMLInputElement>(!label ? "[name=label]" : "[name=item_id]")?.focus(); return; }
    void run(async () => { const next = await postJson<State>("/api/pluggy/items", { item_id, label }); form.reset(); return next; });
  }

  return <section id="pluggy" className="ajustes__section pluggy" aria-labelledby="pluggy-title">
    <h2 id="pluggy-title">Meu Pluggy</h2>
    <p>Fonte opcional. Os arquivos continuam disponíveis.</p>
    <p className="muted">Configure até 5 bancos nos primeiros 15 dias.</p>
    {!data && !query.isError && <p role="status">Carregando Meu Pluggy…</p>}
    {query.isError && <><p role="alert">{data ? "Os dados do Meu Pluggy podem estar desatualizados." : "Não foi possível carregar o Meu Pluggy"}</p><Button onClick={() => void query.refetch()} disabled={query.isFetching}>Tentar de novo</Button></>}
    {data && <>
      <p className="ajustes__state" role="status"><Icon name="i-ajustes" />{data.enabled ? "Meu Pluggy ligado" : "Meu Pluggy desligado"}</p>
      <form className="ajustes__form" onSubmit={saveCredentials} noValidate>
        <label className="pluggy__field">Client ID<input ref={clientId} defaultValue={data.client_id} autoComplete="off" required maxLength={200} /></label>
        <label className="pluggy__field">Client Secret<input ref={secret} type="password" autoComplete="new-password" required maxLength={2000} /></label>
        <Button type="submit" disabled={busy || query.isFetching}>Salvar credenciais</Button>
      </form>
      {data.enabled && <>
        <form className="ajustes__form" onSubmit={addBank} noValidate>
          <label className="pluggy__field">Banco<input name="label" required maxLength={100} /></label>
          <label className="pluggy__field">Código da conexão (Item ID)<input name="item_id" required maxLength={200} autoComplete="off" /></label>
          <Button type="submit" disabled={busy || data.items.length >= 5}>Adicionar banco</Button>
        </form>
        {data.items.map(item => <article key={item.item_id} className="ajustes__integration" aria-label={item.label}>
          <h3>{item.label}</h3>
          <p className="ajustes__state"><Icon name={item.status === "ok" ? "i-ajustes" : "i-erro"} />{item.status === "ok" ? "Leitura concluída" : item.status === "atrasada" ? "Leitura atrasada" : item.status === "erro" ? "Não foi possível atualizar" : "Entre de novo para atualizar"}</p>
          <p>{lastRead(item.last_success_at)}</p>
          {item.bank_updated_at && <p className="muted">{item.label}: última atualização no Meu Pluggy em {date(item.bank_updated_at)}.</p>}
          {item.consent_expires_at && <p>O consentimento do {item.label} vence em {date(item.consent_expires_at)}. Renove pelo Meu Pluggy.</p>}
          {item.status === "precisa_entrar" && <a className="button button--secondary" href="https://meu.pluggy.ai" target="_blank" rel="noreferrer">Reconectar o {item.label} no Meu Pluggy</a>}
          {item.error_code === "pluggy_item_removed" && <p>O {item.label} não está mais ligado ao TomorrowPath. Para voltar, copie o novo Item ID no Dashboard.</p>}
          <Button disabled={busy} onClick={() => setConfirmRemove(item.item_id)}>Remover conexão</Button>
          {confirmRemove === item.item_id && <div><p>Remover esta conexão? Os lançamentos continuam aqui.</p><div className="pluggy__actions"><Button variant="danger" disabled={busy} onClick={() => void run(async () => { const next = await del<State>(`/api/pluggy/items/${encodeURIComponent(item.item_id)}`); setConfirmRemove(null); return next; })}>Remover conexão</Button><Button onClick={() => setConfirmRemove(null)}>Manter</Button></div></div>}
          {item.accounts.map(account => <form key={account.external_id} className="ajustes__form" onSubmit={event => {
            event.preventDefault(); const value = new FormData(event.currentTarget).get("account_id");
            if (value) void run(() => putJson<State>(`/api/pluggy/accounts/${encodeURIComponent(account.external_id)}`, { account_id: Number(value) }));
          }}>
            <label className="pluggy__field">{account.name} · Conta do TomorrowPath<select name="account_id" defaultValue={account.account_id ?? ""} disabled={busy || accounts.isPending || account.account_id !== null} required>
              <option value="">Escolha uma conta</option>
              {(accounts.data ?? []).filter(local => !local.archived_at && local.currency === "BRL" && local.kind === (account.type === "CREDIT" ? "cartao" : "corrente")).map(local => <option key={local.id} value={local.id}>{local.name}</option>)}
            </select></label>
            {account.account_id === null && <Button type="submit" disabled={busy || accounts.isPending}>Ligar conta</Button>}
          </form>)}
        </article>)}
        {accounts.isError && <p role="alert">Não foi possível carregar as contas. Atualize os ajustes para tentar de novo.</p>}
        <div className="pluggy__actions">
          <Button disabled={busy || !data.items.some(item => item.accounts.some(account => account.account_id !== null)) || data.batch_ids.length > 0} onClick={() => void run(async () => (await postJson<SyncResult>("/api/pluggy/sync", { force: true })).state)}>Atualizar pelo Meu Pluggy</Button>
          <Button disabled={busy} onClick={() => void run(() => postJson<State>("/api/pluggy/disconnect"))}>Desligar Meu Pluggy</Button>
        </div>
      </>}
      {data.batch_ids.length > 0 && <div><p>{data.pending_count} lançamentos esperando revisão</p><ButtonLink to="/dinheiro/importar">Revisar</ButtonLink></div>}
      {data.missing.map(item => <article key={item.transaction_id} className="ajustes__integration">
        <h3>Não aparece mais no banco</h3>
        <p>{shortDate(item.posted_on)} · {item.description} · {money(item.amount_cents)}</p>
        <div className="pluggy__actions">
          <Button disabled={busy} onClick={() => void run(() => postJson<State>(`/api/pluggy/missing/${item.transaction_id}`, { action: "keep", expected_revision: item.revision }))}>Manter</Button>
          <Button disabled={busy} onClick={() => setConfirmDelete(item.transaction_id)}>Apagar</Button>
        </div>
        {confirmDelete === item.transaction_id && <div><p>Apagar este lançamento?</p><div className="pluggy__actions"><Button variant="danger" disabled={busy} onClick={() => void run(async () => { const next = await postJson<State>(`/api/pluggy/missing/${item.transaction_id}`, { action: "delete", expected_revision: item.revision }); setConfirmDelete(null); return next; })}>Apagar lançamento</Button><Button onClick={() => setConfirmDelete(null)}>Manter lançamento</Button></div></div>}
      </article>)}
    </>}
    {message && <p role="status">{message}</p>}
    {error && <p role="alert">{error}</p>}
  </section>;
}
