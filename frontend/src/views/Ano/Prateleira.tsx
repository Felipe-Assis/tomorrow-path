// Ano › Prateleira (draft ano-prateleira.html; V§6 6.4): o que aconteceu no ano, pelo nome. Livros e
// jogos chegam só como totais pelas salas; a estante por mês mostra o que o app tem com data
// (filmes e itens de lista, metas, última parcela, hábito em pausa). Decisão 47.
import { Link } from "react-router-dom";
import { ButtonLink } from "../../components/Button";
import { roomCard } from "../Hoje/model";
import { formatMinutes } from "../Tempo/Tarefas/format";
import { Icon } from "./icons";
import { eventIcon } from "./Meses";
import { ddmm, monthName, plural, shelfCounts, type YearEvent, type YearView } from "./model";

const KIND_TEXT: Record<YearEvent["kind"], string> = {
  item_lista: "item de lista", ultima_parcela: "última parcela", meta_concluida: "meta concluída", habito_pausado: "hábito em pausa",
};

function kindText(event: YearEvent): string {
  if (event.kind !== "item_lista") return KIND_TEXT[event.kind];
  return event.domain === "filme" ? "filme visto" : event.domain === "serie" ? "série vista" : event.domain === "curso" ? "curso feito" : "item de lista";
}

function whenText(event: YearEvent): string {
  if (event.kind === "item_lista") return `${event.domain === "curso" ? "concluído" : "visto"} em ${ddmm(event.on!)}${event.list_title ? `, da lista ${event.list_title}` : ""}`;
  if (event.kind === "ultima_parcela") return `${monthName(event.month)}${event.amount_cents != null ? `, R$ ${(event.amount_cents / 100).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}` : ""}`;
  if (event.kind === "meta_concluida") return `concluída em ${ddmm(event.on!)}`;
  return `desde ${ddmm(event.on!)}, o histórico fica guardado`;
}

function monthLine(events: YearEvent[]): string {
  const films = events.filter((event) => event.kind === "item_lista").length;
  const others = events.length - films;
  const parts = [films ? plural(films, "item de lista", "itens de lista") : null, others ? plural(others, "acontecimento", "acontecimentos") : null];
  return parts.filter(Boolean).join(" · ") || "nada com data";
}

export function Shelf({ view }: { view: YearView }) {
  return (
    <section className="ano-panel ano-shelf" aria-labelledby="ano-estante">
      <h2 id="ano-estante" className="visually-hidden">A prateleira de {view.year}</h2>
      <ol className="ano-shelf__months">
        {view.months.map((month) => {
          const events = view.events.filter((event) => event.month === month.month);
          const future = month.state === "futuro";
          return (
            <li key={month.month} className={`ano-shelf__month${future ? " is-future" : ""}`}>
              <span className="ano-shelf__name">{monthName(month.month).slice(0, 3)}</span>
              <span className="ano-shelf__board" aria-hidden="true">
                {events.map((event) => (
                  <span key={`${event.kind}-${event.title}`} className={`ano-shelf__item ano-shelf__item--${event.kind}`} title={event.title}><Icon name={eventIcon(event)} /></span>
                ))}
              </span>
              <span className="ano-shelf__count">{future ? "ainda não chegou" : monthLine(events)}</span>
            </li>
          );
        })}
      </ol>
      <ul className="ano-shelf__legend" aria-hidden="true">
        <li><Icon name="filme" />filme ou item de lista</li>
        <li><Icon name="parcela" />última parcela</li>
        <li><Icon name="bandeira" />meta concluída</li>
        <li><Icon name="pausa" />hábito em pausa</li>
      </ul>
      <p className="ano-muted">Livros e jogos aparecem na contagem do ano: as salas ainda não mandam a data de cada um.</p>
    </section>
  );
}

export function ShelfStep({ view }: { view: YearView }) {
  const parts = view.rooms.flatMap((summary) => {
    const card = roomCard(summary.room, summary);
    return card.title && card.value ? [`${card.title} em ${card.value}`] : [];
  });
  return (
    <section className="next-step" aria-labelledby="ano-proximo">
      <div className="next-step__body">
        <h2 className="next-step__title" id="ano-proximo">{parts.length ? `${parts.join(" e ")}.` : "Nenhum livro ou jogo em andamento nas salas."}</h2>
        <p className="next-step__meta">O que terminar entra na contagem do ano, pelas salas.</p>
      </div>
      <div className="next-step__actions"><ButtonLink variant="primary" to="/salas">Ver as salas</ButtonLink></div>
    </section>
  );
}

export function ShelfCounts({ view }: { view: YearView }) {
  const counts = shelfCounts(view);
  const goals = view.events.filter((event) => event.kind === "meta_concluida");
  const parcels = view.events.filter((event) => event.kind === "ultima_parcela");
  const none = <span className="ano-fact__none">sem dado</span>;
  const items = [
    { icon: "livro" as const, label: "Livros terminados", value: counts.books ?? none, note: counts.books === null ? "o Reading Room ainda não mandou o ano" : counts.pages !== null ? `${counts.pages.toLocaleString("pt-BR")} páginas, estimadas` : "pelo Reading Room" },
    { icon: "jogo" as const, label: "Jogos zerados", value: counts.games ?? none, note: counts.games === null ? "o Gaming Room ainda não mandou o ano" : counts.playMinutes !== null ? `${formatMinutes(counts.playMinutes)} de jogo, pela sala` : "pelo Gaming Room" },
    { icon: "filme" as const, label: "Filmes vistos", value: counts.films, note: "pelas listas" },
    { icon: "bandeira" as const, label: "Metas concluídas", value: counts.goals, note: goals.map((event) => event.title).join(", ") || "nenhuma ainda" },
    { icon: "parcela" as const, label: "Parcelas encerradas", value: counts.installments, note: parcels.map((event) => `${event.title}, em ${monthName(event.month)}`).join(", ") || "nenhuma ainda" },
  ];
  return (
    <section className="ano-facts" aria-labelledby="ano-contagem">
      <div className="ano-section-head">
        <h2 id="ano-contagem">Contagem do ano</h2>
        <span className="ano-section-head__note">pelas salas, listas e metas</span>
      </div>
      <ul className="ano-facts__list">
        {items.map((item) => (
          <li key={item.label} className="ano-fact">
            <span className="ano-fact__label"><Icon name={item.icon} />{item.label}</span>
            <span className="ano-fact__value tabular-nums">{item.value}</span>
            <span className="ano-fact__note">{item.note}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function ShelfList({ view }: { view: YearView }) {
  return (
    <details className="table-view">
      <summary>Tudo em lista</summary>
      {view.events.length ? (
        <div className="table-scroll" tabIndex={0} role="region" aria-label="O que aconteceu, em tabela">
          <table>
            <caption>O que aconteceu em {view.year}</caption>
            <thead><tr><th scope="col">Mês</th><th scope="col">Tipo</th><th scope="col">O quê</th><th scope="col">Quando e de onde vem</th></tr></thead>
            <tbody>
              {view.events.map((event) => (
                <tr key={`${event.kind}-${event.title}-${event.month}`}>
                  <td>{monthName(event.month).slice(0, 3)}</td><td>{kindText(event)}</td><th scope="row">{event.title}</th><td>{whenText(event)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : <p className="support__line">Nada com data em {view.year} ainda. <Link className="support__more" to="/metas">Ver as metas e listas</Link></p>}
    </details>
  );
}
