import { useQuery } from "@tanstack/react-query";
import { request } from "../../api/client";
import type { components } from "../../api/types";
import { day, dollars, money, priceNames } from "./model";

type Evolution = components["schemas"]["Evolution"];
function percent(value: string | null | undefined): string {
  return value == null ? "sem dado" : new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 2, signDisplay: "exceptZero" }).format(Number(value)) + "%";
}
function movement(value: string, subject: string): string {
  const number = Number(value);
  return number === 0 ? `${subject} não mudou.` : `${subject} ${number > 0 ? "subiu" : "caiu"} ${percent(String(Math.abs(number)) ).replace("+", "")}.`;
}

export default function Exchange() {
  const query = useQuery({ queryKey: ["investments", "exchange"], queryFn: () => request<Evolution>("/api/quotes/evolution"), retry: false });
  const data = query.data;
  return <section aria-labelledby="exchange-title">
    <h3 id="exchange-title">Em reais e em dólar</h3>
    {!data && !query.isError && <p role="status">Carregando cotações…</p>}
    {query.isError && <p role="alert">Não foi possível carregar as cotações.</p>}
    {data && <>
      {data.brl_pct == null || data.usd_pct == null || data.fx_pct == null ? <p>A evolução ainda está sem dado.</p> : <>
        <p>Em reais, {percent(data.brl_pct)}. {movement(data.usd_pct, "O ativo")} {movement(data.fx_pct, "O dólar")}</p>
        <p>Em dólar, {percent(data.usd_pct)}.</p>
        <dl className="investments__facts"><div><dt>Início do mês em dólar</dt><dd>{dollars(data.native_start ?? null)}</dd></div><div><dt>Hoje em dólar</dt><dd>{dollars(data.native_end ?? null)}</dd></div><div><dt>Início do mês em reais</dt><dd>{money(data.brl_start_cents)}</dd></div><div><dt>Hoje em reais</dt><dd>{money(data.brl_end_cents)}</dd></div></dl>
        <p className="investments__source">{!!data.price_sources?.length && <>{data.price_sources.map(name => priceNames[name] ?? name).join(", ")} · fechamento de {data.price_start_date && day(data.price_start_date, data.end)} a {data.price_end_date && day(data.price_end_date, data.end)}. </>}PTAX de venda de {data.fx_start_date && day(data.fx_start_date, data.end)} a {data.fx_end_date && day(data.fx_end_date, data.end)}{data.estimated ? " · estimado" : ""}.</p>
      </>}
      <p className="investments__source">Comparação com os mesmos ativos e quantidades atuais, do início do mês até hoje.</p>
    </>}
  </section>;
}
