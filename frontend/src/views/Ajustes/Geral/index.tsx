import { useState, type FormEvent } from "react";
import Button from "../../../components/Button";
import { useSaveSettings, type Settings } from "../../../api/settings";

const amount = (cents: number | null) => cents === null ? "" : `${(BigInt(cents) / 100n).toLocaleString("pt-BR")},${String(cents % 100).padStart(2, "0")}`;

export default function Geral({ settings }: { settings: Settings }) {
  const save = useSaveSettings();
  const [target, setTarget] = useState(amount(settings.reserve_target_cents));
  const [invalid, setInvalid] = useState(false);
  const [saved, setSaved] = useState(false);
  function submit(event: FormEvent) {
    event.preventDefault();
    const value = target.trim();
    const valid = /^(?:\d+|\d{1,3}(?:\.\d{3})+)(?:,\d{1,2})?$/.test(value);
    const [whole, fraction = ""] = value.replaceAll(".", "").split(",");
    const cents = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
    if (value && (!valid || !Number.isSafeInteger(cents))) { setInvalid(true); return; }
    setInvalid(false);
    save.mutate({ reserve_target_cents: value ? cents : null }, { onSuccess: () => setSaved(true) });
  }
  return <>
    <section id="geral" className="ajustes__section" aria-labelledby="geral-title">
      <h2 id="geral-title">Aparência</h2>
      <div className="ajustes__setting"><h3>Tema</h3><div className="ajustes__choices" role="group" aria-label="Tema">
        {([ ["light", "Dia"], ["dark", "Noite"] ] as const).map(([value, label]) => <Button key={value} aria-pressed={settings.theme === value} disabled={save.busy} onClick={() => save.mutate({ theme: value })}>{label}</Button>)}
      </div></div>
      <div className="ajustes__setting"><h3>Barra lateral</h3><div className="ajustes__choices" role="group" aria-label="Barra lateral">
        {([ ["full", "Completa"], ["rail", "Trilho"], ["hidden", "Oculta"] ] as const).map(([value, label]) => <Button key={value} aria-pressed={settings.sidebar_state === value} disabled={save.busy} onClick={() => save.mutate({ sidebar_state: value })}>{label}</Button>)}
      </div><p className="muted">No celular, a navegação fica no alto e no pé da tela.</p></div>
      <div className="ajustes__setting"><h3>Lado</h3><div className="ajustes__choices" role="group" aria-label="Lado">
        {([ ["left", "Esquerda"], ["right", "Direita"] ] as const).map(([value, label]) => <Button key={value} aria-pressed={settings.sidebar_side === value} disabled={save.busy} onClick={() => save.mutate({ sidebar_side: value })}>{label}</Button>)}
      </div></div>
      <div className="ajustes__setting"><h3>Teclado</h3><p className="muted">As teclas 1, 2 e 3 levam a Hoje, Semana e Mês. A tecla [ recolhe a barra. Nunca dentro de um campo de texto.</p>
        <Button aria-pressed={settings.keyboard_shortcuts} disabled={save.busy} onClick={() => save.mutate({ keyboard_shortcuts: !settings.keyboard_shortcuts })}>Atalho de uma tecla<span aria-hidden="true">: {settings.keyboard_shortcuts ? "ligado" : "desligado"}</span></Button>
      </div>
      {save.isError && <p role="alert">Não foi possível salvar o ajuste. Confira os valores e tente de novo.</p>}
    </section>
    <section className="ajustes__section" aria-labelledby="reserva-title"><h2 id="reserva-title">Reserva de emergência</h2>
      <p className="muted">O valor alvo aparece em Investimentos. Deixe vazio se ainda não definiu um valor.</p>
      <form noValidate className="ajustes__form" onSubmit={submit}>
        <label htmlFor="reserve-target">Valor alvo em reais</label>
        <input id="reserve-target" inputMode="decimal" value={target} aria-invalid={invalid} aria-describedby={invalid ? "reserve-error" : undefined} onChange={event => { setTarget(event.target.value); setSaved(false); }} />
        {invalid && <p id="reserve-error" role="alert">Escreva um valor em reais, como 60.000,00.</p>}
        <Button type="submit" disabled={save.busy}>Salvar valor alvo</Button>
        <p role="status">{saved ? "Valor alvo salvo." : ""}</p>
      </form>
    </section>
  </>;
}
