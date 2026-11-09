import { useEffect, useRef, useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import Button from "../../components/Button";
import { ApiError, postFile, request } from "../../api/client";
import type { components } from "../../api/types";
import { pdfFailure } from "../Mes/Importacao/cardStatement";

type Destination = components["schemas"]["UploadDestination"];
type Batch = components["schemas"]["BatchPreview"];

const ACCEPT: Record<string, string> = { ofx: ".ofx", pdf: ".pdf", drivewealth: ".pdf", b3: ".xlsx", okx: ".csv" };

export default function Upload({ destinations, connected }: { destinations: Destination[]; connected: boolean }) {
  const [opened, setOpened] = useState(false);
  const [account, setAccount] = useState("");
  const [source, setSource] = useState("ofx");
  const [month, setMonth] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [batch, setBatch] = useState<number | null>(null);
  const [jobId, setJobId] = useState<number | null>(null);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const available = source === "pdf" ? destinations.filter(item => item.kind === "cartao" && item.currency === "BRL") : destinations;
  const destination = available.find(item => String(item.id) === account);
  const job = useQuery({ queryKey: ["mobile-preview-job", jobId], queryFn: () => request<components["schemas"]["JobOut"]>(`/api/jobs/${jobId}`),
    enabled: connected && jobId !== null, retry: false,
    refetchInterval: query => query.state.data && ["succeeded", "failed", "cancelled"].includes(query.state.data.status) ? false : 500 });
  const reading = jobId !== null && (!job.data || !["succeeded", "failed", "cancelled"].includes(job.data.status));
  const state = useQuery({ queryKey: ["mobile-preview", batch], queryFn: () => request<Batch>(`/api/imports/${batch}`), enabled: connected && batch !== null && !reading, retry: false });
  // Nenhum arquivo nem resposta de prévia entra na fila ou persiste entre visitas.
  useEffect(() => { if (!connected) { setAccount(""); setFile(null); setBatch(null); setJobId(null); setNotice(""); } }, [connected]);
  async function send(event: FormEvent) {
    event.preventDefault();
    if (!connected || !file || !destination || busy) return;
    if (source === "pdf" && !/\.pdf$/i.test(file.name)) { setNotice("Escolha a fatura Inter em PDF."); fileInput.current?.focus(); return; }
    setBusy(true); setNotice(""); setBatch(null); setJobId(null);
    try {
      const params = new URLSearchParams({ account_id: account, filename: file.name });
      const investment = ["drivewealth", "b3", "okx"].includes(source);
      if (source === "b3") params.set("month", month);
      if (!investment) params.set("format", source);
      const path = investment ? `/api/investments/imports/${source}/preview` : "/api/imports/preview";
      const response = await postFile<{ batch_id?: number; job_id?: number | null }>(`${path}?${params}`, file);
      if (response.batch_id) { setBatch(response.batch_id); setJobId(response.job_id ?? null); }
      else setNotice("Prévia pronta. Confira e confirme a importação no PC.");
      setFile(null);
      if (fileInput.current) fileInput.current.value = "";
    } catch (e) { setNotice(e instanceof ApiError ? e.code.startsWith("pdf_") || e.code === "total_divergente" ? pdfFailure(e.code) : e.message : "Não foi possível enviar o arquivo. Tente de novo."); }
    finally { setBusy(false); }
  }
  return <section className="support__block" aria-labelledby="mobile-upload">
    <h2 id="mobile-upload">Enviar para o PC</h2>
    <p>O arquivo vai para a prévia. Confira e confirme a importação no PC.</p>
    <Button onClick={() => setOpened(!opened)} aria-expanded={opened}>Enviar arquivo</Button>
    {opened && (!connected ? <p role="status">Sem conexão com o PC.</p> : !destinations.length ? <p>Crie uma conta no PC antes de enviar o arquivo.</p> : <form className="mobile__form" onSubmit={send}>
      <label className="quick-capture__field">Conta<select value={account} required disabled={busy} onChange={e => setAccount(e.target.value)}><option value="">Escolha a conta</option>{available.map(d => <option key={d.id} value={d.id}>{d.name} · {d.currency}</option>)}</select></label>
      <label className="quick-capture__field">Formato<select value={source} disabled={busy} onChange={e => {
        const next = e.target.value;
        setSource(next);
        if (next === "pdf" && !destinations.some(item => String(item.id) === account && item.kind === "cartao" && item.currency === "BRL")) setAccount("");
        setFile(null); setBatch(null); setJobId(null); setNotice("");
        if (fileInput.current) fileInput.current.value = "";
      }}>
        <option value="ofx">Extrato OFX</option><option value="pdf">Fatura Inter em PDF</option><option value="drivewealth">PDF DriveWealth</option><option value="b3">Planilha B3</option><option value="okx">CSV OKX</option>
      </select></label>
      {source === "pdf" && <p>{available.length ? "Escolha o cartão em reais. As datas e os lançamentos serão conferidos no PC." : "Cadastre uma conta de cartão em reais no PC para enviar a fatura Inter."}</p>}
      {source === "ofx" && <p>Planilhas e CSV: mapeie no PC, em Mês › Importação.</p>}
      {source === "b3" && <p>Relatório da B3 em Excel (.xlsx). A prévia abre direto.</p>}
      {source === "okx" && <p>CSV de Funding ou de Trading da OKX. A prévia abre direto.</p>}
      {source === "b3" && <label className="quick-capture__field">Mês<input type="month" value={month} required onChange={e => setMonth(e.target.value)} /></label>}
      <label className="quick-capture__field">Arquivo<input ref={fileInput} type="file" disabled={busy} accept={ACCEPT[source]} onChange={e => setFile(e.target.files?.[0] ?? null)} /></label>
      <Button type="submit" disabled={busy || !file || !destination}>{busy ? "Enviando arquivo…" : "Ver a prévia"}</Button>
      {notice && <p role="status">{notice}</p>}
      {batch && <div role="status">
        <p>{job.isError || state.isError ? "Não foi possível ler a prévia. Atualize para tentar de novo." : reading || state.isFetching ? "Lendo o estado da prévia…" : state.data?.batch.state === "failed"
          ? source === "pdf" ? pdfFailure(state.data.batch.error_code ?? "failed") : "Não foi possível ler o arquivo. Confira o formato no PC."
          : job.data?.status === "cancelled" ? "Leitura cancelada. Envie o arquivo de novo."
          : "Arquivo recebido. Confira a prévia e confirme no PC."}</p>
        <Button onClick={() => { if (reading) void job.refetch(); else void state.refetch(); }}>Atualizar prévia</Button>
      </div>}
    </form>)}
  </section>;
}
