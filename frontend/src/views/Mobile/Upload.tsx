import { useEffect, useRef, useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import Button from "../../components/Button";
import { ApiError, postFile, request } from "../../api/client";
import type { components } from "../../api/types";

type Destination = components["schemas"]["UploadDestination"];
type Batch = components["schemas"]["BatchPreview"];

export default function Upload({ destinations, connected }: { destinations: Destination[]; connected: boolean }) {
  const [opened, setOpened] = useState(false);
  const [account, setAccount] = useState("");
  const [source, setSource] = useState("ofx");
  const [month, setMonth] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [batch, setBatch] = useState<number | null>(null);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const state = useQuery({ queryKey: ["mobile-preview", batch], queryFn: () => request<Batch>(`/api/imports/${batch}`), enabled: connected && batch !== null, retry: false });
  // Nenhum arquivo nem resposta de prévia entra na fila ou persiste entre visitas.
  useEffect(() => { if (!connected) { setAccount(""); setFile(null); setBatch(null); setNotice(""); } }, [connected]);
  async function send(event: FormEvent) {
    event.preventDefault();
    if (!connected || !file || !account || busy) return;
    setBusy(true); setNotice(""); setBatch(null);
    try {
      const params = new URLSearchParams({ account_id: account, filename: file.name });
      const investment = ["drivewealth", "b3", "okx"].includes(source);
      if (source === "b3") params.set("month", month);
      if (!investment) params.set("format", source);
      const path = investment ? `/api/investments/imports/${source}/preview` : "/api/imports/preview";
      const response = await postFile<{ batch_id?: number }>(`${path}?${params}`, file);
      if (response.batch_id) setBatch(response.batch_id);
      else setNotice("Prévia pronta. Confira e confirme a importação no PC.");
      setFile(null);
      if (fileInput.current) fileInput.current.value = "";
    } catch (e) { setNotice(e instanceof ApiError ? e.message : "Não foi possível enviar o arquivo. Tente de novo."); }
    finally { setBusy(false); }
  }
  return <section className="support__block" aria-labelledby="mobile-upload">
    <h2 id="mobile-upload">Enviar para o PC</h2>
    <p>O arquivo vai para a prévia. Confira e confirme a importação no PC.</p>
    <Button onClick={() => setOpened(!opened)} aria-expanded={opened}>Enviar arquivo</Button>
    {opened && (!connected ? <p role="status">Sem conexão com o PC.</p> : !destinations.length ? <p>Crie uma conta no PC antes de enviar o arquivo.</p> : <form className="mobile__form" onSubmit={send}>
      <label className="quick-capture__field">Conta<select value={account} required onChange={e => setAccount(e.target.value)}><option value="">Escolha a conta</option>{destinations.map(d => <option key={d.id} value={d.id}>{d.name} · {d.currency}</option>)}</select></label>
      <label className="quick-capture__field">Formato<select value={source} onChange={e => setSource(e.target.value)}>
        <option value="ofx">Extrato OFX</option><option value="drivewealth">PDF DriveWealth</option><option value="b3">Planilha B3</option><option value="okx">CSV OKX</option>
      </select></label>
      <p>Planilhas e CSV: mapeie no PC, em Mês › Importação.</p>
      {source === "b3" && <label className="quick-capture__field">Mês<input type="month" value={month} required onChange={e => setMonth(e.target.value)} /></label>}
      <label className="quick-capture__field">Arquivo<input ref={fileInput} type="file" accept=".ofx,.csv,.pdf,.xlsx" onChange={e => setFile(e.target.files?.[0] ?? null)} /></label>
      <Button type="submit" disabled={busy || !file || !account}>{busy ? "Enviando arquivo…" : "Ver a prévia"}</Button>
      {notice && <p role="status">{notice}</p>}
      {batch && <div role="status">
        <p>{state.isFetching ? "Lendo o estado da prévia…" : state.isError ? "Não foi possível ler a prévia. Tente de novo." : state.data?.batch.state === "failed" ? "Não foi possível ler o arquivo. Confira o formato no PC." : "Arquivo recebido. Confira a prévia e confirme no PC."}</p>
        <Button onClick={() => void state.refetch()}>Atualizar prévia</Button>
      </div>}
    </form>)}
  </section>;
}
