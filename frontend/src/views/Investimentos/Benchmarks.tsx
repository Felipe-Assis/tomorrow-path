import { useQuery } from "@tanstack/react-query";
import { request } from "../../api/client";
import type { components } from "../../api/types";
import Button, { ButtonLink } from "../../components/Button";
import { Icon } from "../../app/Icons";
import Detail from "./Detail";
import { day, money, readStatus } from "./model";

type Comparison = components["schemas"]["BenchmarkComparison"];
const comparisonQuery = { queryKey: ["investments", "benchmarks"], queryFn: () => request<Comparison>("/api/investments/benchmarks"), retry: false };
const month = (value: string) => new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${value}T12:00:00Z`));
const fullDate = (value: string) => new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC" }).format(new Date(`${value}T12:00:00Z`));

function difference(current: number | null | undefined, benchmark: number, name: string) {
  if (current == null) return "Falta o valor atual da carteira para comparar. Informe ou importe as posições.";
  const delta = current - benchmark;
  return delta === 0 ? `Igual ${name === "CDI" ? "ao CDI" : "à inflação"}.` : `${money(Math.abs(delta))} ${delta > 0 ? "acima" : "abaixo"} ${name === "CDI" ? "do CDI" : "da inflação"}.`;
}

function missing(reason: string | null | undefined) {
  if (reason === "sem_movimentacao") return "Faltam as entradas e retiradas. A comparação aparece depois de importar esse histórico e atualizar as cotações.";
  if (reason === "valor_desconhecido") return "Falta o valor em reais de uma entrada ou retirada. A comparação aparece depois de completar esse histórico e atualizar as cotações.";
  if (reason === "historico_incompleto") return "Falta o histórico de movimentos ou das taxas. A comparação aparece depois de importar os movimentos e atualizar as cotações.";
  return "Faltam as taxas do CDI e da inflação. Ligue a fonte em Ajustes e atualize as cotações. Depois de ligada, a fonte é lida uma vez por dia.";
}

function Percentage({ data }: { data: Comparison }) {
  return <>
    <dl className="investments__facts"><div><dt>No período</dt><dd>{data.time_weighted_pct == null ? "sem dado" : `${new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 2, signDisplay: "exceptZero" }).format(Number(data.time_weighted_pct))}% · aproximado`}</dd></div></dl>
    <p className="investments__source">{data.time_weighted_pct == null ? "Faltam posições registradas antes das entradas e retiradas. O percentual aparece quando esse histórico estiver completo." : <>De {fullDate(data.start)} a {fullDate(data.end)}, sem anualizar.{!!data.photo_dates?.length && <> Posições registradas: {data.photo_dates.map(value => day(value, data.end)).join(", ")}.</>}</>}</p>
  </>;
}

/** Lê a mesma consulta do cartão, para o detalhe aberto acompanhar cada nova leitura. Abrir não busca de novo. */
export function PercentageDetail({ close }: { close: () => void }) {
  const query = useQuery({ ...comparisonQuery, refetchOnMount: false });
  return <Detail title="Percentual ponderado pelo tempo" status={readStatus(query, "Carregando comparação…")} close={close}>{query.data && <Percentage data={query.data} />}</Detail>;
}

export default function Benchmarks({ open }: { open: () => void }) {
  const query = useQuery(comparisonQuery);
  const data = query.data;
  const hasValue = data != null && (data.cdi_cents != null || data.ipca_cents != null);
  return <section aria-labelledby="comparison-title" className="investments__comparison">
    <div className="section-head"><h2 id="comparison-title">Comparado com o CDI e a inflação</h2></div>
    {!data && !query.isError && <p role="status">Carregando comparação…</p>}
    {query.isError && <><p role="alert">Não foi possível atualizar a comparação.{hasValue ? " Mostrando a última leitura." : " Tente de novo para ver a comparação."}</p><Button onClick={() => void query.refetch()}>Tentar de novo</Button></>}
    {data && <>
      {!hasValue ? <p>A comparação ainda está sem dado. {missing(data.reason)}</p> : <>
        <dl className="investments__facts investments__comparison-facts">
          <div><dt>Vale hoje</dt><dd>{money(data.current_cents)}</dd></div>
          <div><dt>Se tivesse ficado no CDI</dt><dd>{money(data.cdi_cents)}</dd><dd className="investments__comparison-note">{data.cdi_cents == null ? "Faltam as taxas do CDI. A comparação aparece depois de atualizar as cotações." : difference(data.current_cents, data.cdi_cents, "CDI")}</dd></div>
          <div><dt>Guardado, corrigido pela inflação</dt><dd>{money(data.ipca_cents)}</dd><dd className="investments__comparison-note">{data.ipca_cents == null ? "Faltam as taxas da inflação. A comparação aparece depois de atualizar as cotações." : difference(data.current_cents, data.ipca_cents, "inflação")}</dd></div>
        </dl>
        <p className="investments__source">O mesmo dinheiro, entrando e saindo nas mesmas datas{data.cash_flows_since ? `, desde ${fullDate(data.cash_flows_since)}` : ""}. Banco Central.{data.cdi_cents != null && data.cdi_as_of && <> CDI até {day(data.cdi_as_of, data.end)}.</>}{data.ipca_cents != null && data.ipca_as_of && <> IPCA até {month(data.ipca_as_of)}.</>}</p>
        {data.estimated && <p className="ajustes__state"><Icon name="i-erro" />Não foi possível atualizar. Mostrando os últimos dados, com as datas.</p>}
      </>}
      {(data.cdi_cents == null || data.ipca_cents == null) && <ButtonLink to="/ajustes/cotacoes">Ver as cotações</ButtonLink>}
      {(hasValue || data.time_weighted_pct != null) && <Button onClick={open}>Ver o percentual ponderado pelo tempo</Button>}
    </>}
  </section>;
}
