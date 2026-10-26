import { useState, type FormEvent } from "react";
import Button, { ButtonLink } from "../../../components/Button";
import { useSaveSettings, type Settings } from "../../../api/settings";
import { ApiError } from "../../../api/client";

const amount = (cents: number | null) => cents === null ? "" : `${(BigInt(cents) / 100n).toLocaleString("pt-BR")},${String(cents % 100).padStart(2, "0")}`;

export default function Geral({ settings }: { settings: Settings }) {
  const save = useSaveSettings();
  const [draft, setDraft] = useState<{ target: string; revision: number } | null>(null);
  const target = draft?.target ?? amount(settings.reserve_target_cents);
  const [invalid, setInvalid] = useState(false);
  const [saved, setSaved] = useState(false);
  const conflict = save.error instanceof ApiError && save.error.status === 409 && !!save.variables && "reserve_target_cents" in save.variables;
  function submit(event: FormEvent) {
    event.preventDefault();
    const value = target.trim();
    const valid = /^(?:\d+|\d{1,3}(?:\.\d{3})+)(?:,\d{1,2})?$/.test(value);
    const [whole, fraction = ""] = value.replaceAll(".", "").split(",");
    const cents = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
    if (value && (!valid || !Number.isSafeInteger(cents))) { setInvalid(true); return; }
    setInvalid(false);
    save.mutate({ reserve_target_cents: value ? cents : null, expected_revision: draft?.revision ?? settings.revision }, {
      onSuccess: () => { setDraft(current => current === draft ? null : current); setSaved(true); },
    });
  }
  return <>
    <section id="geral" className="ajustes__section" aria-labelledby="geral-title">
      <h2 id="geral-title">Aparência</h2>
      <div className="ajustes__setting"><h3>Tema</h3><fieldset className="segmented"><legend className="visually-hidden">Tema</legend>
        {([ ["light", "Dia"], ["dark", "Noite"] ] as const).map(([value, label]) => <button type="button" className="segmented__option" key={value} aria-pressed={settings.theme === value} aria-disabled={save.busy} onClick={() => { if (!save.busy) save.mutate({ theme: value }); }}>{label}</button>)}
      </fieldset></div>
      <div className="ajustes__setting"><h3>Barra lateral</h3><fieldset className="segmented"><legend className="visually-hidden">Barra lateral</legend>
        {([ ["full", "Completa"], ["rail", "Trilho"], ["hidden", "Oculta"] ] as const).map(([value, label]) => <button type="button" className="segmented__option" key={value} aria-pressed={settings.sidebar_state === value} aria-disabled={save.busy} onClick={() => { if (!save.busy) save.mutate({ sidebar_state: value }); }}>{label}</button>)}
      </fieldset><p className="muted">No celular, a navegação fica no alto e no pé da tela.</p></div>
      <div className="ajustes__setting"><h3>Lado</h3><fieldset className="segmented"><legend className="visually-hidden">Lado</legend>
        {([ ["left", "Esquerda"], ["right", "Direita"] ] as const).map(([value, label]) => <button type="button" className="segmented__option" key={value} aria-pressed={settings.sidebar_side === value} aria-disabled={save.busy} onClick={() => { if (!save.busy) save.mutate({ sidebar_side: value }); }}>{label}</button>)}
      </fieldset></div>
      <div className="ajustes__setting"><h3>Teclado</h3><p className="muted">As teclas 1, 2 e 3 levam a Hoje, Semana e Mês. A tecla [ recolhe a barra. Nunca dentro de um campo de texto.</p>
        <Button aria-pressed={settings.keyboard_shortcuts} disabled={save.busy} onClick={() => save.mutate({ keyboard_shortcuts: !settings.keyboard_shortcuts })}>Atalho de uma tecla<span aria-hidden="true">: {settings.keyboard_shortcuts ? "ligado" : "desligado"}</span></Button>
      </div>
      {save.isError && !conflict && <p role="alert">Não foi possível salvar o ajuste. Confira os valores e tente de novo.</p>}
    </section>
    <section className="ajustes__section" aria-labelledby="reserva-title"><h2 id="reserva-title">Reserva de emergência</h2>
      {settings.reserve_goal_id ? <>
        <p className="muted">O valor alvo está na meta da reserva.</p>
        <ButtonLink to={`/metas/${settings.reserve_goal_id}`}>Ver a meta</ButtonLink>
      </> : <>
      <p className="muted">O valor alvo aparece em Investimentos. Deixe vazio se ainda não definiu um valor.</p>
      <form noValidate className="ajustes__form" onSubmit={submit}>
        <label htmlFor="reserve-target">Valor alvo em reais</label>
        <input id="reserve-target" inputMode="decimal" value={target} aria-invalid={invalid} aria-describedby={invalid ? "reserve-error" : undefined} onChange={event => { setDraft({ target: event.target.value, revision: draft?.revision ?? settings.revision }); setSaved(false); }} />
        {invalid && <p id="reserve-error" role="alert">Escreva um valor em reais, como 60.000,00.</p>}
        {conflict && <><p role="alert">O valor alvo mudou em outra aba. Recarregue o valor salvo antes de tentar de novo.</p><Button disabled={save.busy} onClick={() => { setDraft(null); setSaved(false); setInvalid(false); save.reset(); }}>Recarregar valor salvo</Button></>}
        <Button type="submit" disabled={save.busy}>Salvar valor alvo</Button>
        <p role="status">{saved ? "Valor alvo salvo." : ""}</p>
      </form>
      </>}
    </section>
  </>;
}
