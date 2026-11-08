import { useEffect } from "react";
import { useSettings } from "../../api/settings";
import Button from "../../components/Button";
import PageHeader from "../../components/PageHeader";
import ErrorState from "../../components/ErrorState";
import Geral from "./Geral";
import Google from "./Google";
import Integracoes, { date, integrationName } from "./Integracoes";
import Backup from "./Backup";
import Exportar from "./Exportar";
import Sobre from "./Sobre";
import Horarios from "./Horarios";
import Pluggy from "./Pluggy";
import Okx from "./Okx";
import Cotacoes from "./Cotacoes";
import LastFm from "./LastFm";

import Pulseira from "./Pulseira";
import Mcp from "./Mcp";
import RevisaoAgendada from "./RevisaoAgendada";
import SugestaoCategoria from "./SugestaoCategoria";
import Ia from "./Ia";
import Importacao from "./Importacao";
import StartLink from "../Comecar/StartLink";
import "./Ajustes.css";

export default function Ajustes() {
  const query = useSettings();
  const settings = query.data;
  const sources = settings?.integrations.filter(item => item.name !== "weather");
  const failed = sources?.find(item => ["erro", "atrasada", "precisa_entrar"].includes(item.status));
  const hasRead = sources?.some(item => item.last_success_at);
  const title = failed ? `${integrationName(failed.name)} ${failed.last_success_at ? `não atualiza desde ${date(failed.last_success_at)}` : "ainda não foi lida"}.` : hasRead ? "Suas fontes estão reunidas aqui." : "Nenhum arquivo importado.";
  const updated = sources?.filter(item => item.status === "ok" && item.last_success_at)
    .map(item => `${integrationName(item.name)}: leitura concluída em ${date(item.last_success_at!)}.`).join(" · ");
  const subtitle = failed ? updated || "Importe um arquivo atualizado em Importação." : !hasRead ? "Importe um arquivo da B3, do Inter ou da OKX em Importação." : undefined;
  useEffect(() => { document.title = `${settings ? title : "Ajustes"} · TomorrowPath`; }, [settings, title]);
  if (!settings) return <><PageHeader title="Ajustes" />{query.isError ? <ErrorState title="Não foi possível carregar os ajustes" onRetry={() => void query.refetch()}>Tente de novo para ler as preferências salvas no PC.</ErrorState> : <p role="status">Carregando ajustes…</p>}</>;
  return <>
    <PageHeader kicker="Ajustes" title={title} sub={subtitle} long />
    <StartLink />
    {query.isError && <ErrorState title="Os ajustes podem estar desatualizados" onRetry={() => void query.refetch()}>A última leitura continua na tela. Atualize antes de fazer outra mudança.</ErrorState>}
    <div className="ajustes">
      <nav className="ajustes__toc" aria-label="Seções de Ajustes"><a href="#integracoes">Integrações</a><a href="#google">Google</a><a href="#pluggy">Meu Pluggy</a><a href="#okx">OKX</a><a href="#cotacoes">Cotações</a><a href="#lastfm">Last.fm</a><a href="#mcp">Claude (MCP)</a><a href="#revisao-agendada">Revisão agendada</a><a href="#sugestao-categoria">Sugestão de categoria</a><a href="#ia">IA (OpenAI)</a><a href="#importacao">Importação de planilhas</a><a href="#horarios">Horários</a><a href="#pulseira">Pulseira</a><a href="#geral">Aparência</a><a href="#backup">Backup</a><a href="#exportar">Exportar</a><a href="#sobre">Sobre</a></nav>
      <div className="ajustes__groups">
        <Integracoes settings={settings} />
        <Google />
        <Pluggy />
        <Okx />
        <Cotacoes />
        <LastFm />

        <Mcp settings={settings} />
        <RevisaoAgendada />
        <SugestaoCategoria />
        <Ia />
        <Importacao />
        <Horarios settings={settings} />
        <Pulseira />
        <Geral settings={settings} />
        <Backup /><Exportar /><Sobre />
        <Button onClick={() => void query.refetch()} disabled={query.isFetching}>Atualizar ajustes</Button>
      </div>
    </div>
  </>;
}
