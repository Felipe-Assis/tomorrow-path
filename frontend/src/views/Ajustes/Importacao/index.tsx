// Ajustes › Importação (I-2, item 5): os perfis de planilha salvos, com renomear e apagar
// (/api/imports/profiles). Perfil usado por uma prévia aberta ou por uma importação não sai (409 perfil_em_uso).
import { useRef, useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiError, del, patchJson, request } from "../../../api/client";
import type { components } from "../../../api/types";
import { Icon } from "../../../app/Icons";
import Button from "../../../components/Button";
import { FieldError, Sheet, SheetActions } from "../../Dinheiro/shared";
import { date } from "../Integracoes";
import "./Importacao.css";

type Profile = components["schemas"]["ProfileOut"];

const IN_USE = "Este perfil foi usado por uma prévia aberta ou por uma importação. Para apagar, descarte a prévia ou desfaça a importação em Mês › Importação. Renomear continua possível.";

function RenameSheet({ profile, onClose, onSaved }: { profile: Profile; onClose: () => void; onSaved: (text: string) => void }) {
  const [name, setName] = useState(profile.name);
  const [problem, setProblem] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent, close: () => void) {
    event.preventDefault();
    if (busy) return;
    if (!name.trim()) { setProblem("Dê um nome ao perfil."); document.getElementById("profile-name")?.focus(); return; }
    setProblem(""); setBusy(true); setError("");
    try {
      await patchJson(`/api/imports/profiles/${profile.id}`, { expected_revision: profile.revision, name: name.trim() });
      onSaved("Perfil renomeado."); close();
    } catch (failure) { setError(failure instanceof ApiError ? failure.message : "Não foi possível renomear o perfil. Tente de novo."); }
    finally { setBusy(false); }
  }
  return <Sheet title={`Renomear “${profile.name}”`} onClose={onClose} busy={busy}>
    {(close) => <form onSubmit={(event) => void submit(event, close)} noValidate aria-busy={busy}>
      <div className="field"><label className="field__label" htmlFor="profile-name">Nome do perfil</label>
        <input id="profile-name" className="field__control" maxLength={120} autoComplete="off" value={name} onChange={(event) => setName(event.target.value)}
          aria-invalid={Boolean(problem) || undefined} aria-describedby={problem ? "profile-name-error" : undefined} />
        <FieldError id="profile-name-error" message={problem} /></div>
      {error && <p className="notice notice--attention" role="alert"><Icon name="i-atencao" />{error}</p>}
      <SheetActions close={close} busy={busy}><Button type="submit" variant="primary" aria-disabled={busy || undefined}>{busy ? "Salvando…" : "Salvar nome"}</Button></SheetActions>
    </form>}
  </Sheet>;
}

function DeleteSheet({ profile, onClose, onDone }: { profile: Profile; onClose: () => void; onDone: (text: string) => void }) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  async function remove(close: () => void) {
    if (busyRef.current) return;
    busyRef.current = true; setBusy(true); setError("");
    try {
      await del(`/api/imports/profiles/${profile.id}?expected_revision=${profile.revision}`);
      onDone("Perfil apagado."); close();
    } catch (failure) {
      setError(failure instanceof ApiError && failure.code === "perfil_em_uso" ? IN_USE
        : failure instanceof ApiError ? failure.message : "Não foi possível apagar o perfil. Tente de novo.");
    } finally { busyRef.current = false; setBusy(false); }
  }
  return <Sheet title={`Apagar “${profile.name}”?`} onClose={onClose} busy={busy}>
    {(close) => <div className="sheet__body">
      <p>A próxima planilha com estas colunas vai pedir o mapeamento de novo. Os lançamentos já importados continuam.</p>
      {error && <p className="notice notice--attention" role="alert"><Icon name="i-atencao" />{error}</p>}
      <div className="sheet__actions">
        <Button variant="danger" aria-disabled={busy || undefined} onClick={() => void remove(close)}>{busy ? "Apagando…" : "Apagar perfil"}</Button>
        <Button variant="ghost" aria-disabled={busy || undefined} onClick={() => { if (!busyRef.current) close(); }}>Manter perfil</Button>
      </div>
    </div>}
  </Sheet>;
}

export default function Importacao() {
  const client = useQueryClient();
  const profiles = useQuery({ queryKey: ["imports", "profiles"], queryFn: () => request<Profile[]>("/api/imports/profiles"), retry: false });
  const [renaming, setRenaming] = useState<Profile | null>(null);
  const [deleting, setDeleting] = useState<Profile | null>(null);
  const [status, setStatus] = useState("");
  const done = (text: string) => { setStatus(text); void client.invalidateQueries({ queryKey: ["imports", "profiles"] }); };
  const items = [...(profiles.data ?? [])].sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
  return <section id="importacao" className="ajustes__section" aria-labelledby="import-profiles-title">
    <h2 id="import-profiles-title">Importação de planilhas</h2>
    <p>Cada perfil diz como ler as colunas de um CSV ou XLSX do banco. Ele nasce quando você mapeia uma planilha em Mês › Importação e reconhece as próximas com as mesmas colunas.</p>
    {profiles.isPending && <p role="status">Carregando os perfis…</p>}
    {profiles.isError && <p className="notice notice--attention" role="alert"><Icon name="i-atencao" />{profiles.data ? "Os perfis podem estar desatualizados." : "Não foi possível carregar os perfis."} <Button variant="ghost" onClick={() => void profiles.refetch()}>Tentar de novo</Button></p>}
    {profiles.data && !items.length && <p className="money-note">Nenhum perfil salvo ainda.</p>}
    {items.length > 0 && <ul className="ajustes__profiles">{items.map((item) => <li key={item.id}>
      <div className="ajustes__profile-text">
        <span className="ajustes__profile-name">{item.name}</span>
        <span className="muted">{[item.origin === "ia" ? "Sugerido pela IA" : "Mapeado à mão", item.last_used_at ? `usado em ${date(item.last_used_at)}` : "ainda não usado"].join(" · ")}</span>
      </div>
      <div className="ajustes__profile-actions">
        <Button aria-label={`Renomear ${item.name}`} onClick={() => { setStatus(""); setRenaming(item); }}>Renomear</Button>
        <Button variant="ghost" aria-label={`Apagar ${item.name}`} onClick={() => { setStatus(""); setDeleting(item); }}>Apagar</Button>
      </div>
    </li>)}</ul>}
    <p className="money-status" role="status">{status}</p>
    {renaming && <RenameSheet profile={renaming} onClose={() => setRenaming(null)} onSaved={done} />}
    {deleting && <DeleteSheet profile={deleting} onClose={() => setDeleting(null)} onDone={done} />}
  </section>;
}
