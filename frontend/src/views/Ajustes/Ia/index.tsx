// Ajustes › IA (ADR-13 §2, §3, §8). Interruptor desligado por padrão, modelo com revisão, chave só no
// cofre e o registro do que saiu. A chave vai do campo direto para o PUT e o campo é limpo em sucesso e
// em erro; não entra em estado do React, cache de consultas nem armazenamento do navegador.
import { useId, useRef, useState, type FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { ApiError } from "../../../api/client";
import {
  aiSettingsKey, deleteAIKey, importAIKeyFromEnv, patchAISettings, putAIKey, useAIRequests, useAISettings, useRefreshAI, type AISettings,
} from "../../../api/ai";
import { Icon } from "../../../app/Icons";
import Button from "../../../components/Button";
import { FieldError, Sheet, SheetActions } from "../../Dinheiro/shared";
import { modelProblem, pageLabel, resultLabel, settingsError, tokens, when } from "./model";
import { usd } from "../../Mes/Importacao/Mapeamento/ia";
import "./Ia.css";

const PAGE = 10;

export default function Ia() {
  const settings = useAISettings();
  const client = useQueryClient();
  const refresh = useRefreshAI();
  const id = useId();
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const [error, setError] = useState<{ message: string; code: string }>();
  const [notice, setNotice] = useState<string>();
  const [modelDraft, setModelDraft] = useState<string | null>(null);
  const [modelError, setModelError] = useState<string>();
  const [keyError, setKeyError] = useState<string>();
  const [removing, setRemoving] = useState(false);
  const keyInput = useRef<HTMLInputElement>(null);
  const status = settings.error instanceof ApiError ? settings.error : null;
  const ai = settings.data;

  async function run(action: () => Promise<string | void>) {
    if (busyRef.current) return;
    busyRef.current = true; setBusy(true); setError(undefined); setNotice(undefined);
    try {
      const done = await action();
      if (done) setNotice(done);
    } catch (failure) {
      const code = failure instanceof ApiError ? failure.code : "network";
      setError({ code, message: settingsError(code, failure instanceof ApiError ? failure.message : "") });
      if (code === "revision_conflict") setModelDraft(null);
    } finally {
      await refresh();
      busyRef.current = false; setBusy(false);
    }
  }
  const store = (next: AISettings) => client.setQueryData(aiSettingsKey, next);

  function toggle(enabled: boolean) {
    if (!ai || ai.enabled === enabled) return;
    if (enabled && !ai.key_present) { setError({ code: "ia_sem_chave", message: settingsError("ia_sem_chave", "") }); return; }
    void run(async () => { store(await patchAISettings({ enabled, expected_revision: ai.revision })); return enabled ? "IA ligada. Cada pedido ainda pede a sua confirmação." : "IA desligada. Nada sai deste PC."; });
  }

  function saveModel(event: FormEvent) {
    event.preventDefault();
    if (!ai) return;
    const model = (modelDraft ?? ai.model).trim();
    const problem = modelProblem(model);
    setModelError(problem);
    if (problem) { document.getElementById(`${id}-model`)?.focus(); return; }
    if (model === ai.model) { setModelDraft(null); return; }
    void run(async () => { store(await patchAISettings({ model, expected_revision: ai.revision })); setModelDraft(null); return `Modelo trocado para ${model}.`; });
  }

  function saveKey(event: FormEvent) {
    event.preventDefault();
    const input = keyInput.current;
    if (!input) return;
    const key = input.value.trim();
    if (key.length < 20 || key.length > 512) {
      input.value = "";
      setKeyError("Cole a chave inteira da OpenAI, com 20 a 512 caracteres.");
      input.focus();
      return;
    }
    setKeyError(undefined);
    void run(async () => {
      try { await putAIKey(key); } finally { input.value = ""; }
      return "Chave guardada no cofre do Windows.";
    });
  }

  function importEnv() {
    void run(async () => (await importAIKeyFromEnv()).aviso);
  }

  function removeKey(close: () => void) {
    void run(async () => { await deleteAIKey(); close(); return "Chave removida do cofre. A IA ficou desligada."; });
  }

  return <section id="ia" className="ajustes__section ia" aria-labelledby={`${id}-title`} aria-busy={busy || undefined}>
    <h2 id={`${id}-title`}>IA (OpenAI)</h2>
    <p>Quando o app não reconhece uma planilha, a OpenAI pode sugerir como ler as colunas. Ela recebe até 30 linhas mascaradas: só datas e valores aparecem; o resto sai como o tipo da célula. Cada pedido mostra antes o texto exato e só sai com a sua confirmação.</p>
    {settings.isPending && <p role="status">Carregando os ajustes da IA…</p>}
    {status?.status === 404 && <p>Esta versão do app ainda não tem a sugestão por IA.</p>}
    {status?.code === "not_on_mobile" && <p>A IA se configura no PC.</p>}
    {settings.isError && status?.status !== 404 && status?.code !== "not_on_mobile" && <div className="ajustes__setting">
      <p role="alert">Não foi possível carregar os ajustes da IA.</p>
      <Button disabled={settings.isFetching} onClick={() => void settings.refetch()}>Tentar de novo</Button>
    </div>}
    {ai && <>
      <div className="ajustes__setting">
        <p className="ajustes__state"><Icon name="i-ajustes" />{ai.enabled ? "Ligada" : "Desligada"}</p>
        <div className="segmented" role="group" aria-label="Sugestão por IA">
          <button type="button" className="segmented__option" aria-pressed={!ai.enabled} aria-disabled={busy || undefined} onClick={() => { if (!busy) toggle(false); }}>Desligada</button>
          <button type="button" className="segmented__option" aria-pressed={ai.enabled} aria-disabled={busy || !ai.key_present || undefined} aria-describedby={`${id}-on-hint`} onClick={() => { if (!busy) toggle(true); }}>Ligada</button>
        </div>
        <p id={`${id}-on-hint`} className="muted ia__hint">{ai.key_present ? "Ligue só depois de rodar a avaliação (scripts/ai_eval_mapping.py) e ver 100% em data, valor e sinal." : "Para ligar, guarde antes a chave da OpenAI."}</p>
        <dl className="ia__facts">
          <div><dt>Destino</dt><dd>{ai.destino}</dd></div>
          <div><dt>Retenção</dt><dd>{ai.retencao}</dd></div>
        </dl>
      </div>

      <form className="ajustes__setting ajustes__form ia__model" onSubmit={saveModel} noValidate>
        <label htmlFor={`${id}-model`} className="ia__label">Modelo</label>
        <div className="ia__inline">
          <input id={`${id}-model`} value={modelDraft ?? ai.model} disabled={busy} autoComplete="off" spellCheck={false} maxLength={64}
            aria-invalid={Boolean(modelError) || undefined} aria-describedby={[`${id}-model-hint`, modelError ? `${id}-model-error` : ""].filter(Boolean).join(" ")}
            onChange={(event) => { setModelDraft(event.target.value); setModelError(undefined); }} />
          <Button type="submit" aria-disabled={busy || undefined}>Salvar modelo</Button>
        </div>
        <p id={`${id}-model-hint`} className="muted ia__hint">O custo estimado só aparece para modelos com preço conhecido pelo app.</p>
        <FieldError id={`${id}-model-error`} message={modelError} />
      </form>

      <div className="ajustes__setting ia__key">
        <h3 className="ia__label">Chave da OpenAI</h3>
        {ai.key_present ? <>
          <p className="ajustes__state"><Icon name="i-ajustes" />Guardada no cofre do Windows</p>
          <Button variant="secondary" aria-disabled={busy || undefined} onClick={() => { if (!busy) setRemoving(true); }}>Remover chave</Button>
        </> : <>
          <form className="ajustes__form" onSubmit={saveKey} autoComplete="off" noValidate>
            <label htmlFor={`${id}-key`}>Cole a chave</label>
            <input ref={keyInput} id={`${id}-key`} name="openai_key" type="password" autoComplete="new-password" spellCheck={false} maxLength={512} disabled={busy}
              aria-invalid={Boolean(keyError) || undefined} aria-describedby={[`${id}-key-hint`, keyError ? `${id}-key-error` : ""].filter(Boolean).join(" ")}
              onChange={() => setKeyError(undefined)} />
            <p id={`${id}-key-hint`} className="muted ia__hint">Vai direto para o cofre do Windows e não volta para a tela.</p>
            <FieldError id={`${id}-key-error`} message={keyError} />
            <Button type="submit" aria-disabled={busy || undefined}>Guardar no cofre</Button>
          </form>
          {ai.env_key_available && <div className="ia__env">
            <p>Há uma OPENAI_API_KEY no .env da raiz. O app lê só essa linha, guarda no cofre e depois pede para você apagá-la.</p>
            <Button aria-disabled={busy || undefined} onClick={() => { if (!busy) importEnv(); }}>Trazer do .env</Button>
          </div>}
        </>}
      </div>
    </>}
    {busy && <p role="status">Salvando…</p>}
    {notice && !busy && <p className="notice" role="status"><Icon name="i-ajustes" />{notice}</p>}
    {error && !removing && <ErrorNotice error={error} />}
    {ai && <Ledger />}
    {removing && <Sheet title="Remover a chave da OpenAI?" onClose={() => setRemoving(false)} busy={busy}>
      {(close) => <div className="sheet__body">
        <p>A chave sai do cofre deste PC e a IA fica desligada. O registro do que saiu continua.</p>
        {error && <ErrorNotice error={error} />}
        <SheetActions close={close} busy={busy}>
          <Button variant="danger" aria-disabled={busy || undefined} onClick={() => { if (!busy) removeKey(close); }}>Remover chave</Button>
        </SheetActions>
      </div>}
    </Sheet>}
  </section>;
}

function ErrorNotice({ error }: { error: { message: string; code: string } }) {
  return <p className="notice notice--attention" role="alert"><Icon name="i-atencao" /><span>{error.message} <span className="ia__code">{`Código: ${error.code}.`}</span></span></p>;
}

function Ledger() {
  const id = useId();
  const [offset, setOffset] = useState(0);
  const page = useAIRequests(PAGE, offset);
  const data = page.data;
  return <div className="ajustes__setting ia__ledger">
    <h3 id={`${id}-title`} className="ia__label">O que saiu deste PC</h3>
    <p className="muted ia__hint">Cada envio à OpenAI fica registrado aqui: quando, modelo, linhas, resultado, custo e o código de conferência do texto.</p>
    {page.isPending && <p role="status">Carregando o registro…</p>}
    {page.isError && <><p role="alert">Não foi possível carregar o registro.</p><Button onClick={() => void page.refetch()}>Tentar de novo</Button></>}
    {data && (data.items.length === 0 ? <p>{offset ? "Não há pedidos nesta página." : "Nada saiu deste PC até agora."}</p> : <>
      <div className="ia__table" role="region" aria-labelledby={`${id}-title`} tabIndex={0}>
        <table>
          <thead><tr><th scope="col">Quando</th><th scope="col">Modelo</th><th scope="col" className="num">Linhas</th><th scope="col">Resultado</th><th scope="col">Tokens</th><th scope="col" className="num">Custo</th><th scope="col">Conferência</th></tr></thead>
          <tbody>{data.items.map((item) => <tr key={item.id}>
            <td>{when(item.created_at)}</td>
            <td>{item.modelo}</td>
            <td className="num tabular-nums">{item.linhas}</td>
            <td>{item.resultado !== "ok" && <Icon name="i-atencao" />}{resultLabel(item)}</td>
            <td className="tabular-nums">{tokens(item)}</td>
            <td className="num tabular-nums">{item.custo_usd === null ? "—" : usd(item.custo_usd)}</td>
            <td><code>{`${item.payload_sha256.slice(0, 16)}…`}</code></td>
          </tr>)}</tbody>
        </table>
      </div>
      <div className="ia__pages">
        <p className="muted" aria-live="polite">{pageLabel(offset, data.items.length, data.total)}</p>
        <div className="ajustes__actions">
          <Button aria-disabled={offset === 0 || page.isFetching || undefined} onClick={() => { if (offset > 0 && !page.isFetching) setOffset(Math.max(0, offset - PAGE)); }}>Mais recentes</Button>
          <Button aria-disabled={offset + PAGE >= data.total || page.isFetching || undefined} onClick={() => { if (offset + PAGE < data.total && !page.isFetching) setOffset(offset + PAGE); }}>Mais antigos</Button>
        </div>
      </div>
    </>)}
  </div>;
}
