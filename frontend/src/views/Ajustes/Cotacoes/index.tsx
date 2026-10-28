import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { del, patchJson, postJson, putJson, request } from "../../../api/client";
import type { components } from "../../../api/types";
import Button from "../../../components/Button";
import { date, lastRead } from "../Integracoes";

type Quotes = components["schemas"]["QuotesSettings"];
const names: Record<string, string> = { tiingo: "Tiingo", ptax: "Banco Central · PTAX de venda", alpha_vantage: "Alpha Vantage" };

export default function Cotacoes() {
  const client = useQueryClient();
  const query = useQuery({ queryKey: ["quotes"], queryFn: () => request<Quotes>("/api/quotes"), retry: false });
  const [tiingo, setTiingo] = useState("");
  const [alpha, setAlpha] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState(false);
  const change = useMutation({
    mutationFn: ({ path, method, body }: { path: string; method: string; body?: object }) => method === "PUT" ? putJson<Quotes>(`/api/quotes${path}`, body) : method === "DELETE" ? del<Quotes>(`/api/quotes${path}`) : method === "PATCH" ? patchJson<Quotes>(`/api/quotes${path}`, body) : postJson<Quotes>(`/api/quotes${path}`),
    onSuccess: (data, variables) => {
      client.setQueryData(["quotes"], data);
      if (variables.path === "/keys/tiingo") setTiingo("");
      if (variables.path === "/keys/alpha_vantage") setAlpha("");
      setNotice("Cotações atualizadas.");
      void client.invalidateQueries({ queryKey: ["settings"] });
      void client.invalidateQueries({ queryKey: ["investments"] });
    },
    onError: () => setError(true),
    onSettled: () => { change.reset(); },
  });
  const data = query.data;
  function mutate(path: string, method: string, body?: object) {
    setError(false); setNotice("");
    change.mutate({ path, method, body });
  }
  return <section id="cotacoes" className="ajustes__section" aria-labelledby="quotes-title">
    <h2 id="quotes-title">Cotações</h2>
    <p>Fechamento diário dos EUA e PTAX de venda. Chaves no cofre do Windows.</p>
    {!data && !query.isError && <p role="status">Carregando cotações…</p>}
    {query.isError && <><p role="alert">Não foi possível carregar as cotações.</p><Button onClick={() => void query.refetch()}>Tentar de novo</Button></>}
    {data && <>
      {data.sources.map(source => <article key={source.name} className="ajustes__integration">
        <h3>{names[source.name] ?? source.name}</h3>
        <p>{source.status === "desligada" ? "Desligada" : source.status === "ok" ? "Leitura concluída" : source.last_success_at ? `Sem atualização desde ${date(source.last_success_at)}` : "Nenhuma leitura registrada"}</p>
        <p className="muted">{lastRead(source.last_success_at)}</p>
        {source.position_as_of && <p className="muted">Cotação de {date(source.position_as_of)}</p>}
      </article>)}
      {([ ["tiingo", "Tiingo", tiingo, setTiingo, data.tiingo_configured], ["alpha_vantage", "Alpha Vantage", alpha, setAlpha, data.alpha_vantage_configured] ] as const).map(([provider, label, value, setValue, configured]) => <form key={provider} className="ajustes__form" onSubmit={event => { event.preventDefault(); if (value.trim()) mutate(`/keys/${provider}`, "PUT", { key: value }); }}>
        <label htmlFor={`key-${provider}`}>Chave do {label}</label>
        <input id={`key-${provider}`} type="password" autoComplete="off" value={value} onChange={event => setValue(event.target.value)} maxLength={1024} />
        <p>{configured ? "Chave salva no cofre." : "Nenhuma chave salva."}</p>
        <Button type="submit" disabled={change.isPending || !value.trim()}>Salvar chave do {label}</Button>
        {configured && <Button disabled={change.isPending} onClick={() => mutate(`/keys/${provider}`, "DELETE")}>Remover chave do {label}</Button>}
      </form>)}
      <Button aria-pressed={data.fallback_enabled} disabled={change.isPending} onClick={() => mutate("/fallback", "PATCH", { enabled: !data.fallback_enabled })}>Fonte de reserva: Alpha Vantage ({data.fallback_enabled ? "ligada" : "desligada"})</Button>
      <Button disabled={change.isPending} onClick={() => mutate("/refresh", "POST")}>Atualizar cotações</Button>
    </>}
    <p role="status">{change.isPending ? "Atualizando cotações…" : notice}</p>
    {error && <p role="alert">Não foi possível atualizar as cotações. Tente de novo.</p>}
  </section>;
}
