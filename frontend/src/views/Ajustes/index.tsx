import { useQueryClient } from "@tanstack/react-query";
import { Link, Navigate, useLocation } from "react-router-dom";
import { aiSettingsKey, type AISettings } from "../../api/ai";
import { useSettings } from "../../api/settings";
import { Icon } from "../../app/Icons";
import Button from "../../components/Button";
import ErrorState from "../../components/ErrorState";
import PageHeader from "../../components/PageHeader";
import StartLink from "../Comecar/StartLink";
import { grupos, sectionForHash } from "./secoes";
import "./Ajustes.css";

export default function Ajustes() {
  const { hash, search } = useLocation();
  const query = useSettings();
  const client = useQueryClient();
  // Links antigos (/ajustes#horarios, o retorno do OAuth do Google) seguem para a subpágina.
  const target = sectionForHash(hash);
  if (target) return <Navigate to={{ pathname: `/ajustes/${target}`, search }} replace />;
  const settings = query.data;
  // Só lê o cache: o estado da IA aparece se a tela da IA já o buscou nesta sessão.
  const ai = client.getQueryData<AISettings>(aiSettingsKey);
  return <>
    <PageHeader title="Ajustes" />
    <StartLink />
    {query.isError && (settings
      ? <ErrorState title="Os ajustes podem estar desatualizados" onRetry={() => void query.refetch()}>A última leitura continua na tela. Atualize antes de fazer outra mudança.</ErrorState>
      : <ErrorState title="Não foi possível carregar os ajustes" onRetry={() => void query.refetch()}>Tente de novo para ler as preferências salvas no PC.</ErrorState>)}
    {!settings && !query.isError && <p role="status">Carregando ajustes…</p>}
    <nav className="ajustes-indice" aria-label="Seções de Ajustes">
      {grupos.map((group, index) => <section key={group.title} className="ajustes-indice__grupo" aria-labelledby={`ajustes-grupo-${index}`}>
        <h2 id={`ajustes-grupo-${index}`} className="ajustes-indice__titulo">{group.title}</h2>
        <ul>{group.items.map(item => {
          const line = settings && item.line(settings, ai);
          return <li key={item.slug}>
            <Link className="ajustes-indice__item" to={`/ajustes/${item.slug}`} aria-labelledby={`ajustes-${item.slug}-nome`} aria-describedby={line ? `ajustes-${item.slug}-estado` : undefined}>
              <Icon name={item.icon} />
              <span className="ajustes-indice__texto">
                <span id={`ajustes-${item.slug}-nome`} className="ajustes-indice__nome">{item.name}</span>
                {line && <span id={`ajustes-${item.slug}-estado`} className={line.attention ? "ajustes-indice__estado ajustes-indice__estado--atencao" : "ajustes-indice__estado"}>{line.attention && <Icon name="i-atencao" />}{line.text}</span>}
              </span>
              <Icon name="i-chevron" />
            </Link>
          </li>;
        })}</ul>
      </section>)}
    </nav>
    <Button onClick={() => void query.refetch()} disabled={query.isFetching}>Atualizar ajustes</Button>
  </>;
}
