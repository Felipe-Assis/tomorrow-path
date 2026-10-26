import { useEffect } from "react";
import { useSettings } from "../../api/settings";
import Button from "../../components/Button";
import PageHeader from "../../components/PageHeader";
import ErrorState from "../../components/ErrorState";
import Geral from "./Geral";
import Integracoes, { date, integrationName } from "./Integracoes";
import Exportar from "./Exportar";
import Sobre from "./Sobre";
import "./Ajustes.css";

export default function Ajustes() {
  const query = useSettings();
  const settings = query.data;
  const failed = settings?.integrations.find(item => ["erro", "atrasada", "precisa_entrar"].includes(item.status));
  const title = failed ? `${integrationName(failed.name)} ${failed.last_success_at ? `não atualiza desde ${date(failed.last_success_at)}` : "ainda não foi lida"}.` : settings?.integrations.some(item => item.last_success_at) ? "Suas fontes estão reunidas aqui." : "Nenhuma integração conectada";
  useEffect(() => { document.title = `${settings ? title : "Ajustes"} · TomorrowPath`; }, [settings, title]);
  if (!settings) return <><PageHeader title="Ajustes" />{query.isError ? <ErrorState title="Não foi possível carregar os ajustes" onRetry={() => void query.refetch()}>Tente de novo para ler as preferências salvas no PC.</ErrorState> : <p role="status">Carregando ajustes…</p>}</>;
  return <>
    <PageHeader kicker="Ajustes" title={title} long />
    {!settings.integrations.some(item => item.last_success_at) && <p className="muted">Conecte as fontes para ver quando seus dados foram lidos</p>}
    {query.isError && <ErrorState title="Os ajustes podem estar desatualizados" onRetry={() => void query.refetch()}>A última leitura continua na tela. Atualize antes de fazer outra mudança.</ErrorState>}
    <div className="ajustes">
      <nav className="ajustes__toc" aria-label="Seções de Ajustes"><a href="#integracoes">Integrações</a><a href="#geral">Aparência</a><a href="#exportar">Exportar</a><a href="#sobre">Sobre</a></nav>
      <div className="ajustes__groups">
        <Integracoes settings={settings} />
        <Geral settings={settings} />
        <Exportar /><Sobre />
        <Button onClick={() => void query.refetch()} disabled={query.isFetching}>Atualizar ajustes</Button>
      </div>
    </div>
  </>;
}
