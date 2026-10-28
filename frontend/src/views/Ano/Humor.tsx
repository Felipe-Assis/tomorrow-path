// Humor do dia no Ano (X-10): quantos dias de cada um, em cor sempre com nome e contagem (GC §8).
// Sem quadrado por dia nem média: a nota do dia virava placar (02b, ideia 24).
import { MOODS, type Mood } from "../Hoje/model";
import type { BlockProps } from "./blocks";

type MoodData = Record<Mood | "sem_registro", number>;
interface MoodRow { key: Mood; text: string; share: number }

const days = (count: number) => `${count} ${count === 1 ? "dia" : "dias"}`;

export function moodRows(data: MoodData): MoodRow[] {
  const total = MOODS.reduce((sum, [key]) => sum + data[key], 0);
  return MOODS.filter(([key]) => data[key] > 0).map(([key, label]) => ({ key, text: `${label} ${days(data[key])}`, share: data[key] / total }));
}

export function moodMissing(data: MoodData): string | null {
  return data.sem_registro > 0 ? `Sem registro em ${days(data.sem_registro)}` : null;
}

export default function Humor({ block }: BlockProps) {
  const data = block.data as MoodData;
  const rows = moodRows(data);
  const missing = moodMissing(data);
  return (
    <section className="ano-mood" aria-labelledby="ano-humor">
      <div className="ano-section-head">
        <h2 id="ano-humor">Como foram os dias</h2>
      </div>
      <div className="ano-mood__bar" aria-hidden="true">
        {rows.map((row) => <span key={row.key} data-mood={row.key} style={{ flexGrow: row.share }} />)}
      </div>
      <ul className="ano-mood__legend">
        {rows.map((row) => <li key={row.key}><i data-mood={row.key} aria-hidden="true" />{row.text}</li>)}
      </ul>
      {missing && <p className="ano-mood__missing">{missing}</p>}
    </section>
  );
}
