// Bloco do Ano com o resumo do Last.fm (X-9): total de execuções e os mais ouvidos, em listas.
import { date } from "../Integracoes";
import type { BlockProps } from "../../Ano/blocks";
import "./LastFm.css";

type Data = {
  scrobbles: number;
  artists: { name: string; plays: number }[];
  tracks: { name: string; artist: string; plays: number }[];
  fetched_at: string;
  stale: boolean;
};

const count = new Intl.NumberFormat("pt-BR");
const plays = (n: number) => `${count.format(n)} ${n === 1 ? "execução" : "execuções"}`;

export default function LastFmBlock({ block, year }: BlockProps) {
  const data = block.data as unknown as Data;
  return <section className="ano-lastfm" aria-labelledby="ano-lastfm-title">
    <div className="ano-section-head">
      <h2 id="ano-lastfm-title">Música em {year}</h2>
      <span className="ano-section-head__note">{data.stale ? `Sem atualização desde ${date(data.fetched_at)}` : `Atualizado em ${date(data.fetched_at)}`}</span>
    </div>
    {data.scrobbles === 0 ? <p className="muted">Nenhuma música registrada no Last.fm em {year}.</p> : <>
      <p className="ano-lastfm__total tabular-nums">{plays(data.scrobbles)} no Last.fm</p>
      <div className="ano-lastfm__lists">
        <div>
          <h3>Artistas mais ouvidos</h3>
          <ol>{data.artists.map(item => <li key={item.name}>{item.name} <span className="muted tabular-nums">· {plays(item.plays)}</span></li>)}</ol>
        </div>
        <div>
          <h3>Faixas mais ouvidas</h3>
          <ol>{data.tracks.map(item => <li key={`${item.artist}/${item.name}`}>{item.name}, de {item.artist} <span className="muted tabular-nums">· {plays(item.plays)}</span></li>)}</ol>
        </div>
      </div>
    </>}
  </section>;
}
