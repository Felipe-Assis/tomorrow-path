// Peças do Hoje usadas também pela volta: o "+ Anotar", a largura, os estados e o pé da agenda.
import { useEffect, useState } from "react";
import ActionLink from "../../components/ActionLink";
import Button from "../../components/Button";
import { useKeysOn } from "../../components/QuickCapture";
import Glyph from "./Glyph";
import { hm, type AgendaEvent, type TodayView } from "./model";
import type { LineBlock } from "./parts";

/** O "+ Anotar" mora na linha da data (M3 da 2.2) e abre a mesma captura da casca. No dia vazio é a
 *  ação principal da tela: não há um segundo "Anotar" no corpo. */
export function AnotarButton({ primary = false }: { primary?: boolean }) {
  const keysOn = useKeysOn();
  return (
    <Button variant={primary ? "primary" : undefined} className="headline__action" aria-keyshortcuts={keysOn ? "N" : undefined} aria-haspopup="dialog" aria-controls="quick-capture"
      onClick={() => document.dispatchEvent(new CustomEvent("tp:anotar"))}>
      <Glyph name="mais" />Anotar
    </Button>
  );
}

export function useNarrow(): boolean {
  const query = "(max-width: 719px)";
  const [narrow, setNarrow] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const list = window.matchMedia(query);
    const change = () => setNarrow(list.matches);
    list.addEventListener("change", change);
    return () => list.removeEventListener("change", change);
  }, []);
  return narrow;
}

export function Loading({ label }: { label: string }) {
  return (
    <div className="skeleton" role="status" aria-label={label}>
      <span className="skeleton__line" /><span className="skeleton__line" /><span className="skeleton__line" />
    </div>
  );
}

export function StaleNote({ when, onRetry }: { when: Date; onRetry: () => void }) {
  return (
    <p className="hoje-stale" role="status">
      Não foi possível atualizar. Os números são das {hm(when)}.
      <Button variant="ghost" onClick={onRetry}>Atualizar agora</Button>
    </p>
  );
}

function eventTitle(event: AgendaEvent): string {
  return event.title + (event.response === "tentative" ? " · talvez" : event.response === "needsAction" ? " · sem resposta" : "");
}

export function eventBlocks(view: TodayView): LineBlock[] {
  return view.events.filter(event => !event.all_day).map((event, index) => ({ key: `e${index}`, title: eventTitle(event), start: new Date(event.start), end: event.end ? new Date(event.end) : null }));
}

export function AgendaFoot({ view }: { view: TodayView }) {
  if (!view.calendar_connected) return <ActionLink icon="i-tempo" to="/ajustes#google">Conectar o Google Agenda</ActionLink>;
  return (
    <details className="table-view">
      <summary>Agenda em lista</summary>
      {view.events.length ? (
        <ul>{view.events.map((event, index) => <li key={index}><time>{event.all_day ? "Dia inteiro" : `${hm(event.start)}${event.end ? `–${hm(event.end)}` : ""}`}</time>{eventTitle(event)}</li>)}</ul>
      ) : <p>Nenhum compromisso na agenda hoje.</p>}
    </details>
  );
}

export function lineLabel(view: TodayView, now: Date): string {
  const parts = [`Linha do dia, das 05:00 à 01:00. Agora ${hm(now)}.`];
  if (view.window) parts.push(`Janela das ${view.window.wake} às ${view.window.bed}.`);
  parts.push(view.events.length ? `${view.events.length} compromissos, listados em Agenda em lista.` : "Nenhum compromisso na linha.");
  return parts.join(" ");
}


/** Leva o foco a um título quando o botão que o tinha some; o tabindex sai ao perder o foco,
 *  para o título não contar como alvo de toque. */
export function focusHeading(element: HTMLElement | null) {
  if (!element) return;
  element.tabIndex = -1;
  element.focus();
  element.addEventListener("blur", () => element.removeAttribute("tabindex"), { once: true });
}
