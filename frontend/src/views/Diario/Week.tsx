// Uma semana do Diário: sete pedras, o total, uma frase e o que a pessoa escreveu ou concluiu.
import type { ReactNode } from "react";
import { Icon } from "../../app/Icons";
import { dayLabel, dayNumber, dayState, factText, reais, roadX, weekdayShort, weekPartial, weekTitle, weekTotal, type JournalDay, type JournalWeek } from "./model";
import { Road, Stone } from "./road";

export interface DayChoice {
  selected: string | null;
  onSelect: (date: string) => void;
  /** Dias do achado escolhido, com o valor que conta para ele. */
  marks: Map<string, number>;
}

function Day({ day, selected, onSelect, marks }: { day: JournalDay } & DayChoice) {
  const mark = marks.get(day.date);
  const name = <span className="diario-day__name" aria-hidden={day.state !== "futuro" || undefined}>{dayNumber(day.date)}<small>{weekdayShort(day.date)}</small></span>;
  if (day.state === "futuro") {
    return <li className="diario-day diario-day--future"><span className="diario-day__value" /><span className="diario-day__ground" />{name}</li>;
  }
  const outline = day.state === "sem_compra" ? "dashed" : day.state === "revisar" ? "solid" : undefined;
  const stone = day.state !== "sem_dados" || day.closed;
  const label = [dayLabel(day.date), dayState(day), mark !== undefined && `destaque do achado, ${reais(mark)}`].filter(Boolean).join(", ");
  return (
    <li>
      <button type="button" className={mark === undefined ? "diario-day" : "diario-day diario-day--marked"} data-dia={day.date}
        aria-pressed={selected === day.date} onClick={() => onSelect(day.date)}>
        <span className="visually-hidden">{label}</span>
        <span className="diario-day__value tabular-nums" aria-hidden="true">{mark !== undefined && <><i>R$ </i>{reais(mark).replace(/^R\$\s/, "")}</>}</span>
        <span className="diario-day__ground">{stone && <Stone size={day.size} shape={dayNumber(day.date)} closed={day.closed} marked={mark !== undefined} outline={day.closed && !day.size ? undefined : outline} />}</span>
        {name}
      </button>
    </li>
  );
}

interface WeekProps extends DayChoice {
  week: JournalWeek;
  road: number;
  tip: boolean;
  end: boolean;
  night: boolean;
  /** Folha do dia aberta embaixo da semana, na tela estreita. */
  children?: ReactNode;
}

export default function Week({ week, road, tip, end, night, children, ...choice }: WeekProps) {
  const total = weekTotal(week);
  return (
    <li className="diario-week" data-enter="3">
      <Road from={roadX(road)} to={roadX(road + 1)} tip={tip} end={end} night={night} />
      <div className="diario-week__body">
        <div className="diario-week__head">
          <h3>{weekTitle(week.start, week.end)}</h3>
          {week.fact && <p>{factText(week.fact, week.pending_count)}</p>}
          {total && <b className="tabular-nums">{total}{weekPartial(week) && <small> parcial</small>}</b>}
        </div>
        <ol className="diario-days" aria-label={`Dias de ${weekTitle(week.start, week.end)}`}>
          {week.days.map((day) => <Day key={day.date} day={day} {...choice} />)}
        </ol>
        {week.pending_count > 0 && <p className="diario-review"><Icon name="i-revisado" />{week.pending_count} para revisar</p>}
        {week.line && <p className="diario-line">{week.line}</p>}
        {week.goals_done.map((title) => <p key={title} className="diario-goal"><Icon name="i-metas" /><span>Meta concluída: <b>{title}</b></span></p>)}
      </div>
      {children}
    </li>
  );
}
