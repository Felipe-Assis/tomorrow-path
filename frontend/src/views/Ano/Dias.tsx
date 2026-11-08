// Ano › Dias (draft ano-dias.html; DD "Ano › Dias"; decisão 18): uma célula por dia. A escala de gastos
// tem o zero separado e cinco faixas fixas; "Tudo" é a média das camadas com dado, não uma nota.
// A camada Agenda ainda não tem dado, nem com o Google Agenda conectado, e diz isso (decisão 47).
import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Link } from "react-router-dom";
import Button from "../../components/Button";
import { money } from "../Dinheiro/model";
import { Icon, type IconName } from "./icons";
import { capital, dayLevel, monthName, plural, type Layer, type YearDay, type YearView } from "./model";

const LAYERS: { key: Layer; label: string; icon: IconName | null }[] = [
  { key: "gastos", label: "Gastos", icon: "gasto" }, { key: "agenda", label: "Agenda", icon: "agenda" },
  { key: "feito", label: "Feito", icon: "feito" }, { key: "habitos", label: "Hábitos", icon: "habitos" },
  { key: "tudo", label: "Tudo", icon: null },
];

const NOTES: Record<Layer, string> = {
  gastos: "Saídas revisadas por dia em cinco faixas: menos de R$ 100, R$ 250, R$ 500, R$ 1.000 e a partir de R$ 1.000.",
  agenda: "A agenda ainda não entra na visão do ano. Nenhum dia tem esse dado, mesmo com o Google Agenda conectado.",
  feito: "Tarefas registradas como feitas em cada dia.",
  habitos: "Quantidade de hábitos registrados em cada dia.",
  // Sem "escuro" ou "claro": na Noite a escala inverte e o dia cheio é o mais claro.
  tudo: "Quanto mais forte a cor, mais cheio o dia. Junta gastos, feito e hábitos. A agenda fica de fora.",
};

const WEEKDAYS = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];

export function dayText(day: YearDay, today: string): string {
  const [year, month, date] = day.date.split("-").map(Number);
  const weekday = WEEKDAYS[new Date(Date.UTC(year, month - 1, date)).getUTCDay()];
  const head = `${day.date.slice(8, 10)}/${day.date.slice(5, 7)}, ${weekday}`;
  if (day.saidas_cents === null) return `${head}: ainda não chegou`;
  const parts = [
    day.saidas_cents ? money(day.saidas_cents) : "Nenhuma saída",
    day.done_count ? plural(day.done_count, "tarefa feita", "tarefas feitas") : "nenhuma tarefa feita",
    day.habit_count ? plural(day.habit_count, "hábito", "hábitos") : "nenhum hábito",
  ];
  return `${head}${day.date === today ? " (hoje)" : ""}: ${parts.join(" · ")}`;
}

function position(day: YearDay, first: number) {
  const [year, month, date] = day.date.split("-").map(Number);
  const index = Math.round((Date.UTC(year, month - 1, date) - Date.UTC(year, 0, 1)) / 86_400_000);
  const weekday = (new Date(Date.UTC(year, month - 1, date)).getUTCDay() + 6) % 7;
  return { "--w": Math.floor((index + first) / 7), "--d": weekday, "--m": month, "--dm": date } as React.CSSProperties;
}

export function Days({ view }: { view: YearView }) {
  const [params, setParams] = useSearchParams();
  const asked = params.get("camada") as Layer | null;
  const layer: Layer = asked && LAYERS.some((item) => item.key === asked) ? asked : "gastos";
  const first = (new Date(Date.UTC(view.year, 0, 1)).getUTCDay() + 6) % 7;
  const todayMonth = view.through ? Number(view.through.slice(5, 7)) : 1;
  const [month, setMonth] = useState(todayMonth);
  const [date, setDate] = useState(view.through ? Number(view.through.slice(8, 10)) : 1);
  const [found, setFound] = useState<string | null>(null);
  const max = new Date(Date.UTC(view.year, month, 0)).getUTCDate();
  function choose(value: Layer) {
    const next = new URLSearchParams(params);
    if (value === "gastos") next.delete("camada");
    else next.set("camada", value);
    setParams(next, { replace: true });
  }
  function consult() {
    const key = `${view.year}-${String(month).padStart(2, "0")}-${String(Math.min(date, max)).padStart(2, "0")}`;
    const day = view.days.find((item) => item.date === key);
    setFound(day ? dayText(day, view.today) : null);
  }
  return (
    <section className="ano-panel ano-heat" data-layer={layer} aria-labelledby="ano-dias">
      <div className="ano-section-head">
        <h2 id="ano-dias">Os dias de {view.year}</h2>
        <span className="ano-section-head__note">Uma célula por dia</span>
      </div>
      <div className="segmented ano-layers" role="group" aria-label="Camada">
        {LAYERS.map((item) => (
          <button key={item.key} type="button" className="segmented__option" aria-pressed={layer === item.key} onClick={() => choose(item.key)}>
            {item.icon && <Icon name={item.icon} />}{item.label}
          </button>
        ))}
      </div>
      <p className="ano-heat__legend" aria-hidden="true">
        {/* A Agenda não tem dado (decisão 47): sem escala de pouco a muito que nada usa. */}
        {layer !== "agenda" && <><span>pouco</span><span className="ano-heat__steps"><i /><i /><i /><i /><i /></span><span>muito</span></>}
        <span><i className="ano-key ano-key--none" />sem registro ou zero</span>
        <span><i className="ano-key ano-key--future" />ainda não chegou</span>
        <span><i className="ano-key ano-key--today" />hoje</span>
      </p>
      <div className="ano-heat__scroll" tabIndex={0} role="region" aria-label="Grade dos dias">
        <div className="ano-heat__grid" role="img" aria-label={`Os dias de ${view.year}, camada ${LAYERS.find((item) => item.key === layer)!.label}. Os valores de cada dia estão em "Consultar um dia" e em "Tudo em tabela".`}>
          {Array.from({ length: 12 }, (_, i) => (
            <span key={i} className="ano-heat__mo" style={{ "--m": i + 1, "--w": Math.floor(((Date.UTC(view.year, i, 1) - Date.UTC(view.year, 0, 1)) / 86_400_000 + first) / 7) } as React.CSSProperties}>
              {monthName(`${view.year}-${String(i + 1).padStart(2, "0")}`).slice(0, 3)}
            </span>
          ))}
          {["seg", "qua", "sex", "dom"].map((label) => (
            <span key={label} className="ano-heat__wd" style={{ "--d": ["seg", "ter", "qua", "qui", "sex", "sáb", "dom"].indexOf(label) } as React.CSSProperties}>{label}</span>
          ))}
          {view.days.map((day) => {
            const level = dayLevel(day, layer);
            const future = day.saidas_cents === null;
            return (
              <span key={day.date} title={dayText(day, view.today)}
                className={`ano-heat__cell${future ? " is-future" : ""}${day.date === view.today ? " is-today" : ""}`}
                data-level={future ? undefined : level ?? "none"} style={position(day, first)} />
            );
          })}
        </div>
      </div>
      <form className="ano-heat__consult" onSubmit={(event) => { event.preventDefault(); consult(); }}>
        <div className="field">
          <label className="field__label" htmlFor="ano-dia-mes">Mês</label>
          <select id="ano-dia-mes" value={month} onChange={(event) => { setMonth(Number(event.target.value)); setFound(null); }}>
            {Array.from({ length: 12 }, (_, i) => <option key={i} value={i + 1}>{capital(monthName(`${view.year}-${String(i + 1).padStart(2, "0")}`))}</option>)}
          </select>
        </div>
        <div className="field">
          <label className="field__label" htmlFor="ano-dia-dia">Dia</label>
          <select id="ano-dia-dia" value={Math.min(date, max)} onChange={(event) => { setDate(Number(event.target.value)); setFound(null); }}>
            {Array.from({ length: max }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}
          </select>
        </div>
        <Button type="submit">Consultar um dia</Button>
      </form>
      <p className="ano-heat__found" role="status">{found ?? ""}</p>
      <p className="ano-heat__note">{NOTES[layer]}</p>
    </section>
  );
}

export function DaysSupport({ view }: { view: YearView }) {
  const current = view.through ? view.months[Number(view.through.slice(5, 7)) - 1] : null;
  if (!current || current.saidas_cents === null) return null;
  const name = monthName(current.month);
  const open = current.state !== "fechado";
  return (
    <section className="ano-support__item" aria-labelledby="ano-mes-agora">
      <div className="ano-section-head"><h2 id="ano-mes-agora">{capital(name)} {open ? "até agora" : "fechado"}</h2></div>
      <p className="ano-support__lead">Saídas de {money(current.saidas_cents)}</p>
      {view.fixed_day && <p className="ano-muted">O dia {view.fixed_day.day} reúne {money(view.fixed_day.amount_cents)} de contas fixas.</p>}
      <Link className="support__more" to={`/mes/${current.month}`}>Abrir o calendário de {name}</Link>
    </section>
  );
}

export function DaysTable({ view }: { view: YearView }) {
  return (
    <details className="table-view">
      <summary>Tudo em tabela</summary>
      {view.months.map((month) => (
        <details key={month.month} className="table-view fold ano-days-month">
          <summary>{capital(monthName(month.month))}</summary>
          <div className="table-scroll" tabIndex={0} role="region" aria-label={`${capital(monthName(month.month))} em tabela`}>
            <table>
              <caption className="visually-hidden">Dias de {monthName(month.month)} de {view.year}</caption>
              <thead><tr><th scope="col">Dia</th><th scope="col">Registros</th></tr></thead>
              <tbody>
                {view.days.filter((day) => day.date.startsWith(month.month)).map((day) => (
                  <tr key={day.date}><th scope="row">{Number(day.date.slice(8, 10))}</th><td>{dayText(day, view.today).split(": ")[1]}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      ))}
    </details>
  );
}
