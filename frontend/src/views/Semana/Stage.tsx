// Palco da Semana (draft semana.html, zona 2): as sete janelas com o tempo planejado por classe no
// chão e, a partir de 1024 px, as faixas a um toque (decisão 42). Enter ou toque abre o dia em folha.
import { useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import ActionLink from "../../components/ActionLink";
import Button, { ButtonLink } from "../../components/Button";
import Glyph, { areaKey, type GlyphName } from "../Hoje/Glyph";
import { money } from "../Dinheiro/model";
import { formatMinutes } from "../Tempo/Tarefas/format";
import Sheet from "../Metas/Sheet";
import { dayAria, dayLong, dayShort, share, type DaySheet, type WeekView } from "./model";

export type StageView = "janelas" | "faixas";

const HEIGHT = 140;

function catOf(name: string | null | undefined): string | undefined {
  const key = areaKey(name);
  return key ? `vida-${key}` : undefined;
}

/** Escala do dia: a janela de Ajustes › Horários; sem ela, o dia mais cheio, sem inventar %. */
function scaleOf(day: DaySheet, fallback: number): number {
  return day.window_min ?? fallback;
}

interface Layer { key: string; cat?: string; top: number }

function layers(day: DaySheet, scale: number): Layer[] {
  const parts = [
    ...(day.agenda_min ? [{ key: "agenda", cat: undefined, minutes: day.agenda_min }] : []),
    ...day.areas.map((area, index) => ({ key: `a${index}`, cat: catOf(area.name), minutes: area.minutes })),
  ];
  let sum = 0;
  return parts.map((part) => {
    sum += part.minutes;
    return { key: part.key, cat: part.cat, top: HEIGHT * (1 - Math.min(sum / scale, 1)) };
  });
}

function crest(top: number, index: number): string {
  const lift = Math.min(5, HEIGHT - top);
  const mid = index % 2 ? 68 : 50;
  const y = top.toFixed(1);
  const up = (top - lift).toFixed(1);
  return `M0 ${y} C${mid * 0.45} ${y} ${mid * 0.6} ${up} ${mid} ${up} S${(100 + mid) / 2} ${y} 100 ${(top - lift / 2).toFixed(1)}`;
}

function Land({ day, scale }: { day: DaySheet; scale: number }) {
  const list = layers(day, scale);
  // A colina mais alta primeiro; as de baixo cobrem a parte de baixo dela.
  return (
    <svg className="week__fill sj__land" viewBox={`0 0 100 ${HEIGHT}`} preserveAspectRatio="none" aria-hidden="true" focusable="false">
      {[...list].reverse().map((layer, index) => {
        const line = crest(layer.top, index);
        return (
          <g key={layer.key} className="cat-hill" data-cat={layer.cat}>
            <path className="sj__hill" d={`${line} V${HEIGHT} H0Z`} />
            <path className="sj__gap" vectorEffect="non-scaling-stroke" d={line} />
            <path className="sj__crest" vectorEffect="non-scaling-stroke" d={line} />
          </g>
        );
      })}
    </svg>
  );
}

function Windows({ view, onOpen }: { view: WeekView; onOpen: (day: DaySheet) => void }) {
  const { days } = view.sheet;
  const fallback = Math.max(600, ...days.map((day) => day.planned_min));
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const [active, setActive] = useState(() => Math.max(0, days.findIndex((day) => day.state === "hoje")));
  function move(event: KeyboardEvent, index: number) {
    const keys: Record<string, number> = { ArrowRight: index + 1, ArrowLeft: index - 1, Home: 0, End: days.length - 1 };
    if (!(event.key in keys)) return;
    event.preventDefault();
    const next = Math.min(days.length - 1, Math.max(0, keys[event.key]));
    setActive(next);
    refs.current[next]?.focus();
  }
  return (
    <ol className="week week--reveal sj" aria-label={`Janelas da semana, de ${dayLong(days[0].date)} a ${dayLong(days[6].date)}`}>
      {days.map((day, index) => {
        const pct = share(day);
        const scale = scaleOf(day, fallback);
        const busy = Math.min(day.planned_min / scale, 1);
        const top = layers(day, scale).at(-1)?.top ?? HEIGHT;
        const [name, number] = dayShort(day.date).split(" ");
        return (
          <li key={day.date} className={`week__day sj__d${day.state === "hoje" ? " week__day--today" : ""}${day.state === "futuro" ? " sj__d--futuro" : ""}`}
            aria-current={day.state === "hoje" ? "date" : undefined} style={{ "--i": index } as CSSProperties}>
            <button type="button" ref={(element) => { refs.current[index] = element; }} className="week__window sj__win"
              tabIndex={index === active ? 0 : -1} aria-label={dayAria(day)} aria-haspopup="dialog"
              onFocus={() => setActive(index)} onKeyDown={(event) => move(event, index)}
              onClick={() => onOpen(day)} style={{ "--busy": busy } as CSSProperties}>
              <span className="sj__pct" aria-hidden="true">{pct === null ? "—" : <>{pct}<small> %</small></>}</span>
              <Land day={day} scale={scale} />
              {day.state === "hoje" && <i className="sj__sun" style={{ "--sun-y": 1 - top / HEIGHT } as CSSProperties} />}
            </button>
            <span className="week__name sj__name" aria-hidden="true">{name} <b>{number}</b>{day.state === "hoje" && <span className="sj__today">hoje</span>}</span>
            <span className="week__busy sj__hours" aria-hidden="true">{formatMinutes(day.planned_min)}</span>
          </li>
        );
      })}
    </ol>
  );
}

/** Variante B (Faixas): uma linha por dia, a faixa da janela com o tempo por classe e as colunas
 *  de saídas e feitos. Sem a agenda (2.1), as tarefas não têm hora: a faixa mostra quanto ocupam. */
function Bands({ view, onOpen }: { view: WeekView; onOpen: (day: DaySheet) => void }) {
  const { days } = view.sheet;
  const fallback = Math.max(600, ...days.map((day) => day.planned_min));
  return (
    <table className="bands">
      <caption className="visually-hidden">Planejado, saídas e feitos por dia</caption>
      <thead>
        <tr><th scope="col">Dia</th><th scope="col"><span className="visually-hidden">Parte do dia planejada</span></th><th scope="col">Planejado</th><th scope="col">Saídas</th><th scope="col">Feitos</th></tr>
      </thead>
      <tbody>
        {days.map((day) => {
          const scale = scaleOf(day, fallback);
          const pct = share(day);
          return (
            <tr key={day.date} className={`bands__row${day.state === "hoje" ? " bands__row--today" : ""}`}>
              <th scope="row">
                <button type="button" className="bands__day" aria-haspopup="dialog" onClick={() => onOpen(day)}>
                  {dayShort(day.date)}{day.state === "hoje" && <span className="sj__today">hoje</span>}
                </button>
              </th>
              <td className="bands__track-cell">
                <div className={`bands__track${day.state === "futuro" ? " bands__track--futuro" : ""}`} aria-hidden="true">
                  <div className="class-bar bands__bar" style={{ width: `${Math.min(day.planned_min / scale, 1) * 100}%` }}>
                    {day.agenda_min ? <span className="class-bar__seg bands__agenda" style={{ "--share": day.agenda_min } as CSSProperties} /> : null}
                    {day.areas.map((area, index) => (
                      <span key={index} className="class-bar__seg" data-cat={catOf(area.name)} style={{ "--share": area.minutes } as CSSProperties} />
                    ))}
                  </div>
                </div>
                {pct !== null && <span className="bands__pct">{pct} %</span>}
              </td>
              <td>{formatMinutes(day.planned_min)}</td>
              <td>{day.state === "futuro" ? "—" : money(day.spent_cents)}</td>
              <td>{day.state === "futuro" ? "—" : day.state === "hoje" ? `${day.done_count} até agora` : day.done_count}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

function DaySheetDialog({ day, onClose, fallback }: { day: DaySheet | null; onClose: () => void; fallback: () => HTMLElement | null }) {
  const pct = day ? share(day) : null;
  return (
    <Sheet open={!!day} title={day ? `${dayLong(day.date)}${day.state === "hoje" ? ", hoje" : ""}` : ""} onClose={onClose} fallbackFocus={fallback}>
      {day && <>
        <p className="sheet__ctx">
          {pct === null ? `${formatMinutes(day.planned_min)} planejadas` : `${pct} % do dia planejado · ${formatMinutes(day.planned_min)} de ${formatMinutes(day.window_min!)}`}
        </p>
        <dl className="sheet__nums">
          {day.agenda_min ? <div className="sheet__num"><dt>Agenda</dt><dd>{formatMinutes(day.agenda_min)}</dd></div> : null}
          {day.areas.map((area, index) => <div key={index} className="sheet__num"><dt>{area.name ?? "Sem área"}</dt><dd>{formatMinutes(area.minutes)}</dd></div>)}
          {day.state !== "futuro" && <>
            <div className="sheet__num"><dt>Feitos</dt><dd>{day.state === "hoje" ? `${day.done_count} até agora` : day.done_count}</dd></div>
            <div className="sheet__num"><dt>Saídas</dt><dd>{money(day.spent_cents)}</dd></div>
            {day.pending_cents > 0 && <div className="sheet__num"><dt>A revisar</dt><dd>{money(day.pending_cents)}</dd></div>}
          </>}
        </dl>
        <div className="sheet__actions">
          {day.state === "hoje"
            ? <ButtonLink variant="primary" to="/hoje">Abrir o Hoje</ButtonLink>
            : <ButtonLink variant="primary" to={`/mes/${day.date.slice(0, 7)}?dia=${day.date}`}>Ver no calendário</ButtonLink>}
          <Button variant="ghost" onClick={(event) => event.currentTarget.closest("dialog")?.close()}>Fechar</Button>
        </div>
      </>}
    </Sheet>
  );
}

export default function Stage({ view, mode, wide, onMode }: { view: WeekView; mode: StageView; wide: boolean; onMode: (mode: StageView) => void }) {
  const [open, setOpen] = useState<DaySheet | null>(null);
  const stage = useRef<HTMLElement>(null);
  const shown = wide ? mode : "janelas";
  const { sheet } = view;
  const busiest = sheet.days.reduce((best, day) => (day.planned_min > best.planned_min ? day : best), sheet.days[0]);
  const empty = sheet.planned_count === 0 && sheet.planned_min === 0;
  return (
    <section className="stage semana-stage" aria-labelledby="sj-titulo" ref={stage} data-enter="2">
      <h2 className="visually-hidden" id="sj-titulo">Planejado por dia</h2>
      {wide && (
        <div className="semana-stage__top">
          <div className="segmented" role="group" aria-label="Forma da semana">
            <button type="button" className="segmented__option" aria-pressed={shown === "janelas"} onClick={() => onMode("janelas")}>Janelas</button>
            <button type="button" className="segmented__option" aria-pressed={shown === "faixas"} onClick={() => onMode("faixas")}>Faixas</button>
          </div>
        </div>
      )}
      <p className="visually-hidden">
        {empty ? "Nenhuma tarefa planejada nesta semana." : `O dia mais cheio é ${dayLong(busiest.date)}, com ${formatMinutes(busiest.planned_min)} planejadas.`}
        {shown === "janelas" ? " As setas passam de um dia ao outro, e Enter abre o detalhe." : ""}
      </p>
      <div className="stage__frame semana-stage__frame">
        {shown === "janelas" ? <Windows view={view} onOpen={setOpen} /> : <Bands view={view} onOpen={setOpen} />}
        {empty && <p className="semana-stage__empty">Nenhuma tarefa planejada nesta semana.</p>}
      </div>
      <div className="stage__foot sj-foot">
        {sheet.unestimated_count > 0 && <p className="support__line">{sheet.unestimated_count === 1 ? "1 tarefa planejada sem estimativa." : `${sheet.unestimated_count} tarefas planejadas sem estimativa.`}</p>}
        {sheet.areas.length > 0 && (
          <ul className="cat-list" aria-label="Planejado por classe na semana">
            {sheet.areas.map((area) => {
              const key = areaKey(area.name);
              return (
                <li key={area.name ?? "sem-area"} className="cat-chip" data-cat={key ? `vida-${key}` : undefined}>
                  {key && <Glyph name={`classe-${key}` as GlyphName} />}{area.name ?? "Sem área"}<span className="cat-chip__num">{formatMinutes(area.minutes)}</span>
                </li>
              );
            })}
          </ul>
        )}
        {!sheet.calendar_connected && (
          <div className="semana-agenda-off"><p>A agenda do Google ainda não está conectada. Por enquanto, o planejado conta só as tarefas.</p><ActionLink icon="i-ajustes" to="/ajustes">Ver em Ajustes</ActionLink></div>
        )}
        {shown === "janelas" && (
          <details className="table-view sj-table">
            <summary>Ver em tabela</summary>
            <div className="table-scroll"><table>
              <caption className="visually-hidden">Planejado, parte do dia, saídas e feitos por dia</caption>
              <thead><tr><th scope="col">Dia</th><th scope="col">Planejado</th><th scope="col">Do dia</th><th scope="col">Saídas</th><th scope="col">Feitos</th></tr></thead>
              <tbody>
                {sheet.days.map((day) => {
                  const pct = share(day);
                  return (
                    <tr key={day.date}>
                      <th scope="row">{dayShort(day.date)}{day.state === "hoje" ? " (hoje)" : ""}</th>
                      <td>{formatMinutes(day.planned_min)}</td>
                      <td>{pct === null ? "—" : `${pct} %`}</td>
                      <td>{day.state === "futuro" ? "—" : money(day.spent_cents)}</td>
                      <td>{day.state === "futuro" ? "—" : day.state === "hoje" ? `${day.done_count} até agora` : day.done_count}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table></div>
          </details>
        )}
      </div>
      <DaySheetDialog day={open} onClose={() => setOpen(null)} fallback={() => stage.current?.querySelector<HTMLElement>("button") ?? null} />
    </section>
  );
}
