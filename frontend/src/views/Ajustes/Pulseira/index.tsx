import { useRef, useState, type FormEvent } from "react";
import { ApiError } from "../../../api/client";
import Button from "../../../components/Button";
import { Icon } from "../../../app/Icons";
import { civilToday } from "../../Tempo/Habitos/model";
import { date, lastRead } from "../Integracoes";
import { readBand, saveBand, undoBatch, useBand, useBandMutation } from "./api";
import { readNotice, staleSince, undoNotice } from "./model";

export default function Pulseira() {
  const query = useBand();
  const band = query.data;
  const [draft, setDraft] = useState<{ folder: string; device: number | null } | null>(null);
  const [metricsDraft, setMetricsDraft] = useState<boolean | null>(null);
  const [notice, setNotice] = useState("");
  const folderInput = useRef<HTMLInputElement>(null);
  const save = useBandMutation(saveBand);
  const read = useBandMutation(readBand);
  const undo = useBandMutation(undoBatch);
  const busy = save.isPending || read.isPending || undo.isPending;
  const folder = draft?.folder ?? band?.folder ?? "";
  const device = draft ? draft.device : band?.device_id ?? null;
  const metrics = metricsDraft ?? band?.daily_metrics_enabled ?? false;
  const choose = band != null && band.devices_seen.length > 1;
  const badFolder = save.error instanceof ApiError && save.error.code === "band_folder";
  const stale = band ? staleSince(band, civilToday()) : null;
  function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setNotice("");
    save.mutate({ folder: folder.trim() || null, device_id: device, ...(metricsDraft === null ? {} : { daily_metrics_enabled: metricsDraft }) }, {
      onSuccess: () => { setDraft(null); setMetricsDraft(null); setNotice("Pulseira salva."); },
      onError: error => { if (error instanceof ApiError && error.code === "band_folder") requestAnimationFrame(() => folderInput.current?.focus()); },
    });
  }
  const failed = (save.isError && !badFolder) || read.isError || undo.isError;
  return <section id="pulseira" className="ajustes__section" aria-labelledby="pulseira-title">
    <h2 id="pulseira-title">Pulseira</h2>
    {!band && !query.isError && <p role="status">Carregando a pulseira…</p>}
    {query.isError && <><p role="alert">{band ? "Os dados da pulseira podem estar desatualizados." : "Não foi possível carregar a pulseira."}</p><Button onClick={() => void query.refetch()} disabled={query.isFetching}>Tentar de novo</Button></>}
    {band && <>
      <p className="muted">Entram a hora de deitar e a de acordar e, se você ligar, os passos e a frequência de repouso do dia. O registro manual vence a pulseira.</p>
      <form noValidate className="ajustes__form" onSubmit={submit}>
        <label htmlFor="band-folder">Pasta do Gadgetbridge</label>
        <input id="band-folder" ref={folderInput} value={folder} autoComplete="off" spellCheck={false} aria-invalid={badFolder} aria-describedby={badFolder ? "band-folder-hint band-folder-error" : "band-folder-hint"} onChange={event => setDraft({ folder: event.target.value, device })} />
        <p id="band-folder-hint" className="muted">Caminho completo da pasta que o Syncthing espelha, como C:\Sync\Gadgetbridge-export.</p>
        {badFolder && <p id="band-folder-error" role="alert">Escolha uma pasta deste PC, com o caminho completo.</p>}
        {choose && <fieldset className="ajustes__choice">
          <legend>Qual aparelho usar</legend>
          {band.devices_seen.map(id => <label key={id}><input type="radio" name="band-device" checked={device === id} onChange={() => setDraft({ folder, device: id })} />Aparelho {id}</label>)}
          {device == null && <p className="muted">O arquivo tem mais de um aparelho. Escolha um para as noites entrarem.</p>}
        </fieldset>}
        <div className="ajustes__setting">
          <h3 id="band-metrics-label">Passos e frequência cardíaca de repouso</h3>
          <button type="button" className="switch" aria-labelledby={`band-metrics-label band-metrics-${metrics ? "on" : "off"}`} aria-pressed={metrics} onClick={() => setMetricsDraft(!metrics)}><span className="switch__track" aria-hidden="true" /><span id="band-metrics-on" className="switch__on">Ligado</span><span id="band-metrics-off" className="switch__off">Desligado</span></button>
        </div>
        <p className="muted">Desligado por padrão. É um número por dia, só na Semana e no Ano, sem meta nem alerta. Ao desligar, os números guardados são apagados.</p>
        <Button type="submit" disabled={busy}>Salvar pulseira</Button>
      </form>
      {failed && <p role="alert">Não foi possível concluir. Tente de novo.</p>}
      {band.unreadable_file_date
        ? <p className="ajustes__state"><Icon name="i-erro" /><span>Não consegui ler o arquivo do Gadgetbridge de {date(band.unreadable_file_date)}. As noites continuam pelo registro manual.</span></p>
        : band.status === "atrasada" && band.last_success_at
          ? <p className="ajustes__state"><Icon name="i-erro" /><span>Sem atualização desde {date(band.last_success_at)}.</span></p>
          : stale && <p className="ajustes__state"><Icon name="i-erro" /><span>Nenhuma noite nova desde {date(stale)}.</span></p>}
      <p className="muted">{lastRead(band.last_success_at)}</p>
      <div className="ajustes__actions">
        <Button disabled={busy || !band.folder} onClick={() => { setNotice(""); read.mutate(undefined, { onSuccess: data => setNotice(readNotice(band, data) ?? "") }); }}>Ler agora</Button>
        {band.last_batch && <Button variant="ghost" disabled={busy} onClick={() => { setNotice(""); undo.mutate(band.last_batch!.id, { onSuccess: () => setNotice(undoNotice(band.last_batch!.night_count)) }); }}>Desfazer a última leitura ({band.last_batch.night_count} {band.last_batch.night_count === 1 ? "noite" : "noites"})</Button>}
      </div>
      <p role="status">{notice}</p>
    </>}
  </section>;
}
