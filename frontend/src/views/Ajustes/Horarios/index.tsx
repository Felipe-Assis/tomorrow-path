import { useRef, useState, type FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { ApiError } from "../../../api/client";
import { useSaveSettings, type Settings } from "../../../api/settings";
import Button from "../../../components/Button";
import Sono from "../../Tempo/Sono";
import "./Horarios.css";

const days = ["Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado", "Domingo"];
type Window = { wake: string; bed: string };
type Draft = { revision: number; sleep_enabled: boolean; sleep_window: Record<string, Window>; day_window: Record<string, Window>; margin_pct: 20 | 30 | 40; short_night_min: number };
const hour = /^([01]\d|2[0-3]):[0-5]\d$/;
const initial = (settings: Settings): Draft => ({ revision: settings.revision, sleep_enabled: settings.sleep_enabled ?? false, sleep_window: settings.sleep_window ?? {}, day_window: settings.day_window ?? {}, margin_pct: settings.margin_pct ?? 30, short_night_min: settings.short_night_min ?? 360 });

export default function Horarios({ settings }: { settings: Settings }) {
  const save = useSaveSettings();
  const client = useQueryClient();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [invalid, setInvalid] = useState(false);
  const [saved, setSaved] = useState(false);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const form = useRef<HTMLFormElement>(null);
  const saveButton = useRef<HTMLButtonElement>(null);
  const values = draft ?? initial(settings);
  const conflict = save.error instanceof ApiError && save.error.status === 409;
  function change(update: Partial<Draft>) {
    if (save.busy) return;
    setDraft({ ...values, ...update }); setSaved(false);
  }
  function valid(window: Record<string, Window>, required: boolean) {
    if (!required && Object.values(window).every(item => !item.wake && !item.bed)) return true;
    return days.every((_, index) => { const item = window[String(index)]; return item && hour.test(item.wake) && hour.test(item.bed) && item.wake !== item.bed; });
  }
  function submit(event: FormEvent) {
    event.preventDefault();
    if (save.busy) return;
    if (!valid(values.day_window, false) || (values.sleep_enabled && !valid(values.sleep_window, true)) || values.short_night_min < 1 || values.short_night_min > 1439) {
      setInvalid(true);
      requestAnimationFrame(() => form.current?.querySelector<HTMLInputElement>('[aria-invalid="true"]')?.focus());
      return;
    }
    setInvalid(false);
    const clean = (window: Record<string, Window>) => Object.values(window).every(item => !item.wake && !item.bed) ? {} : window;
    const { revision, ...changes } = values;
    save.mutate({ ...changes, expected_revision: revision, sleep_window: values.sleep_enabled ? clean(values.sleep_window) : settings.sleep_window, day_window: clean(values.day_window) }, {
      onSuccess: () => { setDraft(current => current === draft ? null : current); setSaved(true); void client.invalidateQueries({ queryKey: ["sleep-today"] }); },
    });
  }
  function windowFields(kind: "sleep_window" | "day_window") {
    const sleeping = kind === "sleep_window";
    const required = sleeping ? values.sleep_enabled : Object.keys(values.day_window).length > 0;
    const groups = sleeping
      ? [{ name: "Segunda a sexta", members: [0, 1, 2, 3, 4] }, { name: "Sábado e domingo", members: [5, 6] }]
      : [{ name: "Janela do dia", members: [0, 1, 2, 3, 4, 5, 6] }];
    return <div className="horarios__days">{groups.map(group => {
      const groupKey = `${kind}-${group.members[0]}`;
      const first = values[kind][String(group.members[0])];
      const different = group.members.some(day => {
        const item = values[kind][String(day)];
        return item?.wake !== first?.wake || item?.bed !== first?.bed;
      });
      const byDay = expanded[groupKey] || different;
      const rows = byDay ? group.members.map(day => ({ name: `${sleeping ? "Sono" : "Dia"} · ${days[day]}`, members: [day] })) : [group];
      return <div className="horarios__group" key={groupKey}>{rows.map(row => {
        const key = String(row.members[0]), item = values[kind][key] ?? { wake: "", bed: "" };
        return <fieldset className="horarios__day" key={key}><legend>{row.name}</legend>
        {(["wake", "bed"] as const).map(part => {
          const id = `${kind}-${key}-${part}`;
          const bad = invalid && required && (!hour.test(item[part]) || item.wake === item.bed);
          return <div className="horarios__field" key={part}><label htmlFor={id}>{sleeping ? part === "wake" ? "Acordar" : "Dormir" : part === "wake" ? "Começa" : "Termina"}</label>
            <input id={id} type="text" inputMode="numeric" maxLength={5} placeholder="hh:mm" autoComplete="off" value={item[part]} aria-invalid={bad} aria-describedby={bad ? "horarios-error" : "horarios-hint"} onChange={event => {
              const window = { ...values[kind] };
              for (const day of row.members) window[String(day)] = { ...item, [part]: event.target.value };
              change({ [kind]: window });
            }} />
          </div>;
        })}
        </fieldset>;
      })}{!different && <Button variant="ghost" aria-expanded={!!byDay} aria-label={`Ajustar dia a dia · ${group.name}`} onClick={() => setExpanded(current => ({ ...current, [groupKey]: !byDay }))}>Ajustar dia a dia</Button>}</div>;
    })}</div>;
  }
  return <section id="horarios" className="ajustes__section horarios" aria-labelledby="horarios-title">
    <h2 id="horarios-title">Horários</h2>
    <p className="muted">O que muda as contas do Hoje e da Semana.</p>
    <form ref={form} noValidate onSubmit={submit}>
      <div className="ajustes__setting"><h3>Janela do dia</h3>
        <p>Sem janela de sono, estes horários definem o começo e o fim do dia.</p>
        <p id="horarios-hint" className="muted">Hora em 24 h, como 08:00. Dormir depois da meia-noite termina o dia seguinte.</p>
        <div className="horarios__day-window">{windowFields("day_window")}
        <div className="horarios__field"><label htmlFor="sleep-margin">Margem do dia</label>
        <select id="sleep-margin" value={values.margin_pct} onChange={event => change({ margin_pct: Number(event.target.value) as 20 | 30 | 40 })}>{[20, 30, 40].map(value => <option key={value} value={value}>{value}%</option>)}</select>
        </div></div>
      </div>
      <div className="ajustes__setting"><h3>Cidade do céu</h3><p>{settings.sky_city ?? "Rio de Janeiro, RJ"}</p></div>
      <div className="ajustes__setting"><h3 id="sleep-title">Janela de sono</h3>
        <p>Acordar e dormir viram as pontas da linha do Hoje.</p>
        <button type="button" className="switch" aria-labelledby={`sleep-title sleep-${values.sleep_enabled ? "on" : "off"}`} aria-pressed={values.sleep_enabled} aria-controls="sleep-days" onClick={() => change({ sleep_enabled: !values.sleep_enabled })}><span className="switch__track" aria-hidden="true" /><span id="sleep-on" className="switch__on">Ligada</span><span id="sleep-off" className="switch__off">Desligada</span></button>
        <div id="sleep-days" hidden={!values.sleep_enabled}>{windowFields("sleep_window")}
          <div className="horarios__field"><label htmlFor="short-night">Oferecer mais margem após uma noite menor que (minutos)</label>
            <input id="short-night" type="number" min={1} max={1439} value={values.short_night_min} aria-invalid={invalid && (values.short_night_min < 1 || values.short_night_min > 1439)} aria-describedby="horarios-hint" onChange={event => change({ short_night_min: Number(event.target.value) })} />
          </div>
          <p className="muted">Uma meta de regularidade, como "Acordar até 07:30, 5 de 7 dias", é um hábito em <Link to="/metas">Metas</Link>. Até 30 min depois ainda conta.</p>
        </div>
        {!values.sleep_enabled && <p>Nada sobre sono aparece nem é pedido no Hoje.</p>}
      </div>
      {invalid && <p id="horarios-error" role="alert">Preencha os sete dias com horas como 07:30 e 00:30, diferentes entre si. Confira também o limite em minutos.</p>}
      {conflict ? <><p role="alert">Os horários mudaram em outra aba. Recarregue os horários salvos antes de tentar de novo.</p><Button onClick={() => { setDraft(null); setSaved(false); setInvalid(false); save.reset(); saveButton.current?.focus(); }}>Recarregar horários salvos</Button></> : save.isError && <p role="alert">Não foi possível salvar os horários. Confira os valores e tente de novo.</p>}
      <Button ref={saveButton} type="submit" aria-disabled={save.busy}>{save.busy ? "Salvando horários…" : "Salvar horários"}</Button>
      <p role="status">{saved ? "Horários salvos." : ""}</p>
    </form>
    {settings.sleep_enabled && <Sono />}
  </section>;
}
