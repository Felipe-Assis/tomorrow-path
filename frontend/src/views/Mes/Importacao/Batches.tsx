// Últimas importações dos bancos (GET /api/imports): continuar ou descartar a prévia aberta e
// desfazer um lote aplicado, com a simulação do undo antes (03 §4.1 "Desfazer").
import { useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiError, del, postJson, request } from "../../../api/client";
import type { components } from "../../../api/types";
import Button, { ButtonLink } from "../../../components/Button";
import { pdfFailure } from "./cardStatement";
import { ofxFailure } from "./ofxFailure";
import { accountLabel, CURRENCY_MISMATCH } from "./currency";
import { plural, shortDate, type Account } from "../../Dinheiro/model";
import { Pill, Sheet } from "../../Dinheiro/shared";
import { useRefreshMonth } from "../api";

export type Batch = components["schemas"]["BatchPreview"]["batch"];
type UndoPreview = components["schemas"]["UndoPreviewOut"];

export const useBatches = () => useQuery({ queryKey: ["imports"], queryFn: () => request<Batch[]>("/api/imports"), retry: false });

const localDate = (iso: string) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date(iso));

function UndoSheet({ batch, plan, onDone, onClose }: { batch: Batch; plan: UndoPreview; onDone: (text: string) => Promise<void>; onClose: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const busyRef = useRef(false);
  const linked = plan.transfers ?? [];
  const released = plan.released_payment_count ?? 0;
  const reasons = [
    plan.edited_count ? `${plural(plan.edited_count, "lançamento foi revisado ou editado", "lançamentos foram revisados ou editados")} depois da importação` : "",
    plan.dependent_count ? plural(plan.dependent_count, "vínculo depende dela", "vínculos dependem dela") : "",
    plan.closed_months.length ? `${plural(plan.closed_months.length, "mês está fechado", "meses estão fechados")} (${plan.closed_months.join(", ")})` : "",
    plan.undo_first ? `o arquivo ${plan.undo_first.display_name}, importado em ${new Date(plan.undo_first.committed_at).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}, também traz um Pix devolvido daqui e precisa ser desfeito antes` : "",
  ].filter(Boolean);
  async function undo(close: () => void) {
    if (busyRef.current) return;
    busyRef.current = true; setBusy(true); setError("");
    try {
      await postJson(`/api/imports/${batch.id}/undo`, { expected_revision: batch.revision });
      await onDone("Importação desfeita.");
      close();
    } catch (failure) { setError(failure instanceof ApiError ? failure.message : "Não foi possível desfazer a importação. Tente de novo."); }
    finally { busyRef.current = false; setBusy(false); }
  }
  async function undoTransfers(close: () => void) {
    if (busyRef.current) return;
    busyRef.current = true; setBusy(true); setError("");
    try {
      await postJson("/api/money/transfers/undo", { transfers: linked });
      await onDone(`${plural(linked.length, "transferência desfeita", "transferências desfeitas")}. Agora você pode desfazer a importação.`);
      close();
    } catch (failure) { setError(failure instanceof ApiError ? failure.message : "Não foi possível desfazer as transferências. Tente de novo."); }
    finally { busyRef.current = false; setBusy(false); }
  }
  return <Sheet title="Desfazer importação" onClose={onClose} busy={busy}>
    {(close) => <div className="sheet__body">
      <p className="sheet__ctx">{batch.display_name}</p>
      {plan.can_undo ? <ul className="sheet__list">
        <li>{plural(plan.void_count, "lançamento sai", "lançamentos saem")} do TomorrowPath.</li>
        {plan.keep_shared_count > 0 && <li>{plural(plan.keep_shared_count, "lançamento continua", "lançamentos continuam")}, porque também {plan.keep_shared_count === 1 ? "veio" : "vieram"} de outro arquivo ou foi lançado à mão.</li>}
        {plan.restore_count > 0 && <li>{plural(plan.restore_count, "lançamento volta", "lançamentos voltam")} a ser como era antes.</li>}
        {released > 0 && <li>{plural(released, "pagamento de fatura volta", "pagamentos de fatura voltam")} a contar como gasto único, porque as compras saem.</li>}
      </ul> : <p>Esta importação não pode ser desfeita: {reasons.join("; ")}. Reabra o mês ou desfaça o que depende dela antes.</p>}
      {error && <p className="notice notice--attention" role="alert">{error}</p>}
      <div className="sheet__actions">
        {!plan.can_undo && linked.length > 0 && <Button variant="danger" aria-disabled={busy || undefined} onClick={() => void undoTransfers(close)}>{busy ? "Desfazendo…" : `Desfazer ${plural(linked.length, "transferência", "transferências")}`}</Button>}
        {plan.can_undo && <Button variant="danger" aria-disabled={busy || undefined} onClick={() => void undo(close)}>{busy ? "Desfazendo…" : "Desfazer importação"}</Button>}
        <Button variant="ghost" aria-disabled={busy || undefined} onClick={() => { if (!busyRef.current) close(); }}>Manter importação</Button>
      </div>
    </div>}
  </Sheet>;
}

export default function Batches({ accounts, openId, onOpen }: { accounts: Account[]; openId?: number; onOpen: (batch: Batch) => void }) {
  const client = useQueryClient();
  const batches = useBatches();
  const refreshMonth = useRefreshMonth();
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [undoing, setUndoing] = useState<{ batch: Batch; plan: UndoPreview } | null>(null);
  const name = (id: number) => accountLabel(accounts.find((item) => item.id === id));
  const refresh = () => Promise.all([client.invalidateQueries({ queryKey: ["imports"] }), refreshMonth()]);
  async function act(action: () => Promise<string | void>) {
    setError(""); setStatus("");
    try { const text = await action(); if (text) setStatus(text); }
    catch (failure) { setError(failure instanceof ApiError ? failure.message : "Não foi possível concluir. Tente de novo."); }
  }
  // As dez mais recentes e toda prévia aberta, que segura o fechamento de qualquer mês (1.9a). A prévia
  // que já está aberta acima sai da lista, para não repetir "Continuar" e "Descartar prévia".
  const items = (batches.data ?? []).filter((item) => item.id !== openId).filter((item, index) => index < 10 || item.state === "preview");
  return <section className="import-batches" aria-labelledby="batches-title">
    <h2 id="batches-title">Últimas importações</h2>
    {batches.isPending && <p className="money-note">Carregando as importações…</p>}
    {batches.isError && <p className="notice notice--attention" role="alert">Não foi possível carregar as importações. <Button variant="ghost" onClick={() => void batches.refetch()}>Tentar de novo</Button></p>}
    {batches.data && !items.length && <p className="money-note">{batches.data.length ? "Nenhuma outra importação." : "Nenhum extrato ou fatura importado ainda."}</p>}
    {items.length > 0 && <ul>{items.map((batch) => <li key={batch.id}>
      <div className="import-batches__text">
        <span className="import-batches__name">{batch.display_name}</span>
        <span className="money-note">{name(batch.account_id)} · {batch.state === "committed" && batch.committed_at
          ? `importado em ${shortDate(localDate(batch.committed_at))} · ${plural(batch.created_count, "lançamento novo", "lançamentos novos")}`
          : batch.state === "preview" ? plural(batch.row_count, "linha lida", "linhas lidas") : `${plural(batch.row_count, "linha", "linhas")}`}</span>
        {batch.state === "preview" && batch.card_statement && !batch.card_statement.confirmed && <span className="money-note">Falta confirmar as datas da fatura.</span>}
      </div>
      {batch.state === "undone" && <Pill tone="neutral" icon="i-estorno">Desfeita</Pill>}
      {batch.state === "failed" && <Pill tone="attention" icon="i-atencao">Não foi lida</Pill>}
      {batch.state === "preview" && <Pill tone="attention" icon="i-atencao">Prévia aberta</Pill>}
      <div className="import-batches__actions">
        {batch.state === "committed" && batch.card_statement?.invoice_id != null && <ButtonLink to={`/dinheiro/faturas/${batch.card_statement.invoice_id}`}>Revisar fatura</ButtonLink>}
        {batch.state === "committed" && batch.can_undo && <Button onClick={() => void act(async () => {
          setUndoing({ batch, plan: await postJson<UndoPreview>(`/api/imports/${batch.id}/undo-preview`) });
        })}>Desfazer importação</Button>}
        {batch.state === "preview" && <>
          <Button onClick={() => onOpen(batch)}>Continuar</Button>
          <Button variant="ghost" onClick={() => void act(async () => { await del(`/api/imports/${batch.id}/preview`); await refresh(); return "Prévia descartada."; })}>Descartar prévia</Button>
        </>}
      </div>
      {batch.state === "failed" && batch.error_code === "currency_mismatch" && <p className="money-note">{CURRENCY_MISMATCH}</p>}
      {batch.state === "failed" && batch.format === "ofx" && ofxFailure(batch.error_code ?? "") && <p className="money-note">{ofxFailure(batch.error_code ?? "")}</p>}
      {batch.state === "failed" && batch.error_code !== "currency_mismatch" && batch.format === "pdf" && <p className="money-note">{pdfFailure(batch.error_code ?? "failed")}</p>}
    </li>)}</ul>}
    {error && <p className="notice notice--attention" role="alert">{error}</p>}
    <p className="money-status" role="status">{status}</p>
    {undoing && <UndoSheet batch={undoing.batch} plan={undoing.plan} onClose={() => setUndoing(null)}
      onDone={async (text) => { await refresh(); setStatus(text); }} />}
  </section>;
}
