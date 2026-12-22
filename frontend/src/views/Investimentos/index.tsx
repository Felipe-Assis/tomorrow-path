import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { request } from "../../api/client";
import { useSettings } from "../../api/settings";
import { Icon } from "../../app/Icons";
import Button, { ButtonLink } from "../../components/Button";
import EmptyState from "../../components/EmptyState";
import StartLink from "../Comecar/StartLink";
import ErrorState from "../../components/ErrorState";
import PageHeader from "../../components/PageHeader";
import Detail, { returnFocus } from "./Detail";
import History, { HistoryFacts } from "./History";
import ManualBalance from "./ManualBalance";
import InitialCost from "./InitialCost";
import PortfolioGoal from "./PortfolioGoal";
import Exchange from "./Exchange";
import Benchmarks, { PercentageDetail } from "./Benchmarks";
import { allocation, day, dollars, fxLabel, money, readAgain, readStatus, source, type Overview, type Position } from "./model";
import "./Investimentos.css";

function PositionList({ positions, data }: { positions: Position[]; data: Overview }) {
  return <ul className="investments__positions">{positions.map(position => <li key={`${position.account_id}-${position.asset_id}`}>
    <div><span>{position.name}</span><b className="investments__money">{money(position.vale_hoje_cents)}</b></div>
    <p className="investments__source">{source(position, data)}</p>
  </li>)}</ul>;
}

export default function Investimentos() {
  const client = useQueryClient();
  const settings = useSettings();
  const query = useQuery({ queryKey: ["investments", "overview"], queryFn: () => request<Overview>("/api/investments/overview"), retry: false, staleTime: 60_000 });
  const [small, setSmall] = useState(() => window.matchMedia("(max-width: 719px)").matches);
  // O detalhe guarda o que mostrar, não os valores: cada leitura troca o que está aberto.
  const [detail, setDetail] = useState<{ title: string; body: (data: Overview) => ReactNode } | null>(null);
  const [percentage, setPercentage] = useState(false);
  // Os formulários guardam a leitura em que foram abertos: uma nova leitura não os fecha nem troca o que foi digitado.
  const [manual, setManual] = useState<Overview | null>(null);
  const [initialCost, setInitialCost] = useState<Overview | null>(null);
  // Depois da primeira edição, a reserva fica montada mesmo sem a carteira, para não perder a seleção nem a divisão entre metas.
  const [goalOpened, setGoalOpened] = useState(false);
  const [costSaved, setCostSaved] = useState(false);
  const [saved, setSaved] = useState(false);
  useEffect(() => {
    const media = window.matchMedia("(max-width: 719px)");
    const update = () => setSmall(media.matches);
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  const data = query.data;
  const loaded = useRef(false);
  const focused = document.activeElement;
  useLayoutEffect(() => {
    // A nova leitura tirou os valores, ou só o tipo que estava com o foco. Quem apenas lia a tela fica onde está.
    if (loaded.current && document.activeElement === document.body && (!data || focused?.isConnected === false)) returnFocus(null);
    loaded.current = Boolean(data);
  }, [data]);
  const hasPositions = Boolean(data?.positions.length);
  const total = data?.summary.total;
  const title = !hasPositions ? "Investimentos" : total?.rendeu_cents == null ? "O rendimento ainda está sem dado." : total.rendeu_cents < 0 ? `Hoje vale ${money(-total.rendeu_cents)} menos que o guardado.` : `O que você guardou já rendeu ${money(total.rendeu_cents)}.`;
  useEffect(() => { document.title = `${title} · TomorrowPath`; }, [title]);
  const reading = query.fetchStatus !== "idle";
  const status = readStatus(query, "Carregando investimentos…");
  const refresh = <Button id="investments-refresh" aria-disabled={reading} onClick={() => { if (!reading) void query.refetch(); }}>Atualizar investimentos</Button>;
  // A reserva usa os mesmos saldos e entradas de dinheiro.
  const refreshValues = () => { void readAgain(client, "investments"); void readAgain(client, "goal-portfolio"); };
  const groups = data ? allocation(data) : [];
  const sourceList = data ? [...new Set(data.positions.map(p => `${data.summary.accounts.find(account => account.account_id === p.account_id)?.name} · ${source(p, data)}`))] : [];
  const openTotal = (label: string) => setDetail({ title: label, body: data => <><PositionList positions={data.positions} data={data} /><p>{data.summary.total.guardado_cents === null ? "Ainda não há dados para calcular o total guardado." : `Guardado ao todo ${money(data.summary.total.guardado_cents)}.`} Entradas menos retiradas. Na B3, compras menos vendas e resgates.</p><p className="investments__source">Movimentos até {day(data.summary.as_of, data.summary.as_of)}. Rendimento de staking fica fora do guardado.</p></> });
  const next = <section key="next" className="next-step investments__next" aria-labelledby="investments-next">
    <div className="next-step__body"><h2 id="investments-next" className="next-step__title">Atualizar a conta internacional do Inter</h2><p className="next-step__meta">Posições pelo extrato mensal da DriveWealth. Saldo à mão como alternativa.</p>{saved && <p role="status">Saldo salvo.</p>}</div>
    <div className="next-step__actions"><Button onClick={() => { if (data) setManual(data); }}>Informar saldo</Button></div>
  </section>;
  const history = data && <History key="history" points={data.history} open={point => setDetail({ title: new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${point.as_of}T12:00:00Z`)).replace(/^./, c => c.toUpperCase()), body: data => {
    // O ponto do mês atual muda de dia a cada leitura; o mês continua o mesmo.
    const current = data.history.find(item => item.as_of.slice(0, 7) === point.as_of.slice(0, 7));
    return current ? <HistoryFacts point={current} /> : <p>Este mês não aparece na última leitura.</p>;
  } })} />;
  const okxIds = data?.summary.accounts.filter(account => account.custodian === "OKX").map(account => account.account_id) ?? [];
  const crypto = data?.positions.filter(p => okxIds.includes(p.account_id)) ?? [];
  const internationalIds = data?.summary.accounts.filter(account => account.custodian === "DriveWealth").map(account => account.account_id) ?? [];
  const international = data?.positions.filter(p => internationalIds.includes(p.account_id)) ?? [];
  const stale = query.isError && hasPositions;
  return <>
    <PageHeader kicker="Dinheiro · Investimentos" long={hasPositions} title={title} sub={hasPositions && <>
      Vale hoje <button className="investments__number" type="button" onClick={() => openTotal("Quanto vale hoje")}>{money(total?.vale_hoje_cents)}</button> · Guardado ao todo <button className="investments__number" type="button" onClick={() => openTotal("Quanto você guardou")}>{money(total?.guardado_cents)}</button>
    </>} />
    <div className="investments__refresh">{refresh}<span role="status">{reading || stale ? status : ""}</span></div>
    {!data && saved && <p role="status">Saldo salvo.</p>}
    {!data && costSaved && <p role="status">Custo inicial salvo como estimado.</p>}
    {query.isError && <ErrorState title={stale ? "Investimentos desatualizados" : "Não foi possível carregar os investimentos"}>Tente atualizar os investimentos de novo.</ErrorState>}
    {data && !hasPositions && <><EmptyState more={<StartLink />} art="02-dinheiro-sem-importacao" title="Nenhum investimento informado" action={{ to: "/dinheiro/importar", label: "Importar arquivo" }}>Importe um arquivo da B3, da OKX ou da DriveWealth para ver os investimentos.</EmptyState>{next}</>}
    {(hasPositions || goalOpened) && <div className="investments">
      {data && hasPositions && <><p className="investments__source">Posição mais antiga de {day(data.positions.map(p => p.as_of).sort()[0], data.summary.as_of)}. Fontes e datas em cada tipo.</p>
      <div className="investments__main">{small ? [next, history] : [history, next]}</div></>}
      <div className="investments__support">
        {data && hasPositions && <section aria-labelledby="allocation-title" className="investments__allocation">
          <h2 id="allocation-title">Onde está o dinheiro</h2><p className="investments__source">Por tipo</p>
          <ul>{groups.map(group => <li key={group.label}>
            <button className="investments__allocation-button" type="button" onClick={() => setDetail({ title: group.label, body: data => {
              const current = allocation(data).find(item => item.label === group.label);
              return current ? <PositionList positions={current.positions} data={data} /> : <p>Nenhum investimento deste tipo na última leitura.</p>;
            } })}><span>{group.label}</span><b>{money(group.cents)}</b></button>
            {group.cents !== null && total?.vale_hoje_cents != null && total.vale_hoje_cents > 0 && <div className="investments__bar" aria-hidden="true"><span style={{ "--share": `${Math.max(0, Math.min(100, group.cents / total.vale_hoje_cents * 100))}%` } as CSSProperties} /></div>}
            <p className="investments__source">{[...new Set(group.positions.map(p => source(p, data)))].join(" · ")}</p>
          </li>)}</ul>
        </section>}
        <PortfolioGoal settings={settings.data} settingsError={settings.isError} today={data?.summary.as_of} onEdit={() => setGoalOpened(true)} />
        {data && hasPositions && <><Benchmarks open={() => setPercentage(true)} />
        <section aria-labelledby="crypto-title"><h2 id="crypto-title">Cripto na OKX</h2>
          <h3>Na conta de trading</h3><PositionList positions={crypto.filter(p => p.parts.every(part => part.venue !== "earn" && part.situation !== "staking"))} data={data} />
          <h3>Em staking</h3><PositionList positions={crypto.filter(p => p.parts.every(part => part.venue === "earn" || part.situation === "staking"))} data={data} />
          {crypto.filter(p => p.parts.some(part => part.venue === "earn" || part.situation === "staking") && p.parts.some(part => part.venue !== "earn" && part.situation !== "staking")).map(p => <div key={p.asset_id}><h3>{p.name} na conta e em staking</h3><PositionList positions={[p]} data={data} /><ul className="investments__positions">{p.parts.map(part => <li key={`${part.venue}-${part.situation}`}>{part.venue === "earn" || part.situation === "staking" ? "Em staking" : "Na conta"}: {money(part.value_cents)} · posição de {day(part.as_of, data.summary.as_of)}</li>)}</ul></div>)}
          {!crypto.length && <p>Ainda não há saldo em cripto informado.</p>}
          <p>{data.staking.month_cents === null ? "Ainda não há rendimento de staking neste mês." : `O staking rendeu ${money(data.staking.month_cents)} neste mês.`}</p>
          <p>{data.staking.year_cents === null ? `Ainda não há rendimento de staking em ${data.summary.as_of.slice(0, 4)}.` : `O staking rendeu ${money(data.staking.year_cents)} em ${data.summary.as_of.slice(0, 4)}.`}</p>
          <p className="investments__source">Arquivo da OKX{data.staking.last_on ? ` · rendimento até ${day(data.staking.last_on, data.summary.as_of)}` : " · rendimento sem data"}. Conta como rendimento, fora do guardado.</p>
        </section>
        <section aria-labelledby="us-title"><h2 id="us-title">Conta internacional do Inter</h2>
          <div className="review__actions"><ButtonLink to="/dinheiro/importar?origem=drivewealth">Importar extrato mensal</ButtonLink><Button onClick={() => setInitialCost(data)}>Informar custo inicial</Button></div>
          {costSaved && <p role="status">Custo inicial salvo como estimado.</p>}
          {international.length ? international.map(p => <div key={`${p.account_id}-${p.asset_id}`} className="investments__international">
            <h3>{p.name}</h3><dl className="investments__facts"><div><dt>Em dólar</dt><dd>{dollars(p.value_native)}</dd></div><div><dt>Em reais</dt><dd>{money(p.vale_hoje_cents)}</dd></div><div><dt>{fxLabel(p)}</dt><dd>{p.fx_rate ? `R$ ${p.fx_rate.replace(".", ",")}` : "sem dado"}</dd></div></dl>
            <p className="investments__source">{source(p, data)}</p>
          </div>) : <p>Ainda não há saldo informado.</p>}
          <p className="investments__source">O guardado vem dos reais enviados nas remessas.</p>
          <Exchange />
        </section>
        <section aria-labelledby="sources-title" className="investments__sources"><h2 id="sources-title">De onde vêm os números</h2>
          {sourceList.map(line => <p key={line}>{line}</p>)}
          {settings.data?.integrations.filter(i => ["b3", "okx"].includes(i.name)).map(i => <p className="investments__source" key={i.name}>{i.name.toUpperCase()} · {i.last_success_at ? `última importação em ${day(i.last_success_at, data.summary.as_of)} às ${new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit" }).format(new Date(i.last_success_at))}` : "nenhuma importação registrada"}{["erro", "atrasada", "precisa_entrar"].includes(i.status) && <span> · <Icon name="i-erro" />Leitura desatualizada</span>}</p>)}
          <ButtonLink to="/ajustes/integracoes">Ver as integrações</ButtonLink>
          <p className="investments__source">Valores antes do imposto.</p>
        </section></>}
      </div>
    </div>}
    {detail && <Detail title={detail.title} status={status} close={() => setDetail(null)}>{data && detail.body(data)}</Detail>}
    {percentage && <PercentageDetail close={() => setPercentage(false)} />}
    {manual && <ManualBalance data={manual} close={() => setManual(null)} saved={() => { setSaved(true); refreshValues(); void client.invalidateQueries({ queryKey: ["settings"] }); }} />}
    {initialCost && <InitialCost data={initialCost} close={() => setInitialCost(null)} saved={() => { setCostSaved(true); refreshValues(); }} />}
  </>;
}
