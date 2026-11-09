// Subpágina de Ajustes: a seção de sempre, com o título da página e o caminho de volta ao índice.
import { Link } from "react-router-dom";
import { useSettings } from "../../api/settings";
import Button, { ButtonLink } from "../../components/Button";
import ErrorState from "../../components/ErrorState";
import PageHeader from "../../components/PageHeader";
import type { Secao } from "./secoes";
import "./Ajustes.css";

export default function AjustesSecao({ item }: { item: Secao }) {
  const query = useSettings();
  const settings = query.data;
  const page = item.page;
  const needsSettings = typeof page === "function";
  return <>
    <PageHeader kicker={<Link to="/ajustes">Ajustes</Link>} title={item.name} />
    {needsSettings && query.isError && (settings
      ? <ErrorState title="Os ajustes podem estar desatualizados" onRetry={() => void query.refetch()}>A última leitura continua na tela. Atualize antes de fazer outra mudança.</ErrorState>
      : <ErrorState title="Não foi possível carregar os ajustes" onRetry={() => void query.refetch()}>Tente de novo para ler as preferências salvas no PC.</ErrorState>)}
    {needsSettings && !settings && !query.isError && <p role="status">Carregando ajustes…</p>}
    {(!needsSettings || settings) && <div className="ajustes ajustes--secao">{needsSettings ? page(settings!) : page}</div>}
    <div className="ajustes__actions">
      {needsSettings && settings && <Button onClick={() => void query.refetch()} disabled={query.isFetching}>Atualizar ajustes</Button>}
      <ButtonLink variant="ghost" to="/ajustes">Voltar para Ajustes</ButtonLink>
    </div>
  </>;
}
