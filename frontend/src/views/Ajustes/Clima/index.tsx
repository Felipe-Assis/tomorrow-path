import { useMutation, useQueryClient } from "@tanstack/react-query";
import Button from "../../../components/Button";
import { Icon } from "../../../app/Icons";
import { lastRead } from "../Integracoes";
import { refreshKey, saveWeather, useWeather, weatherKey } from "./api";
import "./Clima.css";

export default function Clima() {
  const query = useWeather();
  const client = useQueryClient();
  const save = useMutation({
    mutationFn: saveWeather,
    onMutate: async () => {
      await Promise.all([client.cancelQueries({ queryKey: weatherKey }), client.cancelQueries({ queryKey: refreshKey })]);
    },
    onSuccess: async data => {
      client.setQueryData(weatherKey, data);
      client.setQueryData(refreshKey, data);
      await client.invalidateQueries({ queryKey: ["settings"] });
      if (data.enabled) await client.invalidateQueries({ queryKey: refreshKey });
    },
  });
  const data = query.data;
  const status = !data?.enabled ? "Clima desligado" : data.integration.status === "ok" ? "Leitura concluída" : data.integration.status === "atrasada" ? "Leitura atrasada" : "Não foi possível atualizar";
  return <article id="integration-weather" className="ajustes__integration" aria-labelledby="title-weather">
    <h3 id="title-weather">Clima</h3>
    <p>Rio de Janeiro · Só a cidade sai deste PC.</p>
    {!data && !query.isError && <p role="status">Carregando clima…</p>}
    {query.isError && <><p role="alert">{data ? "Os dados do clima podem estar desatualizados." : "Não foi possível carregar o clima."}</p><Button onClick={() => void query.refetch()} disabled={query.isFetching}>Tentar de novo</Button></>}
    {data && <>
      <p className="ajustes__state" role="status"><Icon name={data.integration.status === "erro" || data.stale ? "i-erro" : "i-ajustes"} />{status}</p>
      <p className="muted">{lastRead(data.integration.last_success_at)}</p>
      <Button aria-pressed={data.enabled} disabled={save.isPending || query.isFetching} onClick={() => save.mutate(!data.enabled)}>
        Mostrar o tempo no céu do Hoje<span aria-hidden="true">: {data.enabled ? "ligado" : "desligado"}</span>
      </Button>
    </>}
    {save.isError && <p role="alert">Não foi possível salvar o ajuste. Tente de novo.</p>}
    <p className="muted">Sem clima, o céu continua pela hora.</p>
    <p className="clima__attribution">Dados do tempo: <a href="https://open-meteo.com/">Open-Meteo.com</a> (<a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>)</p>
    {data?.provider === "met_norway" && <p className="clima__attribution">MET Norway (CC BY 4.0) · <a href="https://www.met.no/">Fonte da última leitura</a></p>}
  </article>;
}
