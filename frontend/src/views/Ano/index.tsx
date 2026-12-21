// Ano (F-43; V-3): almanaque com quatro visões, Meses, Dias, Dinheiro e Prateleira (V§6 6.4). Ano e
// visão ficam na URL (03 §7): /ano/2026?visao=dias. Dias e Dinheiro são telas de verdade dentro da
// casca, para o dono avaliar (decisão 18). Pergunta da tela: como está sendo o ano? (narrativa §3.9)
import { useEffect, type ReactNode } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Icon as AppIcon } from "../../app/Icons";
import { useStagedEntrance } from "../../app/entrance";
import Button, { ButtonLink } from "../../components/Button";
import EmptyState from "../../components/EmptyState";
import ErrorState from "../../components/ErrorState";
import PageHeader from "../../components/PageHeader";
import { hm } from "../Hoje/model";
import { Loading, useNarrow } from "../Hoje/shared";
import { useYear } from "./api";
import { YearBlocks } from "./blocks";
import { Days, DaysSupport, DaysTable } from "./Dias";
import { Money, MoneySupport, MoneyTable } from "./Dinheiro";
import { Icon, type IconName } from "./icons";
import { HowWeCount, Sheet, SheetTable } from "./Folha";
import { Facts, Joined, MonthGrid } from "./Meses";
import { headline, kicker, monthsTotals, nextStep, seasonOf, subline, VISOES, type Visao, type YearView } from "./model";
import { sheetHeadline, sheetSubline } from "./ritmos";
import { Shelf, ShelfCounts, ShelfList, ShelfStep } from "./Prateleira";
import { Goals, Habits, useYearGoals } from "./Support";
import "../Metas/Kit.css";
import "../Metas/Metas.css";
import "../Hoje/Hoje.css";
import "./Ano.css";

const VISAO_ICONS: Record<Visao, IconName> = { meses: "meses", dias: "dias", dinheiro: "dinheiro", prateleira: "prateleira" };

function Selector({ year, visao }: { year: number; visao: Visao }) {
  return (
    <nav className="segmented segmented--nav ano-views" aria-label="Visão do ano">
      {VISOES.map((item) => (
        <Link key={item.key} className="segmented__option" to={item.key === "meses" ? `/ano/${year}` : `/ano/${year}?visao=${item.key}`}
          aria-current={item.key === visao ? "page" : undefined}>
          <Icon name={VISAO_ICONS[item.key]} />{item.label}
        </Link>
      ))}
    </nav>
  );
}

function Step({ view }: { view: YearView }) {
  const step = nextStep(view);
  if (!step) return null;
  return (
    <section className="next-step" aria-labelledby="ano-proximo" data-enter="3">
      <div className="next-step__body">
        <h2 className="next-step__title" id="ano-proximo">{step.title}</h2>
        <p className="next-step__meta">{step.meta}</p>
      </div>
      <div className="next-step__actions"><ButtonLink variant="primary" to={step.to}>{step.label}</ButtonLink></div>
    </section>
  );
}

function Body({ view, visao, goals }: { view: YearView; visao: Visao; goals: ReturnType<typeof useYearGoals> }) {
  const narrow = useNarrow();
  const selector = <Selector year={view.year} visao={visao} />;
  const support = (
    <div className="ano-support">
      <Goals data={goals} />
      <Habits />
    </div>
  );
  // No celular o próximo passo sobe para logo depois da manchete, no DOM e não por `order` (MASTER §5.2, regra 2).
  if (visao === "dias") {
    const step = <Step view={view} />;
    return <>{narrow && step}{selector}<Days view={view} />{!narrow && step}<div className="ano-support"><DaysSupport view={view} /></div><DaysTable view={view} /></>;
  }
  if (visao === "dinheiro") {
    const step = <Step view={view} />;
    return <>{narrow && step}{selector}<Money view={view} />{!narrow && step}<div className="ano-support"><MoneySupport view={view} /></div><MoneyTable view={view} /></>;
  }
  if (visao === "prateleira") {
    const step = <ShelfStep view={view} />;
    return <>{narrow && step}<Shelf view={view} />{selector}{!narrow && step}<ShelfCounts view={view} /><ShelfList view={view} />{support}</>;
  }
  if (view.through === null) return <>{selector}{support}</>;
  const below = <><Facts view={view} />{support}<YearBlocks blocks={view.blocks} year={view.year} /></>;
  if (!monthsTotals(view).counted) {
    return (
      <>
        {selector}
        <EmptyState art="02-dinheiro-sem-importacao" title={`${view.year} começa pelo primeiro extrato`} action={{ label: "Importar extrato ou fatura", to: "/dinheiro/importar" }}>
          Aqui vai aparecer com o que você gastou em cada mês.
        </EmptyState>
        {below}
      </>
    );
  }
  const repeats = <ButtonLink variant="primary" to="/dinheiro/recorrentes"><AppIcon name="i-habito" />Ver o que se repete</ButtonLink>;
  return (
    <>
      <div className="ano-bar">{narrow ? <>{repeats}{selector}</> : <>{selector}{repeats}</>}</div>
      <Sheet view={view} />
      <SheetTable view={view} />
      <MonthGrid view={view} />
      {below}
    </>
  );
}

// Ilustração da estação (assets/brand/ilustracoes/v2).
const ART = { verao: "06-ano-verao", outono: "07-ano-outono", inverno: "08-ano-inverno", primavera: "09-ano-primavera" };

export default function Ano({ year }: { year: number }) {
  const [params] = useSearchParams();
  const asked = params.get("visao");
  const visao: Visao = VISOES.some((item) => item.key === asked) ? (asked as Visao) : "meses";
  const query = useYear(year);
  const goals = useYearGoals();
  const view = query.data;
  useStagedEntrance("ano", !!view);
  const title = !view ? "Ano" : visao === "meses" ? sheetHeadline(view) : headline(view, visao);
  useEffect(() => { document.title = `${title} · TomorrowPath`; }, [title]);
  const period = view ? kicker(view) : { long: String(year), short: String(year) };
  const header = (
    <PageHeader
      long={!!view}
      kicker={<span><b>Ano</b> · <span className="headline__long">{period.long}</span><span className="headline__short">{period.short}</span></span>}
      // "R$" não fica no fim da linha, longe do número.
      title={title.replace(/R\$ /g, "R$\u00a0")}
      sub={view ? <Joined items={visao === "meses" ? sheetSubline(view) : subline(view, visao)} /> : undefined}
    />
  );
  let body: ReactNode;
  if (query.isPending) body = <Loading label="Carregando o ano" />;
  else if (!view) {
    body = (
      <ErrorState title="Não foi possível abrir o ano" action={<Button onClick={() => void query.refetch()}>Tentar de novo</Button>}>
        O servidor local não respondeu. Meses, lançamentos e metas continuam guardados.
      </ErrorState>
    );
  } else {
    body = (
      <>
        {query.isError && (
          <p className="hoje-stale" role="status">
            Não foi possível atualizar. Os números são das {hm(new Date(query.dataUpdatedAt))}.
            <Button variant="ghost" onClick={() => void query.refetch()}>Atualizar agora</Button>
          </p>
        )}
        <Body view={view} visao={visao} goals={goals} />
      </>
    );
  }
  const art = view?.through && visao === "meses" && monthsTotals(view).counted > 0 ? ART[seasonOf(view.through)] : null;
  return (
    <div className="ano">
      {/* A casca pode focar a manchete antes da resposta. Preserve o h1 quando os gastos chegarem. */}
      <div className={art ? "ano-top" : undefined}>
        <div>{header}{art && view && <HowWeCount view={view} />}</div>
        {art && <img className="ano-top__art" alt="" width={768} height={320} src={`/ilustracoes/${art}-768x320.png`} />}
      </div>
      {body}
    </div>
  );
}
