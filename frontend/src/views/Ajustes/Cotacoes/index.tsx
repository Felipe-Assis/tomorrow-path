import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { del, patchJson, postJson, putJson, request } from "../../../api/client";
import type { components } from "../../../api/types";
import Button from "../../../components/Button";
import { Icon } from "../../../app/Icons";
import { date, lastRead } from "../Integracoes";
import Benchmarks from "./Benchmarks";

type Quotes = components["schemas"]["QuotesSettings"];
const names: Record<string, string> = { tiingo: "Tiingo", ptax: "Banco Central · PTAX de venda", alpha_vantage: "Alpha Vantage", coingecko: "CoinGecko" };

export default function Cotacoes() {
  const client = useQueryClient();
  const query = useQuery({ queryKey: ["quotes"], queryFn: () => request<Quotes>("/api/quotes"), retry: false });
  const [tiingo, setTiingo] = useState("");
  const [alpha, setAlpha] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState<{ path: string; method: string; message: string } | null>(null);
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
    onError: (_error, variables) => {
      const provider = variables.path.split("/")[2];
      const action = variables.path.startsWith("/keys/") ? `${variables.method === "PUT" ? "salvar" : "remover"} a chave do ${names[provider]}` : variables.path === "/fallback" ? `${(variables.body as { enabled: boolean }).enabled ? "ligar" : "desligar"} a fonte de reserva` : "atualizar as cotações";
      setError({ path: variables.path, method: variables.method, message: `Não foi possível ${action}. Tente de novo.` });
    },
    onSettled: () => { change.reset(); },
  });
  const data = query.data;
  function mutate(path: string, method: string, body?: object) {
    setError(null); setNotice("");
    change.mutate({ path, method, body });
  }
  return <section id="cotacoes" className="ajustes__section" aria-labelledby="quotes-title">
    <h2 id="quotes-title">Cotações</h2>
    <p>Fechamento diário dos EUA e PTAX de venda. Chaves no cofre do Windows.</p>
    {!data && !query.isError && <p role="status">Carregando cotações…</p>}
    {query.isError && <><p role="alert">Não foi possível carregar as cotações.</p><Button onClick={() => void query.refetch()}>Tentar de novo</Button></>}
    {data && <>
      {data.sources.map(source => {
        const credential = source.name === "tiingo" ? { value: tiingo, setValue: setTiingo, configured: data.tiingo_configured } : source.name === "alpha_vantage" ? { value: alpha, setValue: setAlpha, configured: data.alpha_vantage_configured } : null;
        const label = names[source.name] ?? source.name;
        const keyError = error?.path === `/keys/${source.name}` ? error : null;
        const status = credential && !credential.configured ? `Desligada: falta a chave do ${label}.` : source.status === "desligada" ? "Desligada" : source.status === "ok" ? "Leitura concluída" : source.status === "erro" ? "Não foi possível atualizar" : source.last_success_at ? `Sem atualização desde ${date(source.last_success_at)}` : "Nenhuma leitura registrada";
        return <article key={source.name} className="ajustes__integration">
          <h3>{label}</h3>
          <p className="ajustes__state"><Icon name={(!credential || credential.configured) && (source.status === "erro" || source.status === "atrasada") ? "i-erro" : "i-ajustes"} />{status}</p>
          {status !== lastRead(source.last_success_at) && <p className="muted">{lastRead(source.last_success_at)}</p>}
          {source.position_as_of && <p className="muted">Cotação de {date(source.position_as_of)}</p>}
          {(source.name === "ptax" || source.name === "coingecko") && <p>Sem chave.</p>}
          {source.name === "coingecko" && <p>Só para moeda sem par na OKX. Powered by CoinGecko.</p>}
          {source.name === "coingecko" && source.last_error_code === "invalid_response" && <p role="status">Sem cotação para uma moeda: mais de uma moeda com esse símbolo.</p>}
          {credential && <form className="ajustes__form" noValidate onSubmit={event => { event.preventDefault(); if (credential.value.trim()) mutate(`/keys/${source.name}`, "PUT", { key: credential.value }); }}>
            <label htmlFor={`key-${source.name}`}>Chave do {label}</label>
            <input id={`key-${source.name}`} type="password" autoComplete="off" value={credential.value} onChange={event => credential.setValue(event.target.value)} maxLength={1024} aria-invalid={keyError?.method === "PUT" || undefined} aria-describedby={keyError ? `key-error-${source.name}` : undefined} />
            {keyError && <p id={`key-error-${source.name}`} role="alert">{keyError.message}</p>}
            <p>{credential.configured ? "Chave salva no cofre." : "Nenhuma chave salva."}</p>
            <Button type="submit" disabled={change.isPending || !credential.value.trim()}>Salvar chave do {label}</Button>
            {credential.configured && <Button disabled={change.isPending} onClick={() => mutate(`/keys/${source.name}`, "DELETE")}>Remover chave do {label}</Button>}
          </form>}
          {source.name === "alpha_vantage" && <>
            <Button aria-pressed={data.fallback_enabled} disabled={change.isPending} onClick={() => mutate("/fallback", "PATCH", { enabled: !data.fallback_enabled })}>Usar o Alpha Vantage como reserva</Button>
            <p>Fonte de reserva {data.fallback_enabled ? "ligada" : "desligada"}.</p>
          </>}
        </article>;
      })}
      <p className="muted">Sábado e domingo não têm pregão nem PTAX. Vale o último dia útil, sempre com a data.</p>
      <div className="ajustes__form"><Button disabled={change.isPending} onClick={() => mutate("/refresh", "POST")}>Atualizar cotações</Button></div>
    </>}
    <p role="status">{change.isPending ? "Atualizando cotações…" : notice}</p>
    {error && !error.path.startsWith("/keys/") && <p role="alert">{error.message}</p>}
    <Benchmarks />
  </section>;
}
