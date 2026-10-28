import { useLayoutEffect, useRef, useState } from "react";
import Button from "../../../components/Button";
import { useSaveSettings, type Settings } from "../../../api/settings";
import "./Mcp.css";

export default function Mcp({ settings }: { settings: Settings }) {
  const save = useSaveSettings();
  const command = useRef<HTMLTextAreaElement>(null);
  const [copyState, setCopyState] = useState<"idle" | "busy" | "copied" | "error">("idle");
  const enabled = settings.mcp_enabled ?? false;
  useLayoutEffect(() => {
    const element = command.current;
    if (!element) return;
    let width = 0;
    const resize = () => {
      if (element.clientWidth === width) return;
      width = element.clientWidth;
      element.style.height = "auto";
      element.style.height = `${element.scrollHeight + element.offsetHeight - element.clientHeight}px`;
    };
    const observer = new ResizeObserver(resize);
    observer.observe(element);
    resize();
    return () => observer.disconnect();
  }, [enabled, settings.mcp_command]);

  async function copyCommand() {
    if (copyState === "busy" || !settings.mcp_command) return;
    setCopyState("busy");
    try {
      await navigator.clipboard.writeText(settings.mcp_command);
      setCopyState("copied");
    } catch {
      setCopyState("error");
    }
  }

  return <section id="mcp" className="ajustes__section" aria-labelledby="mcp-title">
    <h2 id="mcp-title">Claude (MCP)</h2>
    <p>Quando o Claude usa estas ferramentas, as respostas delas vão para a Anthropic junto com a conversa. Ligue só se quiser isso.</p>
    <p>Antes de ligar, confira em claude.ai que o uso das conversas para treino está desligado. Assim elas ficam guardadas por 30 dias, não 5 anos.</p>
    <p>Deixa o Claude ler suas fichas de semana e mês, metas e lançamentos mascarados. Nada muda seus dados. Sono, chaves e senhas ficam de fora.</p>
    <div className="ajustes__setting">
      <h3 id="mcp-access-label">Deixar o Claude ler o TomorrowPath</h3>
      <button type="button" className="switch" aria-labelledby={`mcp-access-label mcp-${enabled ? "on" : "off"}`} aria-pressed={enabled} aria-disabled={save.busy} aria-busy={save.busy} onClick={() => {
        if (save.busy) return;
        setCopyState("idle");
        save.mutate({ mcp_enabled: !enabled });
      }}><span className="switch__track" aria-hidden="true" /><span id="mcp-on" className="switch__on">Ligado</span><span id="mcp-off" className="switch__off">Desligado</span></button>
    </div>
    {enabled && settings.mcp_command && <div className="ajustes__form">
      <label htmlFor="mcp-command">Configurar no Claude Code</label>
      <textarea ref={command} className="mcp__command" id="mcp-command" readOnly rows={1} value={settings.mcp_command} onFocus={event => event.currentTarget.select()} />
      <Button aria-disabled={copyState === "busy"} onClick={copyCommand}>Copiar comando</Button>
      <p role="status">{copyState === "copied" ? "Comando copiado." : ""}</p>
      {copyState === "error" && <p role="alert">Não foi possível copiar o comando. Selecione o texto e copie.</p>}
    </div>}
    {save.isError && <p role="alert">Não foi possível salvar o ajuste. Tente de novo.</p>}
  </section>;
}
