// A folha do dia: o que foi comprado, dormido, feito e escrito. Fica ao lado das semanas na tela larga
// e embaixo da semana na estreita.
import { useEffect, useRef } from "react";
import { Icon } from "../../app/Icons";
import Button from "../../components/Button";
import ErrorState from "../../components/ErrorState";
import { money, plural } from "../Dinheiro/model";
import { MOODS } from "../Hoje/model";
import { focusHeading, Loading } from "../Hoje/shared";
import { categoryIcon, categorySlug } from "../Mes/model";
import { addDays } from "../Semana/model";
import { formatMinutes } from "../Tempo/Tarefas/format";
import { useJournalDay } from "./api";
import { dayLabel, dayNumber, monthTitle, pendingText, storeName, weekdayName, type JournalDayView } from "./model";

const SHOWN = 6;
const MOOD_LABEL = new Map<string, string>(MOODS.map(([value, label]) => [value, label.toLowerCase()]));

function Purchase({ item }: { item: JournalDayView["purchases"][number] }) {
  return (
    <li>
      <Icon name={item.refund ? "i-estorno" : categoryIcon(categorySlug(item.category ?? ""))} />
      <span className="diario-sheet__name">
        {storeName(item.name)}
        {item.refund ? <small>estorno</small> : !item.category && <small>A identificar</small>}
        {item.installments && <small>{item.estimated ? `em ${item.installments} vezes, total estimado; faltam parcelas para confirmar` : `em ${item.installments} vezes`}</small>}
      </span>
      <b>{item.refund && "+"}{money(item.cents)}</b>
    </li>
  );
}

function Purchases({ day }: { day: JournalDayView }) {
  const count = day.purchases.filter((item) => !item.refund).length;
  const rest = day.purchases.slice(SHOWN);
  return (
    <>
      {day.purchases.length > 0 && (
        <ul className="diario-sheet__list tabular-nums">
          {day.purchases.slice(0, SHOWN).map((item, index) => <Purchase key={index} item={item} />)}
        </ul>
      )}
      {rest.length > 0 && (
        <details className="diario-sheet__more">
          <summary>Ver mais {rest.length}</summary>
          <ul className="diario-sheet__list tabular-nums">{rest.map((item, index) => <Purchase key={index} item={item} />)}</ul>
        </details>
      )}
      {day.purchases.length > 0 && <p className="diario-sheet__total tabular-nums"><span>{count ? plural(count, "compra", "compras") : "Desconta do gasto"}</span><b>{money(day.total_cents)}</b></p>}
      {day.state === "sem_compra" && !day.purchases.length && <p className="diario-sheet__note">Nenhuma compra neste dia.</p>}
      {day.state === "sem_dados" && <p className="diario-sheet__note">A importação não cobre este dia.</p>}
      {day.pending_count > 0 && <p className="diario-sheet__note">{pendingText(day.pending_count)}</p>}
    </>
  );
}

function Facts({ day }: { day: JournalDayView }) {
  const mood = day.mood && MOOD_LABEL.get(day.mood);
  if (day.sleep_minutes === null && !day.habits.length && !day.tasks_done && !day.goals_done.length && !mood) return null;
  return (
    <ul className="diario-sheet__list diario-sheet__facts">
      {day.sleep_minutes !== null && <li><Icon name="i-lua" /><span>Sono</span><b>{formatMinutes(day.sleep_minutes)}</b></li>}
      {day.habits.map((habit) => <li key={habit.name}><Icon name="i-habito" /><span>{habit.name}</span><b>{habit.minimum ? "versão mínima" : "feito"}</b></li>)}
      {day.tasks_done > 0 && <li><Icon name="i-tarefa" /><span>Tarefas</span><b>{day.tasks_done === 1 ? "1 feita" : `${day.tasks_done} feitas`}</b></li>}
      {day.goals_done.map((title) => <li key={title}><Icon name="i-metas" /><span>{title}</span><b>meta concluída</b></li>)}
      {mood && <li><span className="diario-sky" aria-hidden="true" /><span>Dia</span><b>{mood}</b></li>}
    </ul>
  );
}

interface DaySheetProps {
  date: string;
  today: string;
  side: boolean;
  /** A escolha da pessoa, nova a cada vez, mesmo no mesmo dia; nula na abertura, que não muda o foco. */
  choice: object | null;
  onSelect: (date: string) => void;
  onLeave: () => void;
}

export default function DaySheet({ date, today, side, choice, onSelect, onLeave }: DaySheetProps) {
  const query = useJournalDay(date);
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => { if (choice) focusHeading(title.current); }, [date, choice]);
  const day = query.data;
  const before = addDays(date, -1);
  const after = addDays(date, 1);
  return (
    <section className={["diario-sheet", side && "diario-sheet--side", day?.mood && `diario-sheet--${day.mood}`].filter(Boolean).join(" ")} aria-labelledby="diario-dia"
      onKeyDown={(event) => { if (event.key === "Escape") { event.stopPropagation(); onLeave(); } }}>
      <header className="diario-sheet__head">
        <Button variant="ghost" aria-label={`Dia anterior, ${dayLabel(before)}`} onClick={() => onSelect(before)}><Icon name="i-chevron" /></Button>
        <h2 id="diario-dia" ref={title}>
          <span className="visually-hidden">{dayLabel(date)}</span>
          <span className="diario-sheet__number" aria-hidden="true">{dayNumber(date)}</span>
          <small aria-hidden="true">{weekdayName(date)} · {monthTitle(date.slice(0, 7), today).toLowerCase()}</small>
        </h2>
        <Button variant="ghost" aria-label={`Dia seguinte, ${dayLabel(after)}`} disabled={after > today} onClick={() => onSelect(after)}><Icon name="i-chevron" /></Button>
      </header>
      {day ? (
        <>
          {day.line && <p className="diario-line">{day.line}</p>}
          <Purchases day={day} />
          <Facts day={day} />
        </>
      ) : query.isPending ? <Loading label="Carregando o dia" /> : (
        <ErrorState title="Não foi possível abrir o dia" action={<Button onClick={() => void query.refetch()}>Tentar de novo</Button>}>O servidor local não respondeu.</ErrorState>
      )}
    </section>
  );
}
