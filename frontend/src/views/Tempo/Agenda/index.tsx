import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
import { postJson, request } from "../../../api/client";
import type { components } from "../../../api/types";
import PageHeader from "../../../components/PageHeader";
import Button, { ButtonLink } from "../../../components/Button";
import EmptyState from "../../../components/EmptyState";
import ErrorState from "../../../components/ErrorState";
import { GoogleFreshness } from "../../Ajustes/Google";
import "./Agenda.css";

const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());
// Só dia que existe no calendário: Date.parse aceitaria 2026-02-30 e o backend recusaria o pedido.
const isRealDay = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value) && new Date(`${value}T12:00:00Z`).toISOString().slice(0, 10) === value;
const time = (value: string) => new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit" }).format(new Date(value));

export default function Agenda() {
  const [params, setParams] = useSearchParams();
  const requested = params.get("data") ?? "";
  const date = isRealDay(requested) ? requested : today();
  const next = new Date(`${date}T12:00:00Z`); next.setUTCDate(next.getUTCDate() + 1);
  const end = next.toISOString().slice(0, 10);
  const cache = useQueryClient();
  const query = useQuery({ queryKey: ["time", "events", date], queryFn: () => request<components["schemas"]["CalendarView"]>(`/api/time/calendar?from=${date}&to=${end}`) });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const data = query.data;
  useEffect(() => { document.title = "Agenda · TomorrowPath"; }, []);
  async function refresh() {
    setBusy(true); setError("");
    try { await postJson("/api/time/calendar/sync"); }
    catch { setError("Não foi possível buscar eventos. Os eventos anteriores continuam aqui."); }
    finally { await cache.invalidateQueries({ queryKey: ["time", "events"] }); setBusy(false); }
  }
  return <>
    <PageHeader kicker="Tempo" title="Agenda" sub="Eventos das agendas escolhidas no Google. Só leitura." />
    <div className="agenda__controls"><label htmlFor="agenda-date">Data<input id="agenda-date" type="date" value={date} onChange={event => { if (event.target.value) setParams({ data: event.target.value }); }} /></label><ButtonLink to="/ajustes#google">Ajustar o Google</ButtonLink>{data?.connected && <Button disabled={busy} onClick={() => void refresh()}>Buscar eventos agora</Button>}</div>
    {!data && query.isPending && <p role="status">Carregando agenda…</p>}
    {query.isError && <ErrorState title="Não foi possível ler a agenda" onRetry={() => void query.refetch()}>Tente de novo para ler os eventos guardados neste PC.</ErrorState>}
    {error && <p role="alert">{error}</p>}
    {busy && <p role="status">Buscando eventos…</p>}
    {data && !data.connected && <EmptyState art="01-hoje-dia-livre" title="Agenda sem conexão" action={{ label: "Conectar o Google Agenda", to: "/ajustes#google" }}>Os eventos aparecem aqui quando o Google Agenda estiver conectado em Ajustes.</EmptyState>}
    {data?.connected && <div className="agenda">
      <GoogleFreshness status={data.status} last={data.last_success_at} code={data.last_error_code} issues={data.calendar_errors} />
      {!data.events.length && <EmptyState art="01-hoje-dia-livre" title="Nenhum evento neste dia">As agendas escolhidas não têm eventos guardados para esta data.</EmptyState>}
      <ul className="agenda__events">{data.events.map((event, index) => <li className="agenda__event" key={`${event.calendar_id}-${event.external_id}-${index}`}>
        <p className="agenda__time">{event.start ? `${time(event.start)}${event.end ? `–${time(event.end)}` : " · sem horário de fim"}` : "Dia inteiro"}</p>
        <div><h2>{event.response === "declined" ? <s>{event.title}</s> : event.title}</h2><p className="muted">{event.calendar_name}{event.recurring ? " · repete" : ""}{event.response === "declined" ? " · recusado" : event.response === "tentative" ? " · talvez" : event.response === "needsAction" ? " · sem resposta" : ""}{event.busy ? " · ocupa tempo" : " · não ocupa tempo"}</p></div>
      </li>)}</ul>
    </div>}
  </>;
}
