import { useState } from "react";
import Button from "../../../components/Button";
import { download } from "../../../api/client";

export default function Exportar() {
  const [format, setFormat] = useState("csv");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function exportData() {
    setBusy(true); setMessage("");
    try {
      const blob = await download(`/api/exports?format=${format}`);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a"); a.href = url; a.download = `tomorrowpath.${format === "csv" ? "zip" : "xlsx"}`;
      document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setMessage("Arquivo pronto para baixar.");
    } catch { setMessage("Não foi possível exportar. Tente de novo."); }
    finally { setBusy(false); }
  }
  return <section id="exportar" className="ajustes__section" aria-labelledby="export-title"><h2 id="export-title">Exportar</h2>
    <p className="muted">Baixe os dados em CSV ou Excel. Senhas e chaves não entram no arquivo.</p>
    <fieldset className="segmented"><legend className="visually-hidden">Formato da exportação</legend>{[["csv", "CSV"], ["xlsx", "Excel"]].map(([value, label]) => <button type="button" className="segmented__option" key={value} aria-disabled={busy} aria-pressed={format === value} onClick={() => { if (!busy) setFormat(value); }}>{label}</button>)}</fieldset>
    <Button disabled={busy} onClick={() => void exportData()}>{busy ? "Preparando arquivo…" : "Exportar dados"}</Button><p role="status">{message}</p>
  </section>;
}
