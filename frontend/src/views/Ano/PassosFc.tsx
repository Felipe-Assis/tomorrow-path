// Bloco do Ano de passos e frequência de repouso (X-3): um número por tipo, sem meta, cor nem alerta.
import { measuredDays } from "../Semana/model";
import type { BlockProps } from "./blocks";

type Data = { steps_avg: number | null; steps_days: number; resting_hr_avg: number | null; resting_hr_days: number };

export default function PassosFc({ block, year }: BlockProps) {
  const data = block.data as Data;
  return (
    <section className="ano-support__item" aria-labelledby="ano-passos-fc">
      <div className="ano-section-head">
        <h2 id="ano-passos-fc">Passos e frequência cardíaca de repouso</h2>
      </div>
      {data.steps_avg != null && <p className="support__line">Média de {data.steps_avg.toLocaleString("pt-BR")} passos por dia em {year}, {measuredDays(data.steps_days)}.</p>}
      {data.resting_hr_avg != null && <p className="support__line">Frequência cardíaca de repouso média de {data.resting_hr_avg} bpm em {year}, {measuredDays(data.resting_hr_days)}.</p>}
    </section>
  );
}
