import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { patchJson, postJson, request } from "../../../api/client";
import type { components } from "../../../api/types";
import { Icon } from "../../../app/Icons";
import Button from "../../../components/Button";
import { date, lastRead } from "../Integracoes";

type Settings = components["schemas"]["BenchmarkSettings"];
const endpoint = "/api/investments/benchmarks";

export default function Benchmarks() {
  const client = useQueryClient();
  const query = useQuery({ queryKey: ["benchmark-settings"], queryFn: () => request<Settings>(`${endpoint}/settings`), retry: false });
  const change = useMutation({
    mutationFn: (enabled: boolean | null) => enabled === null ? postJson<Settings>(`${endpoint}/refresh`) : patchJson<Settings>(`${endpoint}/settings`, { enabled }),
    onSuccess: data => {
      client.setQueryData(["benchmark-settings"], data);
      void client.invalidateQueries({ queryKey: ["investments", "benchmarks"] });
    },
  });
  const data = query.data;
  let notice = "";
  if (change.isPending) notice = change.variables === null ? "Atualizando CDI e inflação…" : "Salvando configuração…";
  if (change.isSuccess) {
    if (change.variables !== null) notice = "Configuração salva.";
    else if (change.data.sources.every(source => source.status === "ok")) notice = "CDI e inflação atualizados.";
    else notice = change.data.sources.some(source => source.last_success_at) ? "Não foi possível atualizar. A última leitura foi mantida." : "Ainda não há leitura. Importe as entradas e retiradas e tente atualizar de novo.";
  }
  return <section aria-labelledby="sgs-title">
    <h3 id="sgs-title">CDI e inflação</h3>
    <p>Banco Central, sem chave. Depois de ligada, a fonte é lida uma vez por dia.</p>
    {!data && !query.isError && <p role="status">Carregando CDI e inflação…</p>}
    {query.isError && <><p role="alert">Não foi possível carregar CDI e inflação.</p><Button onClick={() => void query.refetch()}>Tentar de novo</Button></>}
    {data && <>
      {data.sources.map(source => <article key={source.name} className="ajustes__integration">
        <h4>{source.name === "sgs_cdi" ? "CDI" : "IPCA"}</h4>
        <p className="ajustes__state"><Icon name={source.status === "atrasada" || source.status === "erro" ? "i-erro" : "i-ajustes"} />{!data.enabled ? "Desligada" : source.status === "ok" ? "Leitura concluída" : source.last_success_at ? `Sem atualização desde ${date(source.last_success_at)}` : "Nenhuma leitura registrada"}</p>
        {(!data.enabled || source.status === "ok" || !source.last_success_at) && <p className="muted">{lastRead(source.last_success_at)}</p>}
        {source.position_as_of && <p className="muted">{source.name === "sgs_ipca" ? `IPCA até ${new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${source.position_as_of}T12:00:00Z`))}` : `CDI de ${date(source.position_as_of)}`}</p>}
      </article>)}
      <div className="ajustes__form"><Button disabled={change.isPending} onClick={() => change.mutate(!data.enabled)}>{data.enabled ? "Desligar CDI e inflação" : "Ligar CDI e inflação"}</Button>{data.enabled && <Button disabled={change.isPending} onClick={() => change.mutate(null)}>Atualizar CDI e inflação</Button>}</div>
    </>}
    <p role="status">{notice}</p>
    {change.isError && <p role="alert">Não foi possível atualizar CDI e inflação. Tente de novo.</p>}
  </section>;
}
