import Button from "../../../components/Button";
import { useSaveSettings, type Settings } from "../../../api/settings";

export default function Mcp({ settings }: { settings: Settings }) {
  const save = useSaveSettings();
  return <section id="mcp" className="ajustes__section" aria-labelledby="mcp-title">
    <h2 id="mcp-title">Claude (MCP)</h2>
    <p>As respostas destas ferramentas são enviadas ao Claude quando ele as usa. Ligue só se quiser isso.</p>
    <p>Quando o Claude usa estas ferramentas, as respostas delas vão para a Anthropic junto com a conversa. Antes de ligar, confira em claude.ai que o uso das conversas para treino está desligado. Assim elas ficam guardadas por 30 dias, não 5 anos.</p>
    <Button aria-pressed={settings.mcp_enabled ?? false} disabled={save.busy} onClick={() => save.mutate({ mcp_enabled: !settings.mcp_enabled })}>Servidor MCP<span aria-hidden="true">: {settings.mcp_enabled ? "ligado" : "desligado"}</span></Button>
    {settings.mcp_command && <div className="ajustes__form"><label htmlFor="mcp-command">Configurar no Claude Code</label><input id="mcp-command" readOnly value={settings.mcp_command} onFocus={event => event.currentTarget.select()} /></div>}
    {save.isError && <p role="alert">Não foi possível salvar o ajuste. Confira os valores e tente de novo.</p>}
  </section>;
}
