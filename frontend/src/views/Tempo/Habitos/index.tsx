// Tempo › Hábitos (F-23, F-04): força, pausa e versão mínima, sem contagem de dias (ADR-09;
// 01 Princípio 4). Tela de área no kit (MASTER §5.2): manchete, palco com a lista e os sete dias,
// próximo passo com o único primário. Marcar responde no lugar (MASTER §5.3, regra 3).
import { useEffect, useState } from "react";
import { ApiError } from "../../../api/client";
import Button from "../../../components/Button";
import EmptyState from "../../../components/EmptyState";
import ErrorState from "../../../components/ErrorState";
import PageHeader from "../../../components/PageHeader";
import { useHabits, useMark, usePause, useStaleDay, type Mark } from "./api";
import HabitDialog from "./HabitDialog";
import {
  DAY_STATE_TEXT,
  dayState,
  frequencyText,
  headline,
  longDate,
  missedNotice,
  pauseText,
  percent,
  periodText,
  shortDate,
  subtitle,
  weekdayShort,
  type DayState,
  type Habit,
} from "./model";
import "./Habitos.css";

// Ícones do kit (ui-kit.html, <defs>; i-forca de docs/design/drafts/hoje.html), 26/10/2026.
const PATHS = {
  concluido: <><circle cx="12" cy="12" r="8.5" /><path d="m8 12.5 2.8 2.8L16 9.5" /></>,
  pausa: <><circle cx="12" cy="12" r="9" /><path d="M9 8v8M15 8v8" /></>,
  atencao: <><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5v5.5M12 16.4v.1" /></>,
  forca: <path d="M4 20V10M12 20V6M20 20V3M2 20h20" />,
} as const;

function Glyph({ name }: { name: keyof typeof PATHS }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      {PATHS[name]}
    </svg>
  );
}

function useNarrow(): boolean {
  const query = "(max-width: 719px)";
  const [narrow, setNarrow] = useState(() => typeof window !== "undefined" && window.matchMedia(query).matches);
  useEffect(() => {
    const media = window.matchMedia(query);
    const update = () => setNarrow(media.matches);
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  return narrow;
}

const MARCAVEIS: DayState[] = ["feito", "minimo", "sem-registro", "aberto"];

function DayStrip({ habit, today, onToggle }: { habit: Habit; today: string; onToggle: (date: string, mark: Mark) => void }) {
  return (
    <ol className="habit-days" aria-label={`Últimos 7 dias de ${habit.name}`}>
      {habit.days.map((day) => {
        const state = dayState(habit, day, today);
        const marked = state === "feito" || state === "minimo";
        const label = `${longDate(day.date)}, ${DAY_STATE_TEXT[state]}`;
        return (
          <li key={day.date} className="habit-days__day">
            <button
              type="button"
              className={`habit-day habit-day--${state}`}
              aria-label={label}
              aria-pressed={MARCAVEIS.includes(state) ? marked : undefined}
              disabled={!MARCAVEIS.includes(state)}
              aria-current={day.date === today ? "date" : undefined}
              onClick={() => onToggle(day.date, marked ? null : "feito")}
            >
              {state === "feito" && <Glyph name="concluido" />}
              {state === "pausado" && <Glyph name="pausa" />}
            </button>
            <span className="habit-days__label" aria-hidden="true">
              {weekdayShort(day.date)}
              <span className="tabular-nums">{day.date.slice(8)}</span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}

function HabitRow({ habit, today, onEdit }: { habit: Habit; today: string; onEdit: (habit: Habit) => void }) {
  const mark = useMark();
  const pause = usePause();
  const stale = useStaleDay(today);
  const [failed, setFailed] = useState<null | (() => void)>(null);
  const current = habit.days[habit.days.length - 1].result;
  const notice = missedNotice(habit);
  const period = periodText(habit);

  function toggle(date: string, next: Mark) {
    const run = () => {
      setFailed(null);
      mark.mutate({ habit, date, mark: next }, { onError: () => setFailed(() => run) });
    };
    run();
  }

  function markToday(next: Mark) {
    if (!stale()) toggle(today, next);
  }

  function togglePause() {
    if (!stale()) pause.mutate({ habit, today });
  }

  const meta = [habit.trigger, frequencyText(habit.frequency_n, habit.frequency_days)]
    .filter(Boolean)
    .join(" · ");

  return (
    <li className={habit.paused ? "habit-row habit-row--paused" : "habit-row"}>
      <div className="habit-row__head">
        <h3 className="habit-row__name">{habit.name}</h3>
        <p className="habit-row__meta">{meta}</p>
        {habit.minimum && <p className="habit-row__meta">Versão mínima: {habit.minimum}</p>}
      </div>
      <p className="habit-row__force">
        <span className="habit-row__force-label"><Glyph name="forca" />força</span>
        <span className="habit-row__force-value tabular-nums">{percent(habit.strength)}</span>
        <span className="habit-row__meter" aria-hidden="true">
          <span style={{ inlineSize: `${Math.round(habit.strength * 100)}%` }} />
        </span>
        {period && <span className="habit-row__period tabular-nums">{period}</span>}
      </p>
      <DayStrip habit={habit} today={today} onToggle={toggle} />
      {habit.paused ? (
        <div className="habit-row__paused">
          <span className="status-pill status-pill--neutral"><Glyph name="pausa" />Pausado</span>
          <p>{pauseText(habit)}</p>
        </div>
      ) : (
        notice && (
          <p className="notice notice--attention">
            <Glyph name="atencao" />
            <span>{notice}</span>
          </p>
        )
      )}
      {failed && (
        <p className="notice notice--attention habit-row__error" role="alert">
          <Glyph name="atencao" />
          <span>Não deu para salvar a marca de {habit.name}. A marca anterior voltou.</span>
          <Button onClick={failed}>Tentar de novo</Button>
        </p>
      )}
      {pause.isError && (
        <p className="notice notice--attention habit-row__error" role="alert">
          <Glyph name="atencao" />
          <span>{pause.error instanceof ApiError ? pause.error.message : "Não deu para salvar a pausa."}</span>
        </p>
      )}
      <div className="habit-row__actions">
        {habit.paused ? (
          <Button aria-label={`Retomar ${habit.name}`} onClick={togglePause} disabled={pause.isPending}>
            Retomar
          </Button>
        ) : (
          <>
            <Button className="habit-mark" aria-label={`Feito hoje, ${habit.name}`} aria-pressed={current === "feito"} onClick={() => markToday(current === "feito" ? null : "feito")}>
              <Glyph name="concluido" />Feito hoje
            </Button>
            {habit.minimum && (
              <Button className="habit-mark" aria-label={`Versão mínima, ${habit.name}`} aria-pressed={current === "minimo"} onClick={() => markToday(current === "minimo" ? null : "minimo")}>
                Versão mínima
              </Button>
            )}
            <Button variant="ghost" aria-label={`Pausar ${habit.name}`} onClick={togglePause} disabled={pause.isPending}>
              Pausar
            </Button>
          </>
        )}
        <Button variant="ghost" aria-label={`Editar ${habit.name}`} onClick={() => onEdit(habit)}>
          Editar
        </Button>
      </div>
    </li>
  );
}

function Legend() {
  const items: [DayState, string][] = [["feito", "feito"], ["minimo", "versão mínima"], ["sem-registro", "sem registro"], ["pausado", "pausado"]];
  return (
    <ul className="habit-legend" aria-label="Legenda dos dias">
      {items.map(([state, text]) => (
        <li key={state}>
          <span className={`habit-day habit-day--${state} habit-day--sample`} aria-hidden="true">
            {state === "feito" && <Glyph name="concluido" />}
            {state === "pausado" && <Glyph name="pausa" />}
          </span>
          {text}
        </li>
      ))}
    </ul>
  );
}

function NextStep({ onCreate }: { onCreate: () => void }) {
  return (
    <section className="next-step" aria-labelledby="habitos-novo">
      <div className="next-step__body">
        <h2 className="next-step__title" id="habitos-novo">Começar um hábito novo</h2>
        <p className="next-step__meta">Um nome, o que vem antes e o mínimo que ainda conta.</p>
      </div>
      <div className="next-step__actions">
        <Button variant="primary" onClick={onCreate}>Criar hábito</Button>
      </div>
    </section>
  );
}

function Content({ create, edit }: { create: () => void; edit: (habit: Habit) => void }) {
  const query = useHabits();
  const narrow = useNarrow();

  if (query.isPending) {
    return (
      <>
        <PageHeader kicker="Tempo" title="Hábitos" />
        <div className="stage" aria-busy="true">
          <p className="visually-hidden" role="status">Buscando os hábitos…</p>
          <div className="stage__frame skeleton" aria-hidden="true">
            <span className="skeleton__line" /><span className="skeleton__line" /><span className="skeleton__line" />
          </div>
        </div>
      </>
    );
  }

  if (query.isError && !query.data) {
    return (
      <>
        <PageHeader kicker="Tempo" title="Hábitos" />
        <ErrorState title="Não deu para abrir os hábitos" onRetry={() => void query.refetch()}>
          O servidor local não respondeu. Nenhuma marca foi perdida. Confira se o TomorrowPath está aberto no PC.
        </ErrorState>
      </>
    );
  }

  const { date: today, habits } = query.data;
  const kicker = <><b>Tempo</b><span aria-hidden="true">·</span><span>{longDate(today)}</span></>;

  if (habits.length === 0) {
    return (
      <>
        <PageHeader kicker={kicker} title="Hábitos" />
        <EmptyState art="01-hoje-dia-livre" title="Nenhum hábito ainda" action={{ label: "Criar hábito", onClick: create }}>
          A força de um hábito sobe com cada dia feito, e um dia sem marca não apaga o que veio antes.
        </EmptyState>
      </>
    );
  }

  const next = <NextStep onCreate={create} />;
  const updated = new Intl.DateTimeFormat("pt-BR", { hour: "2-digit", minute: "2-digit" }).format(query.dataUpdatedAt);

  return (
    <>
      <PageHeader kicker={kicker} title={headline(habits)} sub={subtitle(habits)} long />
      {query.isError && (
        <p className="notice notice--attention habit-stale" role="status">
          <Glyph name="atencao" />
          <span>Não deu para atualizar os hábitos. A lista é de hoje às {updated}.</span>
          <Button onClick={() => void query.refetch()}>Tentar de novo</Button>
        </p>
      )}
      {narrow && next}
      <section className="stage" aria-labelledby="habitos-lista">
        <div className="stage__frame habit-frame">
          <h2 className="visually-hidden" id="habitos-lista">Hábitos de hoje, {shortDate(today)}</h2>
          <ul className="habit-rows">
            {habits.map((habit) => (
              <HabitRow key={habit.id} habit={habit} today={today} onEdit={edit} />
            ))}
          </ul>
          <Legend />
        </div>
      </section>
      {!narrow && next}
    </>
  );
}

export default function Habitos() {
  const [dialog, setDialog] = useState<{ open: boolean; habit?: Habit }>({ open: false });
  // A folha fica no mesmo lugar da árvore quando a lista sai do vazio, para não abrir duas vezes.
  return (
    <>
      <Content create={() => setDialog({ open: true })} edit={(habit) => setDialog({ open: true, habit })} />
      <HabitDialog open={dialog.open} habit={dialog.habit} onClose={() => setDialog({ open: false })} />
    </>
  );
}
