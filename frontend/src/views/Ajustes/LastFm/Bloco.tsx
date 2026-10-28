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

export default function LastFmBlock({ block, year }: BlockProps) {
  const data = block.data as unknown as Data;
  return <section className="ano-lastfm" aria-labelledby="ano-lastfm-title">
    <h2 id="ano-lastfm-title">Música em {year}</h2>
    <p className="ano-lastfm__total"><span className="tabular-nums">{count.format(data.scrobbles)}</span> execuções no Last.fm</p>
    <div className="ano-lastfm__lists">
      <div>
        <h3>Artistas mais ouvidos</h3>
        <ol>{data.artists.map(item => <li key={item.name}>{item.name} <span className="muted tabular-nums">· {count.format(item.plays)}</span></li>)}</ol>
      </div>
      <div>
        <h3>Faixas mais ouvidas</h3>
        <ol>{data.tracks.map(item => <li key={`${item.artist}/${item.name}`}>{item.name}, de {item.artist} <span className="muted tabular-nums">· {count.format(item.plays)}</span></li>)}</ol>
      </div>
    </div>
    <p className="muted">{data.stale ? `Sem atualização desde ${date(data.fetched_at)}.` : `Atualizado em ${date(data.fetched_at)}.`}</p>
  </section>;
}
