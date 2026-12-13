// Diário: semanas com achados (spec 13/12). Cada semana mostra o gasto dos sete dias; os achados dizem
// o que os dias têm em comum e a folha conta um dia só. Funciona sem nenhum dia encerrado.
import { useEffect, useState, type FormEvent } from "react";
import { useStagedEntrance } from "../../app/entrance";
import { Icon } from "../../app/Icons";
import { currentMonth } from "../../app/month";
import ActionLink from "../../components/ActionLink";
import Button, { ButtonLink } from "../../components/Button";
import EmptyState from "../../components/EmptyState";
import ErrorState from "../../components/ErrorState";
import PageHeader from "../../components/PageHeader";
import { ledgerSearch } from "../Dinheiro/model";
import { useNow } from "../Hoje/api";
import { Loading, StaleNote } from "../Hoje/shared";
import { useJournal, useMonthWeeks } from "./api";
import DaySheet from "./DaySheet";
import {
  findingText, firstDay, headline, HOW_WE_COUNT, importedUntil, isNight, monthTitle, openRange, roadX, seasonArt, weekOf,
  type Finding, type JournalMonth, type JournalView,
} from "./model";
import { Road, Stone } from "./road";
import Week, { type DayChoice } from "./Week";
import "./Diario.css";

/** Meses recolhidos à vista; os outros esperam o "Ver mais meses". */
const COLLAPSED_SHOWN = 3;

function useWide(): boolean {
  const query = "(min-width: 1200px)";
  const [wide, setWide] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const list = window.matchMedia(query);
    const change = () => setWide(list.matches);
    list.addEventListener("change", change);
    return () => list.removeEventListener("change", change);
  }, []);
  return wide;
}

const dayButton = (date: string) => document.querySelector<HTMLElement>(`[data-dia="${date}"]`);

/** Lanterna dos achados; desenho desta tela, fora do sprite comum. */
const Lantern = () => <svg className="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M9 5a3 3 0 0 1 6 0M7 8h10l-1 11H8ZM6 21h12M12 11v4" /></svg>;

function Findings({ findings, today, chosen, onChoose }: { findings: Finding[]; today: string; chosen: number; onChoose: (index: number) => void }) {
  return (
    <fieldset className="diario-findings" data-enter="2">
      <legend className="visually-hidden">Achados</legend>
      {findings.map((finding, index) => {
        const { title, detail } = findingText(finding, today);
        return (
          <label key={finding.kind}>
            <input type="radio" name="achado" checked={chosen === index} onChange={() => onChoose(index)} />
            <Lantern />
            <span><strong>{title}</strong><small className="tabular-nums">{detail}</small></span>
          </label>
        );
      })}
    </fieldset>
  );
}

function Legend({ view, marked }: { view: JournalView; marked: boolean }) {
  const days = view.weeks.flatMap((week) => week.days);
  return (
    <ul className="diario-legend" aria-label="Legenda das pedras">
      {days.some((day) => day.size) && <><li><Stone size={1} />menos gasto</li><li><Stone size={4} shape={1} />mais gasto</li></>}
      {marked && <li><Stone size={2} marked />dia do achado escolhido</li>}
      {days.some((day) => day.closed) && <li><Stone size={2} shape={2} closed />dia encerrado</li>}
      {days.some((day) => day.state === "sem_compra") && <li><Stone size={0} outline="dashed" />sem compra</li>}
      {days.some((day) => day.state === "revisar") && <li><Stone size={0} outline="solid" />para revisar</li>}
    </ul>
  );
}

function JumpForm({ today, onJump }: { today: string; onJump: (date: string) => void }) {
  const [date, setDate] = useState("");
  function submit(event: FormEvent) {
    event.preventDefault();
    if (date) onJump(date);
  }
  return (
    <form className="diario-jump" id="diario-data" onSubmit={submit}>
      <label htmlFor="diario-data-campo">Data</label>
      <input className="field__control tabular-nums" id="diario-data-campo" type="date" required autoFocus min="2000-01-01" max={today} value={date} onChange={(event) => setDate(event.target.value)} />
      <Button type="submit">Abrir o dia</Button>
    </form>
  );
}

interface MonthProps extends DayChoice {
  month: JournalMonth;
  view: JournalView;
  first: boolean;
  /** Último mês à vista: a estrada termina nele. */
  last: boolean;
  open: boolean;
  onToggle: () => void;
  road: number;
  night: boolean;
  /** Dia escolhido fora das pedras (data, dia anterior ou seguinte): traz a semana para a tela. */
  reveal: string | null;
  sheet: (date: string) => React.ReactNode;
}

function Month({ month, view, first, last, open, onToggle, road, night, reveal, sheet, ...choice }: MonthProps) {
  const ready = view.weeks.filter((week) => week.month === month.month);
  const query = useMonthWeeks(month.month, open && !ready.length);
  const weeks = ready.length ? ready : query.data;
  useEffect(() => {
    const button = weeks && reveal ? dayButton(reveal) : null;
    if (!button) return;
    const { top, bottom } = button.getBoundingClientRect();
    if (top < 0 || bottom > window.innerHeight) button.scrollIntoView({ block: "center" });
  }, [weeks, reveal]);
  const id = `diario-mes-${month.month}`;
  const title = monthTitle(month.month, view.today);
  const art = seasonArt(month.month);
  const marked = [...choice.marks.keys()].filter((date) => weekOf(date).month === month.month).length;
  const picked = choice.selected && weekOf(choice.selected);
  const orphan = open && weeks && picked && picked.month === month.month && !weeks.some((week) => week.start === picked.start);
  return (
    <section aria-labelledby={id}>
      {first ? <h2 className="visually-hidden" id={id}>{title}</h2> : (
        <header className="diario-month">
          <Road from={roadX(road)} to={roadX(road + 1)} end={last && !open} />
          <div>
            <h2 id={id}>{title}</h2>
            <p className="muted">{[
              month.weeks === 1 ? "1 semana" : `${month.weeks} semanas`,
              month.stones > 0 && (month.stones === 1 ? "1 dia encerrado" : `${month.stones} dias encerrados`),
              month.closed && "mês fechado",
              !open && marked > 0 && (marked === 1 ? "1 dia do achado" : `${marked} dias do achado`),
            ].filter(Boolean).join(" · ")}</p>
            <Button variant="ghost" className="diario-month__toggle" aria-expanded={open} onClick={onToggle}>
              <span>{open ? "Recolher" : "Ver as semanas"}<span className="visually-hidden"> de {title.toLowerCase()}</span></span><Icon name="i-chevron" />
            </Button>
          </div>
          <img alt="" width={768} height={320} loading="lazy" src={`${art}-768x320.png`} />
        </header>
      )}
      {orphan && sheet(choice.selected!)}
      {open && (weeks ? (
        <ol className="diario-weeks">
          {weeks.map((week, index) => (
            <Week key={week.start} week={week} road={road + (first ? 0 : 1) + index} tip={first && index === 0} end={last && index === weeks.length - 1} night={night} {...choice}>
              {picked && picked.start === week.start && sheet(choice.selected!)}
            </Week>
          ))}
        </ol>
      ) : query.isError ? (
        <ErrorState title="Não foi possível abrir as semanas" onRetry={() => void query.refetch()}>O servidor local não respondeu.</ErrorState>
      ) : <Loading label={`Carregando ${title}`} />)}
    </section>
  );
}

function Weeks({ view }: { view: JournalView }) {
  const wide = useWide();
  const night = isNight(useNow());
  const [chosen, setChosen] = useState(0);
  const [toggled, setToggled] = useState<Map<string, boolean>>(() => new Map());
  const [all, setAll] = useState(false);
  const [jumping, setJumping] = useState(false);
  // `acted`: a pessoa escolheu o dia; antes disso, a tela larga mostra o mais novo com algo.
  const [choice, setChoice] = useState<{ date: string; reveal: boolean } | null>(null);
  const finding = view.findings[chosen] ?? view.findings[0];
  const selected = choice?.date ?? (wide ? firstDay(view) : null);
  const marks = new Map(finding?.days.map((day) => [day.date, day.cents]));
  const isOpen = (month: string) => toggled.get(month) ?? view.weeks.some((week) => week.month === month);
  const toggle = (month: string, open: boolean) => setToggled((current) => new Map(current).set(month, open));
  const title = headline(view, finding);
  useEffect(() => { document.title = `${title} · TomorrowPath`; }, [title]);

  function select(date: string, reveal: boolean) {
    const { month } = weekOf(date);
    if (reveal && view.months.some((item) => item.month === month)) {
      toggle(month, true);
      setAll(true);
    }
    setChoice({ date, reveal });
  }
  const pick = (date: string) => (!wide && date === selected ? setChoice(null) : select(date, false));
  function leave() {
    const button = selected ? dayButton(selected) : null;
    if (!wide) setChoice(null);
    (button ?? document.querySelector<HTMLElement>(".diario-actions button"))?.focus();
  }
  const sheet = (date: string) => <DaySheet date={date} today={view.today} side={wide} choice={choice} onSelect={(next) => select(next, true)} onLeave={leave} />;

  const collapsed = view.months.filter((month) => !isOpen(month.month));
  const hidden = all ? [] : collapsed.slice(COLLAPSED_SHOWN);
  const months = view.months.filter((month) => !hidden.includes(month));
  const lost = selected && !months.some((month) => month.month === weekOf(selected).month && isOpen(month.month));
  const range = openRange(view);
  const until = importedUntil(view);
  let road = 0;
  return (
    <div className="diario">
      <div className="diario-top">
        <PageHeader long kicker={<span><b>Diário</b>{range && ` · ${range}`}{until && ` · ${until}`}</span>} title={title} />
        <div className="diario-actions">
          <Button aria-expanded={jumping} aria-controls="diario-data" onClick={() => setJumping(!jumping)}><Icon name="i-mes" />Ir para uma data</Button>
          {!view.today_closed && <ButtonLink to="/hoje/encerrar"><Icon name="i-diario" />Escrever sobre hoje</ButtonLink>}
        </div>
      </div>
      {jumping && <JumpForm today={view.today} onJump={(date) => { setJumping(false); select(date, true); }} />}
      {view.findings.length > 0 && <Findings findings={view.findings} today={view.today} chosen={view.findings.indexOf(finding)} onChoose={setChosen} />}
      <div className="diario-aux">
        <Legend view={view} marked={marks.size > 0} />
        <details className="diario-how">
          <summary><Icon name="i-info" />Como calculamos</summary>
          {finding && <p>{findingText(finding, view.today).how}</p>}
          <p>{HOW_WE_COUNT}</p>
        </details>
      </div>
      {view.pending_month && (
        <ActionLink icon="i-revisado" to={`/dinheiro/lancamentos?${ledgerSearch({ month: view.pending_month, state: "revisar", accountId: null, categoryId: null })}`}>
          {view.pending_count === 1 ? "1 lançamento" : `${view.pending_count} lançamentos`} para revisar
        </ActionLink>
      )}
      <div className="diario-cols">
        <div className="diario-main">
          {!wide && lost && sheet(selected)}
          {months.map((month, index) => {
            const open = isOpen(month.month);
            const start = road;
            road += (index ? 1 : 0) + (open ? month.weeks : 0);
            return <Month key={month.month} month={month} view={view} first={index === 0} last={index === months.length - 1} open={index === 0 || open} onToggle={() => toggle(month.month, !open)}
              road={start} night={night} reveal={wide && choice?.reveal ? choice.date : null} selected={selected} onSelect={pick} marks={marks} sheet={wide ? () => null : sheet} />;
          })}
          {hidden.length > 0 && <Button variant="ghost" className="diario-older" onClick={() => setAll(true)}>{hidden.length === 1 ? "Ver mais 1 mês" : `Ver mais ${hidden.length} meses`}</Button>}
        </div>
        {wide && selected && sheet(selected)}
      </div>
    </div>
  );
}

export default function Diario() {
  const query = useJournal();
  const view = query.data;
  const empty = !view?.months.length;
  useStagedEntrance("diario", !!view);
  useEffect(() => { if (empty) document.title = "Diário · TomorrowPath"; }, [empty]);
  const header = <PageHeader title="Diário" />;

  if (query.isPending) return <div className="diario">{header}<Loading label="Carregando o diário" /></div>;
  if (!view) {
    return (
      <div className="diario">
        {header}
        <ErrorState title="Não foi possível abrir o diário" onRetry={() => void query.refetch()}>O servidor local não respondeu. Os dias continuam guardados.</ErrorState>
      </div>
    );
  }
  if (empty) {
    return (
      <div className="diario">
        {header}
        <EmptyState art="10-diario-vazio" title="Nenhum dia para mostrar ainda" action={{ label: "Importar fatura ou extrato", to: `/mes/${currentMonth(new Date())}/importacao` }}
          more={<ActionLink icon="i-diario" to="/hoje/encerrar">Escrever sobre hoje</ActionLink>}>
          Com uma fatura, o Diário já mostra as compras de cada dia.
        </EmptyState>
      </div>
    );
  }
  return (
    <>
      {query.isError && <StaleNote when={new Date(query.dataUpdatedAt)} onRetry={() => void query.refetch()} />}
      <Weeks view={view} />
    </>
  );
}
