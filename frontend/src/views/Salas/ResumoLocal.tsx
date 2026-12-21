import { useEffect, useRef, type FormEvent } from "react";
import Button from "../../components/Button";
import { GoalIcon } from "../Metas/icons";
import { catalog, type SummaryRoom } from "./atalhos";
import { moment } from "./model";
import type { useResumoLocal } from "./resumo";

const measures: Record<string, string> = {
  films: "Filmes distintos", episodes: "Episódios distintos", measured_minutes: "Tempo medido",
  estimated_minutes: "Tempo estimado", open_returns: "Abertos com prazo no ano",
  completed_returns: "Concluídos no ano", published_pieces: "Peças publicadas",
};

export default function ResumoLocal({ reading, room, previous, open, onToggle }: {
  reading: ReturnType<typeof useResumoLocal>; room?: SummaryRoom; previous: boolean; open: boolean; onToggle: (open: boolean) => void;
}) {
  const { code, summary, notice, invalid, busy } = reading;
  const field = useRef<HTMLInputElement>(null);
  const name = room && catalog[room][0];

  useEffect(() => {
    if (!room) return;
    // O foco da troca de tela vai ao h1 antes de chegar ao formulário.
    const frame = requestAnimationFrame(() => field.current?.focus());
    return () => cancelAnimationFrame(frame);
  }, [room]);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void reading.read();
  }

  function forget() {
    reading.change("");
    // O botão some junto com o resumo: o foco volta ao campo (MASTER, invariante 17).
    field.current?.focus();
  }

  return <details className="local-fold" open={open} onToggle={event => onToggle(event.currentTarget.open)}>
    <summary>Conectar resumo {name ? `do ${name}` : "de outra sala"}</summary>
    <div className="local-fold__body">
      <p>No {name ?? "Watch, Social ou Content"}, abra Conectar salas, libere o resumo e copie o código. A autorização termina quando a sala fecha ou quando você interrompe o acesso.</p>
      <form className="local-reading__form" onSubmit={submit}>
        <div className="field">
          <label className="field__label" htmlFor="codigo-resumo">Código do resumo{name && <span className="visually-hidden"> do {name}</span>}</label>
          <input ref={field} id="codigo-resumo" className="field__control" type="text" value={code} maxLength={84}
            autoComplete="off" autoCapitalize="none" spellCheck={false} aria-invalid={invalid || undefined}
            aria-describedby={invalid ? "aviso-resumo validade-resumo" : "validade-resumo"}
            onChange={event => reading.change(event.target.value)} />
        </div>
        <Button type="submit" aria-disabled={busy}>Consultar resumo</Button>
        {code && <Button variant="ghost" onClick={forget}>Esquecer resumo</Button>}
      </form>
      <p className="field__hint" id="validade-resumo">O resumo fica só nesta tela. Ele some ao sair de Salas ou recarregar a página.</p>
      <p className="local-reading__status" id="aviso-resumo" role="status">{busy ? "Consultando…" : notice}</p>
      {summary && <section className="local-reading" aria-labelledby={`resumo-${summary.room}`}>
        <h3 id={`resumo-${summary.room}`} tabIndex={-1}>{catalog[summary.room][0]} · {summary.year.year}</h3>
        <p className="muted"><time dateTime={summary.generated_at}>Última consulta {moment(summary.generated_at)}</time> (horário de São Paulo).
          {summary.timezone !== "America/Sao_Paulo" && ` A sala conta o ano no fuso ${summary.timezone}.`}</p>
        {previous && <p className="notice notice--attention"><GoalIcon name="atencao" />
          <span><b>Resumo anterior.</b> A sala não confirmou estes números depois dessa consulta.</span></p>}
        <dl className="door__year">
          {summary.year.measures.map(metric => <div key={metric.key}>
            <dt>{measures[metric.key]}</dt>
            <dd>{metric.value === null ? "Sem informação" : metric.value.toLocaleString("pt-BR") + (metric.unit === "minutes" ? " min" : "")}</dd>
          </div>)}
          {summary.room === "watch" && <div><dt>Em andamento</dt><dd>{summary.now_total}</dd></div>}
        </dl>
      </section>}
    </div>
  </details>;
}
