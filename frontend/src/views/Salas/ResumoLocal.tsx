import { useRef, useState, type FormEvent } from "react";
import { ApiError, postJson } from "../../api/client";
import Button from "../../components/Button";
import type { components } from "../../api/types";

type Result = components["schemas"]["LocalSummaryResult"];
type Summary = NonNullable<Result["summary"]>;

const names = { watch: "Watch Room", social: "Social Room", content: "Content Room" };
const measures: Record<string, string> = {
  films: "Filmes distintos", episodes: "Episódios distintos", measured_minutes: "Tempo medido",
  estimated_minutes: "Tempo estimado", open_returns: "Abertos com prazo no ano",
  completed_returns: "Concluídos no ano", published_pieces: "Peças publicadas",
};
const failures = {
  closed: "A sala está indisponível no PC.",
  incompatible: "A sala enviou um resumo incompatível.",
  revoked: "A sala não autorizou esta leitura. O resumo anterior foi apagado.",
  mismatch: "A sala respondeu para outra origem. O resumo anterior foi apagado.",
  outdated: "A sala respondeu com um resumo mais antigo.",
};

function sortableInstant(value: string) {
  const [utc, fraction = ""] = value.slice(0, -1).split(".");
  return utc + "." + fraction.padEnd(6, "0");
}

export default function ResumoLocal() {
  const [code, setCode] = useState("");
  const [summary, setSummary] = useState<Summary>();
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const generation = useRef(0);

  function clear(value: string) {
    generation.current++;
    setCode(value);
    setSummary(undefined);
    setNotice("");
    setBusy(false);
  }

  async function read(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const selected = code.trim();
    if (!/^(watch|social|content):(20[0-9]{2}|2100):[a-zA-Z0-9_-]{1,64}$/.test(selected)) {
      setNotice("Confira o código no painel Conectar salas.");
      return;
    }
    const attempt = ++generation.current;
    setBusy(true);
    setNotice("");
    try {
      const result = await postJson<Result>("/api/rooms/local/read", { code: selected });
      if (attempt !== generation.current) return;
      if (result.status === "ok" && result.summary) {
        if (summary && sortableInstant(summary.generated_at) > sortableInstant(result.summary.generated_at)) {
          setNotice(failures.outdated);
        } else {
          setSummary(result.summary);
          setNotice("Resumo atualizado.");
        }
      } else if (result.status !== "ok") {
        if (result.status === "revoked" || result.status === "mismatch") {
          setSummary(undefined);
          setCode("");
        }
        setNotice(failures[result.status]);
      }
    } catch (error) {
      if (attempt === generation.current) {
        if (error instanceof ApiError && (error.status === 401 || error.status === 403)) {
          setSummary(undefined);
          setCode("");
          setNotice(failures.revoked);
        } else setNotice("Não foi possível consultar o resumo.");
      }
    } finally {
      if (attempt === generation.current) setBusy(false);
    }
  }

  return <details>
    <summary>Conectar resumo de outra sala</summary>
    <p>Na sala, abra Conectar salas e copie o código do resumo autorizado. A leitura fica nesta aba.</p>
    <form onSubmit={event => void read(event)}>
      <label>Código do resumo<input type="text" value={code} maxLength={84}
        autoComplete="off" onChange={event => clear(event.target.value)} /></label>
      <Button variant="ghost" type="submit" disabled={!code.trim() || busy}>Consultar resumo</Button>
      <Button variant="ghost" type="button" disabled={!code} onClick={() => clear("")}>Esquecer resumo</Button>
    </form>
    <p role="status">{busy ? "Consultando…" : notice}</p>
    {summary && <div>
      <h3>{names[summary.room]} · {summary.year.year}</h3>
      <p>Última leitura disponível · {new Date(summary.generated_at).toLocaleString("pt-BR", { timeZone: summary.timezone })} · {summary.timezone}</p>
      <dl className="door__year">
        {summary.year.measures.map(metric => <div key={metric.key}>
          <dt>{measures[metric.key]}</dt>
          <dd>{metric.value === null ? "Sem informação" : metric.value.toLocaleString("pt-BR") + (metric.unit === "minutes" ? " min" : "")}</dd>
        </div>)}
        {summary.room === "watch" && <div><dt>Em andamento</dt><dd>{summary.now_total}</dd></div>}
      </dl>
    </div>}
  </details>;
}
