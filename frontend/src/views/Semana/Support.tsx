// Apoio da Semana (draft semana.html; narrativa P4): "Logo ali" com o caminho para o Calendário
// (dados-do-dia, D7), os números, os hábitos e a semana que vem. Sem cartão e sem primário.
import type { CSSProperties } from "react";
import { Link } from "react-router-dom";
import ActionLink from "../../components/ActionLink";
import Glyph, { areaKey, type GlyphName } from "../Hoje/Glyph";
import { money, plural } from "../Dinheiro/model";
import { formatMinutes } from "../Tempo/Tarefas/format";
import { Icon } from "./icons";
import { dueRows, measuredDays, nextFit, type WeekView } from "./model";

export function LogoAli({ view }: { view: WeekView }) {
  const rows = dueRows(view);
  const until = view.sheet.next_days.at(-1)?.date;
  return (
    <section className="apoio__item" aria-labelledby="logo-ali">
      <h2 id="logo-ali">Logo ali</h2>
      {rows.length ? (
        <ul className="semana-rows">
          {rows.map((row) => (
            <li key={row.key}>
              <Link className="semana-rows__link" to={row.to}>
                <Icon name={row.icon} /><span>{row.label}</span><span className="semana-rows__val">{row.value}</span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="support__line">{until ? `Nada fecha nem vence até ${until.slice(8, 10)}/${until.slice(5, 7)}.` : "Nada fecha nem vence por agora."}</p>
      )}
    </section>
  );
}

export function Numbers({ view }: { view: WeekView }) {
  const { sheet } = view;
  const [top] = sheet.areas;
  const key = areaKey(top?.name);
  const current = view.week_start === view.current_week;
  const metrics = view.daily_metrics;
  // Zero aqui não informa nada: linha sem dado some e, sem nenhuma, o bloco também.
  if (!top && !sheet.done_count && !sheet.spent_cents && !sheet.pending_cents && metrics?.steps_avg == null && metrics?.resting_hr_avg == null) return null;
  return (
    <section className="apoio__item" aria-labelledby="em-numeros">
      <h2 id="em-numeros">Em números</h2>
      <ul className="semana-rows">
        {top && (
          <li>{key ? <Glyph name={`classe-${key}` as GlyphName} /> : <Icon name="tempo" />}<span>{top.name ?? "Sem área"} planejado</span><span className="semana-rows__val">{formatMinutes(top.minutes)}</span></li>
        )}
        {sheet.done_count > 0 && <li><Icon name="feito" /><span>{current ? "Feitos até agora" : "Feitos na semana"}</span><span className="semana-rows__val">{sheet.done_count}</span></li>}
        {sheet.done_count > 0 && <li><Icon name="tempo" /><span>Minutos informados por você<br />{sheet.reported_count} de {plural(sheet.done_count, "tarefa feita", "tarefas feitas")}</span><span className="semana-rows__val">{sheet.reported_count ? formatMinutes(sheet.actual_min) : "Sem relato"}</span></li>}
        {sheet.spent_cents !== 0 && <li><Icon name="gasto" /><span>{current ? "Saídas até agora" : "Saídas na semana"}</span><span className="semana-rows__val">{money(sheet.spent_cents)}</span></li>}
        {sheet.pending_cents > 0 && <li><Icon name="atencao" /><span>Saídas a revisar</span><span className="semana-rows__val">{money(sheet.pending_cents)}</span></li>}
        {metrics?.steps_avg != null && <li><Icon name="forca" /><span>Passos por dia, em média<br />{measuredDays(metrics.steps_days)}</span><span className="semana-rows__val">{metrics.steps_avg.toLocaleString("pt-BR")}</span></li>}
        {metrics?.resting_hr_avg != null && <li><Icon name="circulo" /><span>Frequência de repouso, em média<br />{measuredDays(metrics.resting_hr_days)}</span><span className="semana-rows__val">{metrics.resting_hr_avg} bpm</span></li>}
      </ul>
    </section>
  );
}

export function Habits({ view }: { view: WeekView }) {
  const { habits } = view.sheet;
  return (
    <section className="apoio__item" aria-labelledby="habitos">
      <h2 id="habitos" className={habits.length ? undefined : "visually-hidden"}>Hábitos</h2>
      {habits.length ? (
        <ul className="habits">
          {habits.map((habit) => (
            <li key={habit.name} className="habit-chip">
              {habit.paused
                ? <><Icon name="pausa" />{habit.name} pausado</>
                : <><Icon name="forca" />{habit.name}{habit.strength !== null && <b>{Math.round(habit.strength * 100)}%</b>}</>}
            </li>
          ))}
        </ul>
      ) : (
        <ActionLink icon="i-habito" to="/tempo/habitos">Criar um hábito</ActionLink>
      )}
    </section>
  );
}

export function NextWeek({ view }: { view: WeekView }) {
  const days = view.sheet.next_days;
  const planned = days.reduce((sum, day) => sum + day.planned_min, 0);
  const dueInvoice = days.some((day) => day.dues.includes("fatura_vence"));
  const fit = nextFit(view.sheet);
  return (
    <section className="apoio__item" aria-labelledby="semana-que-vem">
      <h2 id="semana-que-vem">Semana que vem</h2>
      <ol className="pw" aria-hidden="true">
        {days.map((day) => (
          <li key={day.date} className="pw__d">
            <span className="pw__m">{day.dues.length > 0 && <Icon name="vencimento" />}</span>
            <span className="pw__win" style={{ "--busy": day.window_min ? Math.min(day.planned_min / day.window_min, 1) : 0 } as CSSProperties} />
            {day.date.slice(8, 10)}
          </li>
        ))}
      </ol>
      {(planned > 0 || dueInvoice) && <p className="support__line">
        {planned > 0 && <><b>{formatMinutes(planned)}</b> já planejadas.</>}
        {dueInvoice && " A fatura vence nesta semana."}
      </p>}
      <p className="support__fit">
        <span className="support__verdict"><Icon name={fit.icon} />{fit.text}</span>
        {fit.note && <span className="support__note">{fit.note}</span>}
        {fit.links.includes("horarios") && <ActionLink icon="i-tempo" to="/ajustes/horarios">Informar horários</ActionLink>}
        {fit.links.includes("metas") && <ActionLink icon="i-metas" to="/metas">Ver em Metas</ActionLink>}
      </p>
    </section>
  );
}
