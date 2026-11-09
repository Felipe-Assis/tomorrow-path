import { useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiError, del, postJson, putJson, request } from "../../../api/client";
import type { components } from "../../../api/types";
import { Icon } from "../../../app/Icons";
import { currentMonth } from "../../../app/month";
import Button, { ButtonLink } from "../../../components/Button";
import { useAccounts } from "../../Dinheiro/api";
import { money, plural, shortDate } from "../../Dinheiro/model";
import { date } from "../Integracoes";
import "./Pluggy.css";

type State = components["schemas"]["PluggyOut"];
type Item = State["items"][number];
type SyncResult = components["schemas"]["SyncOut"];
const key = ["pluggy"];
const queryFn = () => request<State>("/api/pluggy");

function bankState(item: Item) {
  const at = item.bank_updated_at ?? item.last_success_at;
  if (item.status !== "ok") return at ? `Sem atualizar desde ${date(at)}` : "Sem atualização registrada";
  if (!at) return "Leitura concluída";
  const time = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit" }).format(new Date(at));
  return `Atualizado em ${date(at)} às ${time}`;
}

export function PluggyCard() {
  const query = useQuery({ queryKey: key, queryFn });
  const data = query.data;
  const stopped = data?.items.find(item => item.status !== "ok");
  const summary = !data ? "Carregando Meu Pluggy…" : !data.enabled ? "Desligado" : stopped ? `${stopped.label} ${bankState(stopped).toLocaleLowerCase("pt-BR")}` : data.items.length ? data.items.map(item => `${item.label} ${bankState(item).toLocaleLowerCase("pt-BR")}`).join(" · ") : "Nenhum banco ligado";
  return <article id="integration-pluggy" className="ajustes__integration" aria-labelledby="title-pluggy">
    <h3 id="title-pluggy">Meu Pluggy</h3>
    <p className={`ajustes__state pluggy__state pluggy__state--${stopped || query.isError ? "attention" : data?.enabled ? "done" : "neutral"}`}><Icon name={stopped || query.isError ? "i-atencao" : data?.enabled ? "i-concluido" : "i-banco"} />{query.isError ? "Não foi possível atualizar o estado. Abra os ajustes do Meu Pluggy." : summary}</p>
    <ButtonLink to="/ajustes/pluggy">Abrir ajustes do Meu Pluggy</ButtonLink>
  </article>;
}

export default function Pluggy() {
  const query = useQuery({ queryKey: key, queryFn });
  const cache = useQueryClient();
  const accounts = useAccounts();
  const data = query.data;
  const secret = useRef<HTMLInputElement>(null);
  const clientId = useRef<HTMLInputElement>(null);
  const busyRef = useRef(false);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ scope: string; error?: string; message?: string } | null>(null);
  const [invalidFields, setInvalidFields] = useState<string[]>([]);
  const [confirmDelete, setConfirmDelete] = useState<number | null>(null);
  const [confirmRemove, setConfirmRemove] = useState<string | null>(null);
  const [confirmDisconnect, setConfirmDisconnect] = useState(false);
  const [focusId, setFocusId] = useState<string | null>(null);
  useLayoutEffect(() => {
    if (!focusId || busy) return;
    document.getElementById(focusId)?.focus();
    setFocusId(null);
  }, [focusId, busy, data]);

  function feedbackFor(scope: string) {
    if (feedback?.scope !== scope) return null;
    return feedback.error ? <p id={`pluggy-${scope}-error`} className="field__error" role="alert">{feedback.error}</p> : feedback.message ? <p role="status">{feedback.message}</p> : null;
  }

  async function run(scope: string, action: () => Promise<State>, success = "") {
    if (busyRef.current) return;
    busyRef.current = true; setBusy(true); setFeedback(null); setInvalidFields([]);
    try {
      const next = await action();
      cache.setQueryData(key, next); setFeedback({ scope, message: success });
      await cache.invalidateQueries({ queryKey: ["settings"] });
    } catch (failure) {
      setFeedback({ scope, error: failure instanceof ApiError ? failure.message : "Não foi possível atualizar o Meu Pluggy. Tente de novo." });
    } finally { busyRef.current = false; setBusy(false); }
  }

  function saveCredentials(event: FormEvent) {
    event.preventDefault();
    if (!data || busyRef.current) return;
    const invalid = [!clientId.current?.value.trim() ? "client" : "", !secret.current?.value ? "secret" : ""].filter(Boolean);
    if (invalid.length) {
      setInvalidFields(invalid); setFeedback({ scope: "credentials", error: "Confira o Client ID e o Client Secret no Dashboard." });
      (invalid[0] === "client" ? clientId.current : secret.current)?.focus(); return;
    }
    const client_id = clientId.current!.value.trim();
    const client_secret = secret.current!.value;
    // O segredo fica no campo e nesta chamada, fora do cache de consultas e mutações.
    void run("credentials", async () => {
      const next = await putJson<State>("/api/pluggy/credentials", { client_id, client_secret, expected_revision: data.revision });
      if (secret.current) secret.current.value = "";
      return next;
    }, "Credenciais salvas.");
  }

  function addBank(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busyRef.current) return;
    const form = event.currentTarget;
    const values = new FormData(form);
    const item_id = String(values.get("item_id") ?? "").trim();
    const label = String(values.get("label") ?? "").trim();
    const invalid = [!label ? "label" : "", !item_id ? "item_id" : ""].filter(Boolean);
    if (invalid.length) {
      setInvalidFields(invalid); setFeedback({ scope: "add", error: "Confira o banco e o código da conexão no Dashboard." });
      form.querySelector<HTMLInputElement>(`[name=${invalid[0]}]`)?.focus(); return;
    }
    void run("add", async () => { const next = await postJson<State>("/api/pluggy/items", { item_id, label }); form.reset(); return next; });
  }

  return <section id="pluggy" className="ajustes__section pluggy" aria-labelledby="pluggy-title">
    <h2 id="pluggy-title" tabIndex={-1}>Meu Pluggy</h2>
    <p>Fonte opcional. Os arquivos continuam disponíveis.</p>
    <p className="muted">Configure até 5 bancos nos primeiros 15 dias.</p>
    {!data && !query.isError && <p role="status">Carregando Meu Pluggy…</p>}
    {query.isError && <><p role="alert">{data ? "Os dados do Meu Pluggy podem estar desatualizados." : "Não foi possível carregar o Meu Pluggy"}</p><Button onClick={() => void query.refetch()} disabled={query.isFetching}>Tentar de novo</Button></>}
    {data && <>
      <p className={`ajustes__state pluggy__state pluggy__state--${data.enabled ? "done" : "neutral"}`}><Icon name={data.enabled ? "i-concluido" : "i-banco"} />{data.enabled ? "Meu Pluggy ligado" : "Meu Pluggy desligado"}</p>
      <dl className="pluggy__facts"><dt>Conexões</dt><dd>{data.items.length} de 5 bancos</dd>{data.enabled && <><dt>Client Secret</dt><dd>Guardado no cofre do Windows</dd></>}</dl>
      <form className="ajustes__form" onSubmit={saveCredentials} noValidate>
        <label className="pluggy__field" htmlFor="pluggy-client-id">Client ID</label>
        <input id="pluggy-client-id" ref={clientId} defaultValue={data.client_id} autoComplete="off" required maxLength={200} aria-invalid={invalidFields.includes("client")} aria-describedby={invalidFields.includes("client") ? "pluggy-credentials-error" : undefined} />
        <label className="pluggy__field" htmlFor="pluggy-secret">Client Secret</label>
        <input id="pluggy-secret" ref={secret} type="password" autoComplete="new-password" required maxLength={2000} aria-invalid={invalidFields.includes("secret")} aria-describedby={invalidFields.includes("secret") ? "pluggy-credentials-error" : data.enabled ? "pluggy-secret-help" : undefined} />
        {data.enabled && <p id="pluggy-secret-help" className="muted">Para trocar o Client ID, cole o Client Secret de novo.</p>}
        {feedbackFor("credentials")}
        <Button type="submit" disabled={busy || query.isFetching}>Salvar credenciais</Button>
      </form>
      {data.enabled && <>
        <form className="ajustes__form" onSubmit={addBank} noValidate>
          <label className="pluggy__field" htmlFor="pluggy-bank">Banco</label><input id="pluggy-bank" name="label" required maxLength={100} aria-invalid={invalidFields.includes("label")} aria-describedby={invalidFields.includes("label") ? "pluggy-add-error" : undefined} />
          <label className="pluggy__field" htmlFor="pluggy-item">Código da conexão (Item ID)</label><input id="pluggy-item" name="item_id" required maxLength={200} autoComplete="off" aria-invalid={invalidFields.includes("item_id")} aria-describedby={invalidFields.includes("item_id") ? "pluggy-add-error" : undefined} />
          {feedbackFor("add")}
          <Button type="submit" disabled={busy || data.items.length >= 5} aria-describedby={data.items.length >= 5 ? "pluggy-limit" : undefined}>Adicionar banco</Button>
          {data.items.length >= 5 && <p id="pluggy-limit">O limite de 5 bancos foi atingido. Remova uma conexão para adicionar outro.</p>}
        </form>
        {data.items.map((item, index) => <article key={item.item_id} className="ajustes__integration" aria-label={item.label}>
          <h3>{item.label}</h3>
          <p className={`ajustes__state pluggy__state pluggy__state--${item.status === "ok" ? "done" : "attention"}`}><Icon name={item.status === "ok" ? "i-concluido" : "i-atencao"} />{bankState(item)}</p>
          {item.status !== "ok" && <p className="notice notice--attention"><Icon name="i-atencao" /><span>{item.bank_updated_at ? `O ${item.label} parou de atualizar em ${date(item.bank_updated_at)}. ` : `O ${item.label} está sem atualização. `}{item.status === "precisa_entrar" ? "Abra o Meu Pluggy e entre de novo no banco. " : "Tente atualizar de novo pelo Meu Pluggy. "}{item.bank_updated_at ? `Os lançamentos até ${date(item.bank_updated_at)} continuam aqui.` : "Os lançamentos continuam aqui."}</span></p>}
          {item.consent_expires_at && <p>O consentimento do {item.label} vence em {date(item.consent_expires_at)}. Renove pelo Meu Pluggy.</p>}
          {item.status === "precisa_entrar" && <a className="button button--secondary" href="https://meu.pluggy.ai" target="_blank" rel="noopener noreferrer">Reconectar o {item.label} no Meu Pluggy<span className="visually-hidden"> (abre em outra aba)</span></a>}
          {item.error_code === "pluggy_item_removed" && <p>O {item.label} não está mais ligado ao TomorrowPath. Para voltar, copie o novo Item ID no Dashboard.</p>}
          <Button id={`pluggy-remove-${item.item_id}`} disabled={busy} onClick={() => setConfirmRemove(item.item_id)}>Remover conexão</Button>
          {confirmRemove === item.item_id && <div><p>Remover esta conexão? Os lançamentos continuam aqui.</p><div className="pluggy__actions"><Button variant="danger" disabled={busy} onClick={() => void run(`bank-${item.item_id}`, async () => {
            const next = await del<State>(`/api/pluggy/items/${encodeURIComponent(item.item_id)}`);
            setConfirmRemove(null); const target = next.items[index] ?? next.items[0]; setFocusId(target ? `pluggy-remove-${target.item_id}` : "pluggy-title"); return next;
          })}>Sim, remover</Button><Button disabled={busy} onClick={() => { setConfirmRemove(null); setFocusId(`pluggy-remove-${item.item_id}`); }}>Manter</Button></div></div>}
          {item.accounts.map(account => <form key={account.external_id} className="ajustes__form" onSubmit={event => {
            event.preventDefault(); const value = new FormData(event.currentTarget).get("account_id");
            if (value) void run(`bank-${item.item_id}`, () => putJson<State>(`/api/pluggy/accounts/${encodeURIComponent(account.external_id)}`, { account_id: Number(value) }));
          }}>
            <label className="pluggy__field">{account.name} · Conta do TomorrowPath<select name="account_id" defaultValue={account.account_id ?? ""} disabled={busy || accounts.isPending || account.account_id !== null} required>
              <option value="">Escolha uma conta</option>
              {(accounts.data ?? []).filter(local => !local.archived_at && local.currency === "BRL" && local.kind === (account.type === "CREDIT" ? "cartao" : "corrente")).map(local => <option key={local.id} value={local.id}>{local.name}</option>)}
            </select></label>
            {account.account_id === null && <Button type="submit" disabled={busy || accounts.isPending}>Ligar conta</Button>}
          </form>)}
          {feedbackFor(`bank-${item.item_id}`)}
        </article>)}
        {accounts.isError && <p role="alert">Não foi possível carregar as contas. Atualize os ajustes para tentar de novo.</p>}
        <div className="pluggy__actions">
          <Button disabled={busy || !data.items.some(item => item.accounts.some(account => account.account_id !== null)) || data.batch_ids.length > 0} onClick={() => void run("sync", async () => (await postJson<SyncResult>("/api/pluggy/sync", { force: true })).state)}>Atualizar pelo Meu Pluggy</Button>
          {feedbackFor("sync")}
        </div>
      </>}
      {data.batch_ids.length > 0 && <div><p>{plural(data.pending_count, "lançamento esperando revisão", "lançamentos esperando revisão")}</p><ButtonLink to={`/mes/${currentMonth(new Date())}/importacao`}>Revisar</ButtonLink></div>}
      {data.missing.map((item, index) => <article key={item.transaction_id} className="ajustes__integration">
        <h3 id={`pluggy-missing-${item.transaction_id}`} tabIndex={-1}>Não aparece mais no banco</h3>
        <p>{shortDate(item.posted_on)} · {item.description} · {money(item.amount_cents)}</p>
        <div className="pluggy__actions">
          <Button disabled={busy} onClick={() => void run(`missing-${item.transaction_id}`, async () => {
            const next = await postJson<State>(`/api/pluggy/missing/${item.transaction_id}`, { action: "keep", expected_revision: item.revision });
            const target = next.missing[index] ?? next.missing[0]; setFocusId(target ? `pluggy-missing-${target.transaction_id}` : "pluggy-title"); return next;
          })}>Manter</Button>
          <Button id={`pluggy-delete-${item.transaction_id}`} disabled={busy} onClick={() => setConfirmDelete(item.transaction_id)}>Apagar</Button>
        </div>
        {confirmDelete === item.transaction_id && <div><p>Apagar este lançamento?</p><div className="pluggy__actions"><Button variant="danger" disabled={busy} onClick={() => void run(`missing-${item.transaction_id}`, async () => {
          const next = await postJson<State>(`/api/pluggy/missing/${item.transaction_id}`, { action: "delete", expected_revision: item.revision }); setConfirmDelete(null);
          const target = next.missing[index] ?? next.missing[0]; setFocusId(target ? `pluggy-missing-${target.transaction_id}` : "pluggy-title"); return next;
        })}>Apagar lançamento</Button><Button disabled={busy} onClick={() => { setConfirmDelete(null); setFocusId(`pluggy-delete-${item.transaction_id}`); }}>Manter lançamento</Button></div></div>}
        {feedbackFor(`missing-${item.transaction_id}`)}
      </article>)}
      {data.enabled && <div className="pluggy__disconnect">
        <Button id="pluggy-disconnect" disabled={busy} onClick={() => setConfirmDisconnect(true)}>Desligar Meu Pluggy</Button>
        {confirmDisconnect && <div><p>Desligar o Meu Pluggy? O segredo sai do cofre deste PC; os lançamentos continuam.</p><div className="pluggy__actions"><Button variant="danger" disabled={busy} onClick={() => void run("disconnect", async () => {
          const next = await postJson<State>("/api/pluggy/disconnect"); setConfirmDisconnect(false); setFocusId("pluggy-client-id"); return next;
        })}>Sim, desligar</Button><Button disabled={busy} onClick={() => { setConfirmDisconnect(false); setFocusId("pluggy-disconnect"); }}>Manter ligado</Button></div></div>}
        {feedbackFor("disconnect")}
      </div>}
    </>}
  </section>;
}
