// Ano (F-43; V-3): almanaque com quatro visões, Meses, Dias, Dinheiro e Prateleira (V§6 6.4). Ano e
// visão ficam na URL (03 §7): /ano/2026?visao=dias. Dias e Dinheiro são telas de verdade dentro da
// casca, para o dono avaliar (decisão 18). Pergunta da tela: como está sendo o ano? (narrativa §3.9)
import { useEffect, type ReactNode } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useStagedEntrance } from "../../app/entrance";
import ActionLink from "../../components/ActionLink";
import Button, { ButtonLink } from "../../components/Button";
import ErrorState from "../../components/ErrorState";
import PageHeader from "../../components/PageHeader";
import { hm } from "../Hoje/model";
import { Loading, useNarrow } from "../Hoje/shared";
import { useYear } from "./api";
import { YearBlocks } from "./blocks";
import { Days, DaysSupport, DaysTable } from "./Dias";
import { Money, MoneySupport, MoneyTable } from "./Dinheiro";
import { Icon, type IconName } from "./icons";
import { Cover, Facts, Joined, MonthGrid } from "./Meses";
import { headline, kicker, monthsTotals, nextStep, subline, VISOES, type Visao, type YearView } from "./model";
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
  const empty = monthsTotals(view).counted === 0 && view.through !== null;
  return (
    <>
      {narrow && <Step view={view} />}
      <Cover view={view} />
      {selector}
      {!narrow && <Step view={view} />}
      {empty && (
        <div className="ano-empty">
          <p>Nenhum mês de {view.year} tem lançamentos ainda.</p>
          <ActionLink icon="i-importar" to="/dinheiro/importar">Importar extrato ou fatura</ActionLink>
        </div>
      )}
      <Facts view={view} narrow={narrow} />
      <MonthGrid view={view} />
      {support}
      <YearBlocks blocks={view.blocks} year={view.year} />
    </>
  );
}

export default function Ano({ year }: { year: number }) {
  const [params] = useSearchParams();
  const asked = params.get("visao");
  const visao: Visao = VISOES.some((item) => item.key === asked) ? (asked as Visao) : "meses";
  const query = useYear(year);
  const goals = useYearGoals();
  const view = query.data;
  useStagedEntrance("ano", !!view);
  const title = view ? headline(view, visao) : "Ano";
  useEffect(() => { document.title = `${title} · TomorrowPath`; }, [title]);
  const period = view ? kicker(view) : { long: String(year), short: String(year) };
  const header = (
    <PageHeader
      long={!!view}
      kicker={<span><b>Ano</b> · <span className="headline__long">{period.long}</span><span className="headline__short">{period.short}</span></span>}
      // "R$" não fica no fim da linha, longe do número.
      title={title.replace(/R\$ /g, "R$\u00a0")}
      sub={view ? <Joined items={subline(view, visao, goals.behind)} /> : undefined}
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
  return (
    <div className="ano">
      {header}
      {body}
    </div>
  );
}
