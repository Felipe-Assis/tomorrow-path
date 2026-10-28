import { useState, type FormEvent } from "react";
import Button from "../../../components/Button";
import { Icon } from "../../../app/Icons";
import { date, lastRead } from "../Integracoes";
import { readBand, saveBand, undoBatch, useBand, useBandMutation } from "./api";

export default function Pulseira() {
  const query = useBand();
  const band = query.data;
  const [draft, setDraft] = useState<{ folder: string; device: string } | null>(null);
  const save = useBandMutation(saveBand);
  const read = useBandMutation(readBand);
  const undo = useBandMutation(undoBatch);
  const busy = save.isPending || read.isPending || undo.isPending;
  const folder = draft?.folder ?? band?.folder ?? "";
  const device = draft?.device ?? (band?.device_id == null ? "" : String(band.device_id));
  const choose = band != null && band.device_id == null && band.devices_seen.length > 1;
  function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    save.mutate({ folder: folder.trim() || null, device_id: device ? Number(device) : null }, { onSuccess: () => setDraft(null) });
  }
  const failed = save.isError || read.isError || undo.isError;
  return <section id="pulseira" className="ajustes__section" aria-labelledby="pulseira-title">
    <h2 id="pulseira-title">Pulseira</h2>
    {!band && !query.isError && <p role="status">Carregando a pulseira…</p>}
    {query.isError && <><p role="alert">{band ? "Os dados da pulseira podem estar desatualizados." : "Não foi possível carregar a pulseira."}</p><Button onClick={() => void query.refetch()} disabled={query.isFetching}>Tentar de novo</Button></>}
    {band && <>
      <p className="muted">Só a hora de deitar e a de acordar entram. O registro manual vence a pulseira.</p>
      <form noValidate className="ajustes__form" onSubmit={submit}>
        <label htmlFor="band-folder">Pasta do Gadgetbridge</label>
        <input id="band-folder" value={folder} autoComplete="off" spellCheck={false} onChange={event => setDraft({ folder: event.target.value, device: device })} />
        <label htmlFor="band-device">Aparelho (device_id)</label>
        <input id="band-device" inputMode="numeric" value={device} aria-describedby={choose ? "band-choose" : undefined} onChange={event => setDraft({ folder, device: event.target.value.replace(/\D/g, "") })} />
        {choose && <p id="band-choose" role="status">O arquivo tem mais de um aparelho: {band.devices_seen.join(", ")}. Escreva qual usar.</p>}
        <Button type="submit" disabled={busy}>Salvar pulseira</Button>
      </form>
      {save.isError && <p role="alert">Escolha uma pasta deste PC, com o caminho completo.</p>}
      {band.unreadable_file_date
        ? <p className="ajustes__state" role="status"><Icon name="i-erro" />Não consegui ler o arquivo do Gadgetbridge de {date(band.unreadable_file_date)}. As noites continuam pelo registro manual.</p>
        : band.status === "atrasada" && band.last_success_at
          ? <p className="ajustes__state" role="status"><Icon name="i-erro" />Sem atualização desde {date(band.last_success_at)}.</p>
          : null}
      <p className="muted">{lastRead(band.last_success_at)}</p>
      <Button disabled={busy || !band.folder} onClick={() => read.mutate(undefined)}>Ler agora</Button>
      {band.last_batch && <Button disabled={busy} onClick={() => undo.mutate(band.last_batch!.id)}>Desfazer a última leitura ({band.last_batch.night_count} {band.last_batch.night_count === 1 ? "noite" : "noites"})</Button>}
      {failed && !save.isError && <p role="alert">Não foi possível concluir. Tente de novo.</p>}
    </>}
  </section>;
}
