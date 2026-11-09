import { useRef, useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { ApiError, request } from "../../../api/client";
import { useSaveSettings, type Settings } from "../../../api/settings";
import type { components } from "../../../api/types";
import Button from "../../../components/Button";
import { draftFrom, fields, hour, reminders, type Draft, type ReminderKey } from "./model";
import "./Lembretes.css";

type Suggestion = components["schemas"]["SuggestedTime"];

export default function Lembretes({ settings }: { settings: Settings }) {
  const save = useSaveSettings();
  const [draft, setDraft] = useState<Draft | null>(null);
  const baseRevision = useRef(settings.revision);
  const [invalid, setInvalid] = useState(false);
  const [saved, setSaved] = useState(false);
  // A sugestão só lê os encerramentos; quem grava a hora é a pessoa.
  const suggestion = useQuery({ queryKey: ["reminders", "suggestion"], queryFn: () => request<Suggestion>("/api/reminders/suggestion"), retry: false });
  const values = draft ?? draftFrom(settings);
  const conflict = save.error instanceof ApiError && save.error.status === 409;
  const suggested = suggestion.data?.time;

  function change(key: ReminderKey, update: Partial<Draft[ReminderKey]>) {
    if (save.busy) return;
    if (!draft) baseRevision.current = settings.revision;
    setDraft({ ...values, [key]: { ...values[key], ...update } });
    setSaved(false);
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    if (save.busy) return;
    if (!reminders.every(({ key }) => hour.test(values[key].time))) { setInvalid(true); return; }
    setInvalid(false);
    const changes = Object.fromEntries(reminders.flatMap(({ key }) => [[fields[key].enabled, values[key].enabled], [fields[key].time, values[key].time]]));
    save.mutate({ ...changes, expected_revision: draft ? baseRevision.current : settings.revision }, {
      onSuccess: () => { setDraft(null); setSaved(true); },
    });
  }

  return <section id="lembretes" className="ajustes__section lembretes" aria-labelledby="lembretes-title">
    <h2 id="lembretes-title">Lembretes</h2>
    <img className="lembretes__art" src="/ilustracoes/12-lanterna.png" width="96" height="96" alt="" />
    <p className="muted">Um aviso por dia, no máximo, para cada um. Todos começam desligados.</p>
    <form noValidate onSubmit={submit}>
      {reminders.map(({ key, name, when }) => {
        const item = values[key];
        const bad = invalid && !hour.test(item.time);
        return <div className="ajustes__setting lembretes__item" key={key}>
          <h3 id={`lembrete-${key}`}>{name}</h3>
          <button type="button" className="switch" aria-labelledby={`lembrete-${key} lembrete-${key}-estado`} aria-pressed={item.enabled} onClick={() => change(key, { enabled: !item.enabled })}>
            <span className="switch__track" aria-hidden="true" /><span id={`lembrete-${key}-estado`}>{item.enabled ? "Ligado" : "Desligado"}</span>
          </button>
          <div className="lembretes__hora">
            <label htmlFor={`lembrete-${key}-hora`}>Hora</label>
            <input id={`lembrete-${key}-hora`} type="time" value={item.time} aria-invalid={bad} aria-describedby={`lembrete-${key}-quando`} onChange={event => change(key, { time: event.target.value })} />
          </div>
          <p id={`lembrete-${key}-quando`} className="muted">{when}.</p>
          {key === "dia" && suggested && suggested !== item.time && <p className="lembretes__sugestao">
            Você costuma encerrar por volta das {suggested}.{" "}
            <Button variant="ghost" onClick={() => change("dia", { time: suggested })}>Usar {suggested}</Button>
          </p>}
        </div>;
      })}
      {invalid && <p role="alert">Escolha uma hora como 22:00 em cada lembrete.</p>}
      {conflict
        ? <><p role="alert">Os lembretes mudaram em outra aba. Recarregue os salvos antes de tentar de novo.</p><Button onClick={() => { setDraft(null); setSaved(false); save.reset(); }}>Recarregar lembretes salvos</Button></>
        : save.isError && <p role="alert">Não foi possível salvar os lembretes. Tente de novo.</p>}
      <Button type="submit" aria-disabled={save.busy}>{save.busy ? "Salvando lembretes…" : "Salvar lembretes"}</Button>
      <p role="status">{saved ? "Lembretes salvos." : ""}</p>
    </form>
    <p className="muted">Os lembretes saem pelo programa do Windows (o app desktop). No navegador e no celular, não aparecem.</p>
  </section>;
}
