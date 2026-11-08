// Ajustes › Backup (B-1): copia do banco na pasta de dados, sem nuvem. A carga histórica de uma
// planilha também faz esta cópia sozinha, antes de gravar.
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiError, postJson, request } from "../../../api/client";
import type { components } from "../../../api/types";
import { Icon } from "../../../app/Icons";
import Button from "../../../components/Button";

type Latest = components["schemas"]["LatestBackupOut"];

const zone = "America/Sao_Paulo";
const format = (options: Intl.DateTimeFormatOptions, value: Date) => new Intl.DateTimeFormat("pt-BR", { timeZone: zone, ...options }).format(value);
// No ano atual, só dia e mês (voz, seção 4).
const when = (iso: string) => {
  const moment = new Date(iso);
  const sameYear = format({ year: "numeric" }, moment) === format({ year: "numeric" }, new Date());
  return `${format({ day: "2-digit", month: "2-digit", ...(sameYear ? {} : { year: "numeric" }) }, moment)} às ${format({ hour: "2-digit", minute: "2-digit" }, moment)}`;
};
const size = (bytes: number) => (bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1).replace(".", ",")} MB`);

export default function Backup() {
  const client = useQueryClient();
  const query = useQuery({ queryKey: ["backups", "latest"], queryFn: () => request<Latest>("/api/backups/latest"), retry: false });
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  async function run() {
    if (busy) return;
    setBusy(true); setMessage(""); setError("");
    try {
      await postJson("/api/backups");
      await client.invalidateQueries({ queryKey: ["backups", "latest"] });
      setMessage("Backup feito.");
    } catch (failure) {
      setError(`${failure instanceof ApiError ? failure.message : "Não foi possível fazer o backup."} Veja se há espaço livre no disco e tente de novo.`);
    } finally { setBusy(false); }
  }
  const latest = query.data?.latest;
  return <section id="backup" className="ajustes__section" aria-labelledby="backup-title"><h2 id="backup-title">Backup</h2>
    <p className="muted">Uma cópia dos seus dados, guardada só neste PC. Não vai para nenhuma nuvem: se o disco falhar, a cópia some junto.</p>
    {query.isPending && <p role="status">Procurando o último backup…</p>}
    {query.isError && <>
      <p className="notice notice--attention" role="alert"><Icon name="i-atencao" />Não foi possível ler os backups.</p>
      <div><Button variant="ghost" onClick={() => void query.refetch()}>Tentar de novo</Button></div>
    </>}
    {query.data && <>
      <p>{latest ? `Último backup: ${when(latest.created_at)} · ${size(latest.size_bytes)}.` : "Nenhum backup feito ainda."}</p>
      <p className="muted">Os arquivos ficam em: <code>{query.data.folder}</code></p>
    </>}
    <div><Button aria-disabled={busy || undefined} onClick={() => void run()}>{busy ? "Fazendo backup…" : "Fazer backup agora"}</Button></div>
    <p role="status">{message}</p>
    {error && <p className="notice notice--attention" role="alert"><Icon name="i-atencao" />{error}</p>}
  </section>;
}
