// Hoje (F-22): manchete, linha do dia, próximo passo e apoio (narrativa §3.1; draft hoje.html).
// Depois de dias sem abrir e com tarefas de dias anteriores, a mesma rota mostra a volta
// (draft modo-volta.html). O céu vivo é da 2.10: o palco reserva o lugar dele, vazio.
import { useState, type ReactNode } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import Button, { ButtonLink } from "../../components/Button";
import ErrorState from "../../components/ErrorState";
import PageHeader from "../../components/PageHeader";
import { chooseMargin, markTask, refreshDay, useNow, useToday, useVisit } from "./api";
import { formatMinutes, headline, hm, isVolta, nextStep, subline, type TodayView } from "./model";
import { DateLabel, DayLine, Toast, WeatherChip } from "./parts";
import { AgendaFoot, AnotarButton, Loading, StaleNote, eventBlocks, lineLabel, useNarrow } from "./shared";
import { Habits, Money, Rooms, Tasks } from "./Support";
import Volta from "./Volta";
import "./Hoje.css";

function NextStepCard({ view, now, onNotice }: { view: TodayView; now: Date; onNotice: (text: string) => void }) {
  const client = useQueryClient();
  const step = nextStep(view, now);
  const done = useMutation({
    mutationFn: () => markTask(step.kind === "task" ? step.task : view.tasks[0], "feita"),
    onSuccess: async () => { await refreshDay(client); if (step.kind === "task") onNotice(`${step.task.title} marcada como feita.`); },
    onError: () => void refreshDay(client),
  });
  let action: ReactNode = null;
  if (step.kind === "task") action = <Button variant="primary" onClick={() => { if (!done.isPending) done.mutate(); }}>Marcar como feita</Button>;
  if (step.kind === "empty") action = <Button variant="primary" aria-haspopup="dialog" onClick={() => document.dispatchEvent(new CustomEvent("tp:anotar"))}>Anotar tarefa</Button>;
  if (step.kind === "close") action = <ButtonLink variant="primary" to="/hoje/encerrar">Encerrar o dia</ButtonLink>;
  if (step.kind === "closed") action = <ButtonLink to="/hoje/encerrar">Ver o encerramento</ButtonLink>;
  return (
    <section className="next-step" aria-labelledby="h-proximo">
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
      <PageHeader
        kicker={<><span><b>Hoje</b> · <DateLabel date={view.date} /> · <span className="tabular-nums">{hm(now)}</span></span><WeatherChip /><AnotarButton /></>}
        title={<>{headline(view)}</>}
        sub={subline(view)}
      />
      {!view.window && <p className="hoje-muted">Para ver o que sobra, defina a janela do dia em <Link to="/ajustes#horarios">Ajustes › Horários</Link>.</p>}
      {stale}
      <MarginOffer view={view} />
      {narrow && step}
      <DayLine view={view} now={now} blocks={eventBlocks(view)} label={lineLabel(view, now)} foot={<AgendaFoot view={view} />} />
      {!narrow && step}
      <div className="support hoje-support">
        <Tasks view={view} onDone={setNotice} />
        <Habits today={view.date} />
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
      const title = document.querySelector<HTMLElement>("#conteudo h1");
      if (title) { title.tabIndex = -1; title.focus(); }
    });
  }
  if (today.isPending || !visited) {
    return <><PageHeader kicker={<><b>Hoje</b><AnotarButton /></>} title="Hoje" /><Loading label="Carregando o dia" /></>;
  }
  if (today.isError && !today.data) {
    return (
      <>
        <PageHeader kicker={<><b>Hoje</b><AnotarButton /></>} title="Hoje" />
        <ErrorState title="Não foi possível abrir o dia" onRetry={() => void today.refetch()}>
          O servidor local não respondeu. As tarefas e os hábitos continuam guardados.
        </ErrorState>
      </>
    );
  }
  const view = today.data;
  const stale = today.isError ? <StaleNote when={new Date(today.dataUpdatedAt)} onRetry={() => void today.refetch()} /> : null;
  return (volta ?? isVolta(view))
    ? <Volta view={view} now={now} stale={stale} onLeave={leave} />
    : <Plan view={view} now={now} stale={stale} />;
}
