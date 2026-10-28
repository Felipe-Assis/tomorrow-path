// Semana (F-24): manchete, sete janelas, a revisão em três fases e o apoio (narrativa §3.3; draft
// semana.html). Semana e fase ficam na URL (03 §7): /semana?inicio=2026-10-19&etapa=rever.
import { Fragment, useEffect, useState, type ReactNode } from "react";
import { useSearchParams } from "react-router-dom";
import Button from "../../components/Button";
import ErrorState from "../../components/ErrorState";
import PageHeader from "../../components/PageHeader";
import { hm } from "../Hoje/model";
import { Loading, useNarrow } from "../Hoje/shared";
import { useWeek } from "./api";
import { addDays, headline, kicker, mondayOf, subline, type WeekView } from "./model";
import Review, { type Screen } from "./Review";
import Rascunho from "./Rascunho";
import Stage, { type StageView } from "./Stage";
import { Habits, LogoAli, NextWeek, Numbers } from "./Support";
import "../Metas/Kit.css";
import "../Hoje/Hoje.css";
import "./Semana.css";

const SCREENS: Screen[] = ["limpar", "rever", "planejar", "curta"];

function localToday(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());
}

function useWide(): boolean {
  const query = "(min-width: 1024px)";
  const [wide, setWide] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const list = window.matchMedia(query);
    const change = () => setWide(list.matches);
    list.addEventListener("change", change);
    return () => list.removeEventListener("change", change);
  }, []);
  return wide;
}

function savedScreen(view: WeekView): Screen {
  const review = view.review;
  if (!review) return "limpar";
  if (review.finished_at) return "fim";
  return review.mode === "curta" ? "curta" : review.step;
}

function Body({ view, stale, draftText }: { view: WeekView; stale: ReactNode; draftText: string | null }) {
  const [params, setParams] = useSearchParams();
  const narrow = useNarrow();
  const wide = useWide();
  const asked = params.get("etapa") as Screen | null;
  const saved = savedScreen(view);
  const screen: Screen = saved === "fim" ? "fim" : asked && SCREENS.includes(asked) ? asked : saved;
  const mode: StageView = params.get("vista") === "faixas" ? "faixas" : "janelas";
  function set(key: string, value: string | null) {
    const next = new URLSearchParams(params);
    if (value === null) next.delete(key);
    else next.set(key, value);
    setParams(next, { replace: true });
  }
  const review = <Review key={view.week_start} view={view} screen={screen} draftText={draftText} onScreen={(to) => set("etapa", to === "fim" ? null : to)} />;
  return (
    <>
      {stale}
      {narrow && review}
      <Stage view={view} mode={mode} wide={wide} onMode={(value) => set("vista", value === "janelas" ? null : value)} />
      <div className="focus-row">
        {!narrow && review}
        <LogoAli view={view} />
      </div>
      <div className="semana-apoio">
        <Numbers view={view} />
        <Habits view={view} />
        <NextWeek view={view} />
      </div>
    </>
  );
}

export default function Semana() {
  const [params, setParams] = useSearchParams();
  const [draft, setDraft] = useState<{ period: string; text: string } | null>(null);
  const asked = params.get("inicio");
  const start = asked && /^\d{4}-\d{2}-\d{2}$/.test(asked) && !Number.isNaN(Date.parse(asked)) ? mondayOf(asked) : mondayOf(localToday());
  const week = useWeek(start);
  const view = week.data;
  const title = view ? headline(view) : "Semana";
  useEffect(() => { document.title = `${title} · TomorrowPath`; }, [title]);
  const period = kicker(start);
  const current = view ? view.week_start === view.current_week : true;
  function goto(value: string | null) {
    const next = new URLSearchParams();
    if (value) next.set("inicio", value);
    setParams(next);
  }
  const header = (
    <PageHeader
      long={!!view}
      kicker={<>
        <span><b>Semana</b> · <span className="headline__long">{period.long}</span><span className="headline__short">{period.short}</span></span>
        <span className="semana-nav">
          <Button variant="ghost" onClick={() => goto(addDays(start, -7))}>Semana anterior</Button>
          {!current && <Button variant="ghost" onClick={() => goto(null)}>Esta semana</Button>}
        </span>
      </>}
      title={title}
      sub={view ? subline(view).map(([value, label], index) => (
        <Fragment key={label}>{index > 0 && " · "}<span className="nowrap">{value && <b>{value}</b>}{value ? ` ${label}` : label}</span></Fragment>
      )) : undefined}
    />
  );
  let body;
  if (week.isPending) body = <Loading label="Carregando a semana" />;
  else if (!view) {
    body = (
      <ErrorState title="Não foi possível abrir a semana" action={<Button onClick={() => void week.refetch()}>Tentar de novo</Button>}>
        O servidor local não respondeu. Tarefas, gastos e a revisão continuam guardados.
      </ErrorState>
    );
  } else {
    const stale = week.isError ? (
      <p className="hoje-stale" role="status">
        Não foi possível atualizar. Os números são das {hm(new Date(week.dataUpdatedAt))}.
        <Button variant="ghost" onClick={() => void week.refetch()}>Atualizar agora</Button>
      </p>
    ) : null;
    body = <Body key={view.week_start} view={view} stale={stale} draftText={draft?.period === start ? draft.text : null} />;
  }
  return (
    <>
      {header}
      <Rascunho key={start} kind="semana" period={start} onUse={text => setDraft({ period: start, text })} />
      {body}
    </>
  );
}
