import { useEffect, useRef, useState, type FormEvent, type MouseEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { del, putJson, request } from "../../../api/client";
import type { components } from "../../../api/types";
import Button from "../../../components/Button";

type Night = components["schemas"]["SleepOut"];
type Today = components["schemas"]["TodayOut"];
const hours = (value: string) => new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(value));

export default function Sono() {
  const client = useQueryClient();
  const today = useQuery({ queryKey: ["sleep-today"], queryFn: () => request<Today>("/api/rituals/today"), retry: false });
  const [selected, setSelected] = useState<string | null>(null);
  const day = selected ?? today.data?.date ?? "";
  const nights = useQuery({ queryKey: ["sleep", day], queryFn: () => request<Night[]>(`/api/time/sleep?from=${day}&to=${day}`), enabled: !!day, retry: false });
  const night = nights.data?.[0];
  const [draft, setDraft] = useState<{ bed: string; wake: string } | null>(null);
  const bed = draft?.bed ?? (night ? hours(night.bed_at) : "");
  const wake = draft?.wake ?? (night ? hours(night.wake_at) : "");
  const [invalid, setInvalid] = useState(false);
  const [message, setMessage] = useState("");
  const [refocus, setRefocus] = useState(false);
  const [deleted, setDeleted] = useState<Night | null>(null);
  const bedInput = useRef<HTMLInputElement>(null);
  const saveButton = useRef<HTMLButtonElement>(null);
  const retryButton = useRef<HTMLButtonElement | null>(null);
  const save = useMutation({
    mutationFn: (action: "save" | "delete" | "restore") => {
      if (action === "delete") return del(`/api/time/sleep/${day}`);
      if (action === "restore" && deleted) return putJson(`/api/time/sleep/${day}`, { bed_at: deleted.bed_at, wake_at: deleted.wake_at, source: deleted.source });
      const bedDate = new Date(`${day}T12:00:00Z`);
      if (bed >= wake) bedDate.setUTCDate(bedDate.getUTCDate() - 1);
      return putJson(`/api/time/sleep/${day}`, { bed_at: `${bedDate.toISOString().slice(0, 10)}T${bed}:00-03:00`, wake_at: `${day}T${wake}:00-03:00`, source: "manual" });
    },
    onSuccess: async (_, action) => {
      await Promise.all([client.invalidateQueries({ queryKey: ["sleep", day] }), client.invalidateQueries({ queryKey: ["sleep-today"] }), client.invalidateQueries({ queryKey: ["time", "habits"] })]);
      setDraft(null); setDeleted(action === "delete" ? night ?? null : null); setMessage(action === "delete" ? "Registro apagado." : "Noite registrada.");
      saveButton.current?.focus();
    },
  });
  const margin = useMutation({
    mutationFn: (accept: boolean) => putJson<Today>(`/api/time/sleep/${today.data!.date}/margin`, { accept }),
    onSuccess: data => { client.setQueryData(["sleep-today"], data); setMessage("Margem de hoje salva."); saveButton.current?.focus(); },
  });
  function submit(event: FormEvent) {
    event.preventDefault();
    if (save.isPending || nights.isError || nights.isPending || today.isError) return;
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(bed) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(wake) || bed === wake) { setInvalid(true); bedInput.current?.focus(); return; }
    setInvalid(false); setMessage(""); save.mutate("save");
  }
  async function retry(event: MouseEvent<HTMLButtonElement>) {
    retryButton.current = event.currentTarget;
    setRefocus(true);
    const [todayResult] = await Promise.all([today.refetch(), ...(day ? [nights.refetch()] : [])]);
    // Tentativa que falhou não pode reservar o foco para uma recuperação automática posterior.
    if (todayResult.isError) setRefocus(false);
  }
  // O botão só existe depois que o React monta a seção carregada; um quadro agendado no clique pode chegar antes.
  useEffect(() => {
    if (!refocus || !today.data) return;
    // Se a pessoa foi para outro campo enquanto a tentativa corria, o foco fica onde ela o pôs.
    const active = document.activeElement;
    if (active === document.body || active === retryButton.current) saveButton.current?.focus();
    setRefocus(false);
  }, [refocus, today.data]);
  if (!today.data) return <div>{today.isError ? <><p role="alert">Não foi possível carregar os horários de hoje.</p><Button onClick={retry}>Tentar de novo</Button></> : <p role="status">Carregando horários…</p>}</div>;
  return <div className="ajustes__setting">
    <h3>Registrar noite</h3>
    <form noValidate onSubmit={submit}>
      <div className="horarios__field"><label htmlFor="night-date">Data em que acordou</label><input id="night-date" type="date" readOnly={save.isPending} value={day} max={today.data.date} onChange={event => { if (!event.target.value) return; setSelected(event.target.value); setDraft(null); setDeleted(null); setInvalid(false); setMessage(""); save.reset(); }} /></div>
      {nights.isPending && <p role="status">Carregando registro…</p>}
      {(nights.isError || today.isError) && <><p role="alert">O registro pode estar desatualizado. Tente de novo antes de salvar.</p><Button onClick={retry}>Atualizar registro</Button></>}
      {nights.data && !night && <p>Nenhuma noite registrada neste dia.</p>}
      <div className="horarios__day">
        <div className="horarios__field"><label htmlFor="night-bed">Dormiu às</label><input ref={bedInput} id="night-bed" inputMode="numeric" readOnly={save.isPending} maxLength={5} value={bed} placeholder="hh:mm" aria-invalid={invalid} aria-describedby={invalid ? "night-error" : undefined} onChange={event => { setDraft({ bed: event.target.value, wake }); setMessage(""); }} /></div>
        <div className="horarios__field"><label htmlFor="night-wake">Acordou às</label><input id="night-wake" inputMode="numeric" readOnly={save.isPending} maxLength={5} value={wake} placeholder="hh:mm" aria-invalid={invalid} aria-describedby={invalid ? "night-error" : undefined} onChange={event => { setDraft({ bed, wake: event.target.value }); setMessage(""); }} /></div>
      </div>
      {invalid && <p role="alert" id="night-error">Confira as horas de dormir e acordar, como 00:30 e 07:30.</p>}
      {save.isError && <p role="alert">Não foi possível salvar o registro. Confira a data e os horários e tente de novo.</p>}
      <Button ref={saveButton} type="submit" aria-disabled={save.isPending || nights.isError || nights.isPending || today.isError}>Salvar noite</Button>
      {night && ["manual", "confirmado"].includes(night.source) && <Button aria-disabled={save.isPending || nights.isError} onClick={() => { if (!save.isPending && !nights.isError) save.mutate("delete"); }}>Apagar registro</Button>}
      {deleted && <Button aria-disabled={save.isPending} onClick={() => { if (!save.isPending) save.mutate("restore"); }}>Desfazer exclusão</Button>}
    </form>
    {today.data.margin_offer && <div><p>Quer mais margem hoje?</p><Button aria-disabled={margin.isPending} onClick={() => { if (!margin.isPending) margin.mutate(true); }}>Usar margem de 40%</Button><Button aria-disabled={margin.isPending} onClick={() => { if (!margin.isPending) margin.mutate(false); }}>Manter {today.data.margin_pct}%</Button></div>}
    {margin.isError && <p role="alert">Não foi possível salvar a margem de hoje. Tente de novo.</p>}
    <p role="status">{message}</p>
  </div>;
}
