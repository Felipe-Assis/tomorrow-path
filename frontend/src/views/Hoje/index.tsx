// Hoje (F-22): manchete, linha do dia, próximo passo e apoio (narrativa §3.1; draft hoje.html).
// Depois de dias sem abrir e com tarefas de dias anteriores, a mesma rota mostra a volta
// (draft modo-volta.html). O céu vivo é da 2.10: o palco reserva o lugar dele, vazio.
import { useEffect, useState, type ReactNode } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useStagedEntrance } from "../../app/entrance";
import Button, { ButtonLink } from "../../components/Button";
import ActionLink from "../../components/ActionLink";
import ErrorState from "../../components/ErrorState";
import PageHeader from "../../components/PageHeader";
import { useKeysOn } from "../../components/QuickCapture";
import { chooseMargin, markTask, refreshDay, useNow, useToday, useVisit } from "./api";
import { formatMinutes, headline, hm, isVolta, nextStep, shortDate, subline, voltaHeadline, type TodayView } from "./model";
import { DateLabel, DayLine, Toast, WeatherChip } from "./parts";
import { AgendaFoot, AnotarButton, Loading, StaleNote, eventBlocks, focusHeading, lineLabel, useNarrow } from "./shared";
import { Habits, Money, Tasks } from "./Support";
import { RoomGoals, Rooms } from "./Rooms";
import Volta from "./Volta";
import { GoogleFreshness } from "../Ajustes/Google";
import { useFirstUse } from "../Comecar/api";
import StartLink from "../Comecar/StartLink";
import "./Hoje.css";

function NextStepCard({ view, now, onNotice }: { view: TodayView; now: Date; onNotice: (text: string) => void }) {
  const client = useQueryClient();
  const step = nextStep(view, now);
  const keysOn = useKeysOn();
  const done = useMutation({
    mutationFn: () => markTask(step.kind === "task" ? step.task : view.tasks[0], "feita"),
    onSuccess: async () => { await refreshDay(client); if (step.kind === "task") onNotice(`${step.task.title} marcada como feita.`); },
    onError: () => void refreshDay(client),
  });
  let action: ReactNode = null;
  if (step.kind === "task") action = <Button variant="primary" onClick={() => { if (!done.isPending) done.mutate(); }}>Marcar como feita</Button>;
  if (step.kind === "empty") action = <Button variant="primary" aria-haspopup="dialog" aria-controls="quick-capture" aria-keyshortcuts={keysOn ? "N" : undefined}
    onClick={() => document.dispatchEvent(new CustomEvent("tp:anotar"))}>Anotar tarefa</Button>;
  if (step.kind === "close") action = <ButtonLink variant="primary" to="/hoje/encerrar">Encerrar o dia</ButtonLink>;
  if (step.kind === "closed") action = <ButtonLink to="/hoje/encerrar">Ver o encerramento</ButtonLink>;
  // Hoje não tem estado vazio com "Importe…"; o link do Começar só aparece enquanto o banco não tem nada.
  // Desligar a consulta não limpa o `true` do cache; por isso a condição entra também no teste.
  const noTasks = view.tasks.length === 0 && view.carried.length === 0;
  const firstUse = useFirstUse(noTasks);
  if (noTasks && firstUse.data) action = <>{action}<StartLink /></>;
  return (
    <section className="next-step" aria-labelledby="h-proximo" data-enter="3">
      <div className="next-step__body">
        <h2 className="next-step__title" id="h-proximo">{step.title}</h2>
        {step.meta && <p className="next-step__meta">{step.meta}</p>}
        {done.isError && <p className="next-step__meta" role="alert">A tarefa não foi marcada. Tente de novo.</p>}
      </div>
      {action && <div className="next-step__actions">{action}</div>}
    </section>
  );
}

/** Noite curta (R11 §3.3): a oferta de mais margem só para hoje, gravada em day_override. */
function MarginOffer({ view }: { view: TodayView }) {
  const client = useQueryClient();
  const choose = useMutation({
    mutationFn: (accept: boolean) => chooseMargin(view.date, accept),
    onSettled: () => client.invalidateQueries({ queryKey: ["ritual", "today"] }),
  });
  if (!view.margin_offer || !view.night) return null;
  const slept = Math.round((Date.parse(view.night.wake_at) - Date.parse(view.night.bed_at)) / 60000);
  return (
    <section className="hoje-offer" aria-labelledby="h-margem">
      <h2 id="h-margem" className="hoje-offer__title">A noite foi de {formatMinutes(slept)}. Quer mais margem hoje?</h2>
      <p className="hoje-muted">Com 40% de margem, o Livre diminui só hoje.</p>
      <div className="hoje-offer__actions">
        <Button onClick={() => { if (!choose.isPending) choose.mutate(true); }}>Usar 40% hoje</Button>
        <Button variant="ghost" onClick={() => { if (!choose.isPending) choose.mutate(false); }}>Manter {view.margin_pct}%</Button>
      </div>
      {choose.isError && <p className="hoje-muted" role="alert">A escolha não foi gravada. Tente de novo.</p>}
    </section>
  );
}

function Plan({ view, now, stale }: { view: TodayView; now: Date; stale: ReactNode }) {
  const narrow = useNarrow();
  const [notice, setNotice] = useState("");
  const step = <NextStepCard view={view} now={now} onNotice={setNotice} />;
  return (
    <>
      {!view.window && (
        <div className="hoje-nowindow">
          <p className="hoje-muted">Para ver o que sobra, defina a janela do dia em Ajustes › Horários.</p>
          <ActionLink icon="i-tempo" to="/ajustes#horarios">Definir a janela do dia</ActionLink>
        </div>
      )}
      {stale}
      {view.calendar_connected && <GoogleFreshness status={view.calendar_status} last={view.calendar_last_success_at ?? null} code={view.calendar_last_error_code} issues={view.calendar_errors} />}
      {view.events.some(event => event.all_day) && <section aria-label="Dia inteiro"><h2>Dia inteiro</h2><ul>{view.events.filter(event => event.all_day).map((event, index) => <li key={index}>{event.title}</li>)}</ul></section>}
      <MarginOffer view={view} />
      {narrow && step}
      <DayLine view={view} now={now} blocks={eventBlocks(view)} label={lineLabel(view, now)} foot={<AgendaFoot view={view} />} />
      {!narrow && step}
      <div className="support hoje-support">
        <Tasks view={view} onDone={setNotice} />
        <Habits today={view.date}><RoomGoals today={view.date} /></Habits>
        <div className="hoje-support__col">
          <Money view={view} />
          <Rooms />
        </div>
      </div>
      <div className="hoje-toast-region" role="status">{notice && <Toast text={notice} onDone={() => setNotice("")} />}</div>
    </>
  );
}

export default function Hoje() {
  const visited = useVisit();
  const today = useToday();
  const now = useNow();
  // A volta fica na tela até a pessoa sair dela, mesmo quando a última tarefa já foi resolvida.
  const [volta, setVolta] = useState<boolean | null>(null);
  if (volta === null && today.data && visited) setVolta(isVolta(today.data));
  function leave() {
    setVolta(false);
    // O botão some com a volta: o foco vai para a manchete do Hoje, não para o body.
    window.requestAnimationFrame(() => {
      focusHeading(document.querySelector<HTMLElement>("#conteudo h1"));
    });
  }
  const view = today.data;
  useStagedEntrance("hoje", !!view && visited);
  const showVolta = !!view && visited && (volta ?? isVolta(view));
  const count = view?.carried.length ?? 0;
  // Um só cabeçalho em todos os estados: o h1 que a casca focou ao chegar continua o mesmo
  // elemento quando o dia carrega, e o título do documento acompanha a manchete (WCAG 2.4.2).
  const title = !view || !visited ? "Hoje" : showVolta ? voltaHeadline(count) : headline(view, now);
  useEffect(() => { document.title = `${title} · TomorrowPath`; }, [title]);
  const kicker = !view || !visited ? <><span><b>Hoje</b></span>{null}<AnotarButton /></> : (
    <><span><b>Hoje</b> · <DateLabel date={view.date} /> · <span className="tabular-nums">{hm(now)}</span>
      {showVolta && <> · última abertura em {shortDate(view.previous_open_on!)}</>}</span><WeatherChip /><AnotarButton /></>
  );
  const sub = !view || !visited ? undefined : showVolta
    ? (count ? view.carried.slice(0, 4).map((task) => task.title).join(" · ") : "Nenhuma tarefa de dias anteriores ficou aberta")
    : subline(view);
  let body: ReactNode;
  if (today.isPending || !visited) body = <Loading label="Carregando o dia" />;
  else if (!view) {
    body = (
      <ErrorState title="Não foi possível abrir o dia" onRetry={() => void today.refetch()}>
        O servidor local não respondeu. As tarefas e os hábitos continuam guardados.
      </ErrorState>
    );
  } else {
    const stale = today.isError ? <StaleNote when={new Date(today.dataUpdatedAt)} onRetry={() => void today.refetch()} /> : null;
    body = showVolta ? <Volta view={view} now={now} stale={stale} onLeave={leave} /> : <Plan view={view} now={now} stale={stale} />;
  }
  return <><PageHeader long={showVolta} kicker={kicker} title={title} sub={sub} />{body}</>;
}
