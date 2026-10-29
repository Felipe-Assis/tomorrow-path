import { useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiError, postJson, request } from "../../../api/client";
import type { components } from "../../../api/types";
import Button from "../../../components/Button";
import { Icon } from "../../../app/Icons";

type Status = components["schemas"]["BlocksStatus"];
type Action = "enable" | "disable" | "read";

export function useBlocksStatus() {
  return useQuery({ queryKey: ["google", "blocks"], queryFn: () => request<Status>("/api/time/blocks/status") });
}

export default function GoogleBlocks({ connected }: { connected: boolean }) {
  const cache = useQueryClient();
  const query = useBlocksStatus();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [action, setAction] = useState<Action>("enable");
  const dialog = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLButtonElement | null>(null);
  const data = query.data;
  function open(kind: Action, button: HTMLButtonElement) {
    opener.current = button;
    setAction(kind);
    dialog.current?.showModal();
  }
  async function start() {
    if (busy) return;
    setBusy(true); setError("");
    try {
      const path = action === "read" ? "/api/time/calendar/connect" : `/api/time/blocks/${action}`;
      const result = await postJson<components["schemas"]["GoogleLogin"]>(path);
      window.location.assign(result.authorization_url);
    } catch (failure) {
      dialog.current?.close();
      setError(failure instanceof ApiError ? failure.message : "Não foi possível abrir o Google. Tente de novo.");
    } finally {
      await Promise.all([query.refetch(), cache.invalidateQueries({ queryKey: ["google", "status"] })]);
      setBusy(false);
    }
  }
  const leaving = action === "disable";
  const title = leaving ? "Desligar blocos de tempo" : action === "read" ? "Continuar só com leitura" : "Ligar blocos de tempo";
  return <div id="google-blocks" className="google__blocks">
    <h3>Blocos de tempo</h3>
    <p>Criar blocos de tempo na agenda TomorrowPath</p>
    {!connected ? <p>Conecte o Google Agenda para ligar os blocos de tempo.</p>
      : !data && !query.isError ? <p role="status">Carregando blocos de tempo…</p>
      : query.isError ? <><p role="alert">Não foi possível ler os ajustes dos blocos de tempo.</p><Button disabled={busy} onClick={() => void query.refetch()}>Tentar de novo</Button></>
      : data && <>
        <p><Icon name={data.enabled ? "i-concluido" : "i-circulo"} /> {data.enabled ? "Blocos de tempo ligados." : "Blocos de tempo desligados."}</p>
        {data.needs_read_consent && <p>Os blocos que já estão no Google continuam lá. Para continuar vendo a agenda aqui, entre de novo no Google, agora só com leitura.</p>}
        <div className="ajustes__actions">
          {data.needs_read_consent
            ? <Button disabled={busy} onClick={event => open("read", event.currentTarget)}>{data.revocation_pending ? "Tentar de novo" : "Continuar só com leitura"}</Button>
            : <Button disabled={busy} onClick={event => open(data.enabled ? "disable" : "enable", event.currentTarget)}>{data.enabled ? "Desligar blocos de tempo" : "Ligar blocos de tempo"}</Button>}
        </div>
      </>}
    {busy && <p role="status">Atualizando os blocos de tempo…</p>}
    {error && <p role="alert">{error}</p>}
    <dialog ref={dialog} className="sheet-dialog" aria-labelledby="google-blocks-title" onClose={() => opener.current?.focus()}>
      <div className="sheet google__dialog-body">
        <span className="sheet__handle" aria-hidden="true" />
        <h3 id="google-blocks-title" className="sheet__title">{title}</h3>
        {action === "enable" ? <>
          <p>O TomorrowPath cria uma agenda só para os seus blocos de tempo. Nenhuma outra agenda muda.</p>
          <p>Cria e edita eventos <strong>só na agenda TomorrowPath</strong>, que o próprio app cria.</p>
          <p>O Google vai pedir uma nova permissão para ligar os blocos de tempo. A leitura das outras agendas continua.</p>
        </> : <p>Os blocos que já estão no Google continuam lá. Para continuar vendo a agenda aqui, entre de novo no Google, agora só com leitura.</p>}
        <div className="sheet__actions">
          <Button disabled={busy} onClick={() => dialog.current?.close()}>{leaving ? "Manter ligado" : "Deixar para depois"}</Button>
          <Button variant="primary" disabled={busy} onClick={() => void start()}>{leaving ? "Desligar blocos de tempo" : "Continuar no Google"}</Button>
        </div>
      </div>
    </dialog>
  </div>;
}
