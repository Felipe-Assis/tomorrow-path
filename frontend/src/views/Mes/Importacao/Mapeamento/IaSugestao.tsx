// Pedido de sugestão à IA no mapeamento (ADR-13 §5). Abrir a folha só monta a prévia no PC; nada sai
// sem o dono marcar que conferiu e apertar Enviar. A confirmação vale para um texto (hash) e cai se a
// amostra, o modelo ou a revisão dos ajustes mudarem. A sugestão volta para o formulário, nunca salva.
import { useEffect, useId, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { ApiError } from "../../../../api/client";
import { aiRequestsKey, previewMapping, sendMapping, useAISettings, type MappingPreview } from "../../../../api/ai";
import { Icon } from "../../../../app/Icons";
import Button from "../../../../components/Button";
import { FieldError, Sheet } from "../../../Dinheiro/shared";
import { aiErrorMessage, applySuggestion, consentKey, needsNewPreview, sampleFor, usd } from "./ia";
import type { Mapping, Sample } from "./model";
import "./IaSugestao.css";

type Failure = { message: string; code: string };

export default function IaSugestao({ inspection, disabled, onSuggested, focusAfter }: {
  inspection: Sample;
  disabled?: boolean;
  onSuggested: (mapping: Mapping, missing: string[]) => void;
  /** Para onde o foco vai quando a sugestão entra no formulário. */
  focusAfter: () => HTMLElement | null;
}) {
  const settings = useAISettings();
  const [open, setOpen] = useState(false);
  const status = settings.error instanceof ApiError ? settings.error : null;
  // Servidor sem a rota da IA (antes do A-1) ou leitura falhou: o mapeamento manual segue sozinho.
  if (settings.isPending || status?.status === 404) return null;
  // Permissão vem da origem do pedido (o servidor responde not_on_mobile ao celular), não da largura.
  if (status?.code === "not_on_mobile") {
    return <p className="money-note mapping__ai-note">A sugestão da IA é pedida no PC. Aqui, escolha as colunas à mão.</p>;
  }
  if (settings.isError || !settings.data) return null;
  const ai = settings.data;
  const prepared = sampleFor(inspection);
  if (!ai.enabled || !ai.key_present) {
    return <p className="money-note mapping__ai-note">{ai.key_present ? "A IA está desligada." : "A IA não tem chave."} Para pedir uma sugestão de colunas, ligue em <Link to="/ajustes/ia">Ajustes › IA</Link>.</p>;
  }
  if (!prepared.ok) return <p className="money-note mapping__ai-note">{prepared.reason}</p>;
  return <div className="mapping__ai">
    <Button aria-disabled={disabled || undefined} onClick={() => { if (!disabled) setOpen(true); }}>
      <Icon name="i-importar" />Pedir sugestão à IA
    </Button>
    <span className="money-note">Mostra antes o texto exato que sairia. Nada é enviado sem a sua confirmação.</span>
    {open && <Consent inspection={inspection} focusAfter={focusAfter} onClose={() => setOpen(false)} onSuggested={(mapping, missing) => { setOpen(false); onSuggested(mapping, missing); }} />}
  </div>;
}

function Consent({ inspection, focusAfter, onClose, onSuggested }: { inspection: Sample; focusAfter: () => HTMLElement | null; onClose: () => void; onSuggested: (mapping: Mapping, missing: string[]) => void }) {
  // A folha devolve o foco a quem abriu; com sugestão aplicada, vai para o aviso de revisão.
  const returnFocus = useRef<(() => HTMLElement | null) | null>(null);
  const settings = useAISettings();
  const client = useQueryClient();
  const id = useId();
  const prepared = sampleFor(inspection);
  const [preview, setPreview] = useState<{ data: MappingPreview; key: string } | null>(null);
  const [checked, setChecked] = useState(false);
  const [phase, setPhase] = useState<"loading" | "ready" | "sending">("loading");
  const [failure, setFailure] = useState<Failure | null>(null);
  const [checkError, setCheckError] = useState<string>();
  const sending = useRef(false);
  const started = useRef(false);
  // A folha fechou (Esc não cancelável do Chromium, por exemplo): a resposta não entra mais no formulário.
  const alive = useRef(true);
  const ai = settings.data;
  const currentKey = prepared.ok && ai ? consentKey(prepared.sample, ai.model, ai.revision) : "";
  // Outra aba trocou o modelo ou a chave (a revisão sobe): a prévia na tela não é mais a que sairia.
  const stale = Boolean(preview && (preview.key !== currentKey || preview.data.modelo !== ai?.model));

  async function load() {
    if (!prepared.ok || sending.current) return;
    setPhase("loading"); setFailure(null); setPreview(null); setChecked(false); setCheckError(undefined);
    try {
      // Revisão fresca antes da prévia, para a confirmação valer para o que o servidor vai conferir.
      const fresh = (await settings.refetch()).data;
      if (!fresh) throw new ApiError(0, "network", "");
      const data = await previewMapping(prepared.sample);
      setPreview({ data, key: consentKey(prepared.sample, fresh.model, fresh.revision) });
    } catch (error) {
      const code = error instanceof ApiError ? error.code : "network";
      setFailure({ code, message: aiErrorMessage(code, error instanceof ApiError ? error.message : "", "preview") });
    } finally { setPhase("ready"); }
  }
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void load();
  });
  useEffect(() => { if (stale) setChecked(false); }, [stale]);
  // Rearma no setup: o StrictMode de desenvolvimento monta, desmonta e monta de novo.
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);

  async function send() {
    if (sending.current || !preview || stale || !prepared.ok) return;
    if (!checked) { setCheckError("Marque que conferiu o texto antes de enviar."); document.getElementById(`${id}-ok`)?.focus(); return; }
    sending.current = true; setPhase("sending"); setFailure(null);
    try {
      const answer = await sendMapping(prepared.sample, preview.data.payload_sha256);
      if (!alive.current) return;
      const applied = applySuggestion(answer.mapping, inspection);
      if (!applied.ok) throw new ApiError(0, "ia_resposta_invalida", "");
      returnFocus.current = focusAfter;
      onSuggested(applied.mapping, applied.missing);
    } catch (error) {
      if (!alive.current) return;
      // Fora do ApiError só sobra falha local ao ler a resposta, não de rede.
      const code = error instanceof ApiError ? error.code : "ia_resposta_invalida";
      setFailure({ code, message: aiErrorMessage(code, error instanceof ApiError ? error.message : "", "send") });
      // O servidor consome a confirmação no envio: repetir exige nova prévia e novo aceite.
      if (needsNewPreview(code)) { setPreview(null); setChecked(false); }
    } finally {
      sending.current = false;
      if (alive.current) setPhase("ready");
      void client.invalidateQueries({ queryKey: aiRequestsKey });
    }
  }

  const data = preview?.data;
  return <Sheet title="Pedir sugestão à IA" onClose={onClose} busy={phase === "sending"} returnFocus={returnFocus}>
    {(close) => <div className="sheet__body ai-consent" aria-busy={phase !== "ready"}>
      <p>A IA só propõe como ler as colunas. Você confere tudo antes de salvar o perfil, e nenhum lançamento é gravado por ela.</p>
      {phase === "loading" && <p role="status">Montando, neste PC, o texto que sairia…</p>}
      {data && <>
        <dl className="ai-consent__facts">
          <div><dt>Destino</dt><dd>{data.destino}</dd></div>
          <div><dt>Modelo</dt><dd>{data.modelo}</dd></div>
          <div><dt>Linhas da amostra</dt><dd>{data.linhas === 1 ? "1 linha" : `${data.linhas} linhas`}</dd></div>
          <div><dt>Custo estimado</dt><dd>{usd(data.custo_estimado_usd)}</dd></div>
          <div className="ai-consent__wide"><dt>Retenção</dt><dd>{data.retencao}</dd></div>
        </dl>
        <p className="money-note">{data.observacao}</p>
        <div className="ai-consent__payload" role="region" aria-labelledby={`${id}-payload`} tabIndex={0}>
          <h3 id={`${id}-payload`}>Texto exato que vai para a OpenAI</h3>
          <pre>{data.payload_text}</pre>
        </div>
        <p className="money-note ai-consent__hash">{`A confirmação vale só para este texto. Código de conferência: ${data.payload_sha256.slice(0, 16)}…`}</p>
        {stale ? <p className="notice notice--attention" role="alert"><Icon name="i-atencao" />Os ajustes da IA mudaram depois desta prévia. Abra a prévia de novo para conferir o texto que sairia agora.</p>
          : <div className="field">
            <label className="money-check"><input id={`${id}-ok`} type="checkbox" checked={checked} disabled={phase === "sending"} aria-invalid={Boolean(checkError) || undefined} aria-describedby={checkError ? `${id}-ok-error` : undefined}
              onChange={(event) => { setChecked(event.target.checked); setCheckError(undefined); }} />
              <span>{`Conferi o texto e quero enviá-lo para ${data.destino}.`}</span></label>
            <FieldError id={`${id}-ok-error`} message={checkError} />
          </div>}
      </>}
      {failure && <div className="notice notice--attention" role="alert"><Icon name="i-atencao" /><span>{failure.message} <span className="ai-consent__code">{`Código: ${failure.code}.`}</span></span></div>}
      {phase === "sending" && <p role="status">Enviando à OpenAI e conferindo a resposta…</p>}
      <div className="sheet__actions">
        {data && !stale ? <Button variant="primary" aria-disabled={phase === "sending" || undefined} onClick={() => void send()}>{phase === "sending" ? "Enviando…" : "Enviar à OpenAI"}</Button>
          : phase === "ready" && <Button variant="primary" onClick={() => void load()}>Abrir a prévia de novo</Button>}
        <Button variant="ghost" aria-disabled={phase === "sending" || undefined} onClick={() => { if (!sending.current) close(); }}>Fechar sem enviar</Button>
      </div>
    </div>}
  </Sheet>;
}
