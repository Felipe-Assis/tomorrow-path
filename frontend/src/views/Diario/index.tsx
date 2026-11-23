// Diário: a estrada olhada de trás (spec 09/11, W-1). Uma coluna à esquerda: a entrada mais recente
// no arco, depois os dias sobre a estrada. O SVG é decorativo; a lista real de dias é o <ol>.
import { useEffect } from "react";
import { useStagedEntrance } from "../../app/entrance";
import { Icon } from "../../app/Icons";
import ActionLink from "../../components/ActionLink";
import Button from "../../components/Button";
import EmptyState from "../../components/EmptyState";
import ErrorState from "../../components/ErrorState";
import PageHeader from "../../components/PageHeader";
import { moneyRound, monthName, capital } from "../Ano/model";
import { useNow } from "../Hoje/api";
import { MOODS } from "../Hoje/model";
import { focusHeading, Loading, StaleNote } from "../Hoje/shared";
import { money } from "../Dinheiro/model";
import { useJournal } from "./api";
import { CairnMark, Portal, Road, StoneMark, TIP_Y, Ticks, Walker } from "./road";
import {
  chapters, dayLabel, dayNumber, headline, headlineMonth, isNight, mergeJournal, roadGap, roadX, seasonArt, stoneX, weekdayShort,
  type Chapter, type JournalDay,
} from "./model";
import "./Diario.css";

const MOOD_LABEL = Object.fromEntries(MOODS.map(([value, label]) => [value, label.toLowerCase()])) as Record<string, string>;

function Quiet({ day }: { day: JournalDay }) {
  const spend = day.largest_spend;
  const name = spend ? (spend.category ?? spend.description) : "";
  return (
    <ul className="diario-quiet tabular-nums">
      {day.tasks_done > 0 && (
        <li><Icon name="i-tarefa" /><span aria-hidden="true">{day.tasks_done}</span>
          <span className="visually-hidden">{day.tasks_done === 1 ? "1 tarefa feita" : `${day.tasks_done} tarefas feitas`}</span></li>
      )}
      {day.habits_done > 0 && (
        <li><Ticks count={day.habits_done} /><span aria-hidden="true">{day.habits_done}</span>
          <span className="visually-hidden">{day.habits_done === 1 ? "1 hábito marcado" : `${day.habits_done} hábitos marcados`}</span></li>
      )}
      {day.mood && (
        <li><span className="diario-sky" aria-hidden="true" /><span className="visually-hidden">Humor </span>{MOOD_LABEL[day.mood]}</li>
      )}
      {spend && (
        <li title={spend.description}>
          <Icon name="i-saida" />
          <span aria-hidden="true">{moneyRound(spend.amount_cents)} {name}</span>
          <span className="visually-hidden">Maior compra de {money(spend.amount_cents)}, {name}, {spend.description}</span>
        </li>
      )}
      {day.goals_done.map((title) => <li key={title}><Icon name="i-metas" />Meta concluída: {title}</li>)}
      {day.months_closed.map((month) => <li key={month}><Icon name="i-mes" />{capital(monthName(month))} fechado</li>)}
    </ul>
  );
}

interface EntryProps {
  day: JournalDay;
  hero?: boolean;
  road: number;
  gap?: number;
  night?: boolean;
  today?: string;
  end?: boolean;
}

function Entry({ day, hero = false, road, gap = 0, night = false, end = false, today }: EntryProps) {
  const from = roadX(road);
  const to = roadX(road + 1);
  const className = ["diario-entry", hero ? "diario-entry--hero" : "", day.mood ? `diario-entry--${day.mood}` : ""].filter(Boolean).join(" ");
  return (
    <li className={className} style={gap ? { "--road-gap": `${gap}px` } as React.CSSProperties : undefined} data-enter={hero ? "2" : "3"}>
      <div className="diario-road" aria-hidden="true">
        <Road from={from} to={to} tip={hero} end={end} />
        {hero && <Walker x={from} night={night} />}
        <div className="diario-marks" style={{ "--mark-x": stoneX(from), "--mark-top": hero ? `calc(${TIP_Y}% + 6px)` : "6px" } as React.CSSProperties}>
          {day.goals_done.length > 0 && <CairnMark />}
          {day.closed && <StoneMark date={day.date} />}
          {day.habits_done > 0 && <Ticks count={day.habits_done} />}
        </div>
      </div>
      <div className="diario-entry__body">
        <time className="diario-numeral" dateTime={day.date}>
          <span aria-hidden="true">
            <span className="diario-numeral__day">{dayNumber(day.date)}</span>
            <span className="diario-numeral__weekday">{weekdayShort(day.date)}</span>
          </span>
          <span className="visually-hidden">{dayLabel(day.date)}{day.closed ? ", dia encerrado" : ""}</span>
        </time>
        <div className="diario-entry__text">
          {day.line && <p className="diario-line">{day.line}</p>}
          <Quiet day={day} />
          {hero && !day.closed && today === day.date && <ActionLink icon="i-diario" to="/hoje/encerrar">Encerrar o dia</ActionLink>}
        </div>
      </div>
    </li>
  );
}

function ChapterBand({ chapter, road, headingId }: { chapter: Chapter; road: number; headingId: string }) {
  const to = roadX(road + 1);
  const art = seasonArt(chapter.month.month);
  const stones = chapter.month.stones;
  return (
    <header className="diario-chapter" data-enter="3">
      <div className="diario-road" aria-hidden="true">
        <Road from={roadX(road)} to={to} />
        {chapter.month.closed && <Portal x={to} />}
      </div>
      <div className="diario-chapter__band">
        <div>
          <h2 id={headingId}>{chapter.label}</h2>
          <p className="muted tabular-nums">
            {stones > 0 && `${stones} ${stones === 1 ? "pedra" : "pedras"}.`}{chapter.month.closed && " Mês fechado."}
          </p>
        </div>
        <img className="diario-chapter__art" alt="" width={768} height={320} loading="lazy" src={`${art}-768x320.png`}
          srcSet={`${art}-390x260.png 390w, ${art}-768x320.png 768w`} sizes="(max-width: 719px) 180px, 300px" />
      </div>
    </header>
  );
}

export default function Diario() {
  const query = useJournal();
  const journal = query.data ? mergeJournal(query.data.pages) : null;
  const now = useNow();
  useStagedEntrance("diario", !!journal);
  const title = journal ? headline(journal) : "Diário";
  useEffect(() => { document.title = `${title} · TomorrowPath`; }, [title]);
  const closed = journal && headlineMonth(journal)?.closed;
  const header = <PageHeader long={!!journal?.days.length} kicker={<b>Diário</b>} title={title} sub={closed ? "Mês fechado" : undefined} />;

  if (query.isPending) return <div className="diario">{header}<Loading label="Carregando o diário" /></div>;
  if (!journal) {
    return (
      <div className="diario">
        {header}
        <ErrorState title="Não foi possível abrir o diário" action={<Button onClick={() => void query.refetch()}>Tentar de novo</Button>}>
          O servidor local não respondeu. Os dias continuam guardados.
        </ErrorState>
      </div>
    );
  }
  if (!journal.days.length) {
    return (
      <div className="diario">
        {header}
        <EmptyState art="10-diario-vazio" title="Nenhum dia encerrado ainda" action={{ label: "Encerrar o dia", to: "/hoje/encerrar" }}>
          Cada dia que você encerra aparece aqui, com a linha que escreveu sobre ele.
        </EmptyState>
      </div>
    );
  }

  // Os dias novos entram acima do botão (que some na última página): o foco vai para o primeiro deles,
  // para a leitura seguir de onde parou.
  async function more() {
    const before = journal?.days.length ?? 0;
    const result = await query.fetchNextPage();
    if (result.isError) return;
    requestAnimationFrame(() => focusHeading(document.querySelectorAll<HTMLElement>(".diario-days > li")[before] ?? null));
  }

  let road = 0;
  const groups = chapters(journal);
  const night = isNight(now);
  return (
    <div className="diario">
      {header}
      {query.isError && <StaleNote when={new Date(query.dataUpdatedAt)} onRetry={() => void query.refetch()} />}
      {groups.map((chapter, g) => {
        const headingId = `diario-mes-${chapter.month.month}`;
        const band = g > 0 && <ChapterBand chapter={chapter} road={road} headingId={headingId} />;
        if (band) road += 1;
        return (
          <section key={chapter.month.month} aria-labelledby={headingId}>
            {band || <h2 className="visually-hidden" id={headingId}>{chapter.label}</h2>}
            <ol className="diario-days">
              {chapter.days.map((day, i) => {
                const previous = i > 0 ? chapter.days[i - 1] : undefined;
                const oldest = !query.hasNextPage && g === groups.length - 1 && i === chapter.days.length - 1;
                const entry = <Entry key={day.date} day={day} hero={g === 0 && i === 0} road={road} night={night} today={journal.today} end={oldest}
                  gap={previous ? roadGap(previous.date, day.date) : 0} />;
                road += 1;
                return entry;
              })}
            </ol>
          </section>
        );
      })}
      {query.hasNextPage && (
        <div className="diario-more">
          <Button variant="ghost" disabled={query.isFetchingNextPage} onClick={() => void more()}>
            {query.isFetchingNextPage ? "Buscando mais dias…" : "Ver mais dias"}
          </Button>
        </div>
      )}
      <p className="visually-hidden" role="status">{`${journal.days.length} ${journal.days.length === 1 ? "dia" : "dias"} na lista.`}</p>
    </div>
  );
}
