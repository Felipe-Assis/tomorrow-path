import { useQuery } from "@tanstack/react-query";
import { request } from "../../api/client";
import type { components } from "../../api/types";
import Button, { ButtonLink } from "../../components/Button";
import { Icon } from "../../app/Icons";
import { day, money } from "./model";

type Comparison = components["schemas"]["BenchmarkComparison"];
const month = (value: string) => new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${value}T12:00:00Z`));

export default function Benchmarks() {
  const query = useQuery({ queryKey: ["investments", "benchmarks"], queryFn: () => request<Comparison>("/api/investments/benchmarks"), retry: false });
  const data = query.data;
  return <>
    {!data && !query.isError && <p role="status">Carregando comparação…</p>}
    {query.isError && <><p role="alert">Não foi possível atualizar a comparação.{data ? " Mostrando a última leitura." : ""}</p><Button onClick={() => void query.refetch()}>Tentar de novo</Button></>}
    {data && <>
      {data.cdi_cents == null || data.ipca_cents == null ? <><p>A comparação ainda está sem dado.</p><ButtonLink to="/ajustes#cotacoes">Ver as cotações</ButtonLink></> : null}
      {data.cdi_cents != null && <p>No CDI, seria {money(data.cdi_cents)}.</p>}
      <dl className="investments__facts">
        <div><dt>Vale hoje</dt><dd>{money(data.current_cents)}</dd></div>
        <div><dt>Guardado, corrigido pela inflação</dt><dd>{money(data.ipca_cents)}</dd></div>
      </dl>
      <p className="investments__source">O mesmo dinheiro, entrando e saindo nas mesmas datas.{data.cash_flows_since && <> Movimentos desde {day(data.cash_flows_since, data.end)}.</>}</p>
      <p className="investments__source">Banco Central.{data.cdi_as_of && <> CDI até {day(data.cdi_as_of, data.end)}.</>}{data.ipca_as_of && <> IPCA até {month(data.ipca_as_of)}, sem interpolação diária.</>}</p>
      {data.estimated && <p><Icon name="i-erro" />Leitura desatualizada. Mostrando os últimos dados, com as datas.</p>}
      <dl className="investments__facts"><div><dt>Percentual ponderado pelo tempo</dt><dd>{data.time_weighted_pct == null ? "sem dado" : `${new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 2, signDisplay: "exceptZero" }).format(Number(data.time_weighted_pct))}% · aproximado`}</dd></div></dl>
      <p className="investments__source">De {day(data.start, data.end)} a {day(data.end, data.end)}. Sem anualizar. Usa a última foto anterior a cada entrada ou retirada, com até sete dias.{data.time_weighted_pct == null && " Faltam fotos para calcular o percentual."}</p>
      {data.time_weighted_pct != null && !!data.photo_dates?.length && <p className="investments__source">Fotos usadas: {data.photo_dates.map(value => day(value, data.end)).join(", ")}.</p>}
    </>}
  </>;
}
