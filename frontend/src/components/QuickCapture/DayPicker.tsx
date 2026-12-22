import { useState } from "react";
import Button from "../Button";
import { Icon } from "../../app/Icons";
import { choiceDate, dayPage, dayShort, pageDays, type Choice } from "./draft";

/** Hoje, Amanhã, Sem data e os outros dias, de cinco em cinco. A página acompanha o destino. */
export default function DayPicker({ today, value, onPick, days = true }: {
  today: string;
  value: string | null;
  onPick: (choice: Choice) => void;
  /** Na lista colada, os outros dias ficam na própria linha. */
  days?: boolean;
}) {
  const [turned, setTurned] = useState<{ from: string | null; page: number } | null>(null);
  const page = turned && turned.from === value ? turned.page : dayPage(value, today);
  const turn = (step: number) => { if (page + step >= 0) setTurned({ from: value, page: page + step }); };
  return <fieldset className="quick-capture__choice"><legend>{days ? "Para quando" : "Para quando, nas linhas sem dia"}</legend>
    <div className="quick-capture__options">
      {(["Hoje", "Amanhã", "Sem data"] as const).map((when) => <Button key={when} aria-pressed={choiceDate(when, today) === value} onClick={() => onPick(when)}>{when}</Button>)}
    </div>
    {days && <div className="quick-capture__days">
      <Button variant="ghost" className="quick-capture__turn quick-capture__turn--back" aria-label="Dias anteriores" aria-disabled={page === 0 || undefined} onClick={() => turn(-1)}><Icon name="i-chevron" /></Button>
      {pageDays(today, page).map((date) => <Button key={date} aria-pressed={date === value} onClick={() => onPick(date)}>{dayShort(date, today)}</Button>)}
      <Button variant="ghost" className="quick-capture__turn" aria-label="Próximos dias" onClick={() => turn(1)}><Icon name="i-chevron" /></Button>
    </div>}
  </fieldset>;
}
