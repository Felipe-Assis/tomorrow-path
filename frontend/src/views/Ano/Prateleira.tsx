// Ano › Prateleira (draft ano-prateleira.html; V§6 6.4): o que aconteceu no ano, pelo nome. Livros e
// jogos chegam só como totais pelas salas; a estante por mês mostra o que o app tem com data
// (filmes e itens de lista, metas, última parcela, hábito em pausa). Decisão 47.
import ActionLink from "../../components/ActionLink";
import { ButtonLink } from "../../components/Button";
import Glyph from "../Hoje/Glyph";
import { roomCard } from "../Hoje/model";
import { formatMinutes } from "../Tempo/Tarefas/format";
import { Icon } from "./icons";
import { eventIcon } from "./Meses";
import { ddmm, monthName, roomSource, shelfCounts, shelfMonthLine, type YearEvent, type YearView } from "./model";

const KIND_TEXT: Record<YearEvent["kind"], string> = {
  item_lista: "item de lista", ultima_parcela: "última parcela", meta_concluida: "meta concluída", habito_pausado: "hábito em pausa",
};

function kindText(event: YearEvent): string {
  if (event.kind !== "item_lista") return KIND_TEXT[event.kind];
  return event.domain === "serie" ? "série vista" : event.domain === "curso" ? "curso feito" : "filme visto";
}

function whenText(event: YearEvent): string {
  if (event.kind === "item_lista") return `${event.domain === "curso" ? "concluído" : "visto"} em ${ddmm(event.on!)}${event.list_title ? `, da lista ${event.list_title}` : ""}`;
  if (event.kind === "ultima_parcela") return `${monthName(event.month)}${event.amount_cents != null ? `, R$ ${(event.amount_cents / 100).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}` : ""}`;
  if (event.kind === "meta_concluida") return `concluída em ${ddmm(event.on!)}`;
  return `desde ${ddmm(event.on!)}, o histórico fica guardado`;
}

export function Shelf({ view }: { view: YearView }) {
  return (
    <section className="ano-panel ano-shelf" aria-labelledby="ano-estante" data-enter="2">
      <h2 id="ano-estante" className="visually-hidden">A prateleira de {view.year}</h2>
      <ol className="ano-shelf__months">
        {view.months.map((month) => {
          const events = view.events.filter((event) => event.month === month.month);
          const future = month.state === "futuro";
          // Muitas compras quitadas no mesmo mês viram um ícone só, com a contagem.
          const settled = events.filter((event) => event.kind === "ultima_parcela").length;
          const shown = settled > 2 ? events.filter((event) => event.kind !== "ultima_parcela") : events;
          return (
            <li key={month.month} className={`ano-shelf__month${future ? " is-future" : ""}`}>
              <span className="ano-shelf__name">{monthName(month.month).slice(0, 3)}</span>
              <span className="ano-shelf__board" aria-hidden="true">
                {settled > 2 && <span className="ano-shelf__item ano-shelf__item--many"><Icon name="parcela" />{settled}</span>}
                {shown.map((event, index) => (
                  <span key={`${event.kind}-${event.title}-${index}`} className={`ano-shelf__item ano-shelf__item--${event.kind}`} title={event.title}><Icon name={eventIcon(event)} /></span>
                ))}
              </span>
              <span className="ano-shelf__count">{future ? "ainda não chegou" : shelfMonthLine(events)}</span>
            </li>
          );
        })}
      </ol>
      <ul className="ano-shelf__legend" aria-hidden="true">
        <li><Icon name="filme" />filme</li>
        <li><Icon name="serie" />série</li>
        <li><Icon name="curso" />curso</li>
        <li><Icon name="parcela" />compra quitada</li>
        <li><Icon name="bandeira" />meta concluída</li>
        <li><Icon name="pausa" />hábito pausado</li>
      </ul>
      <p className="ano-muted">Livros e jogos aparecem na contagem do ano, porque as salas ainda não mandam a data de cada um.</p>
    </section>
  );
}

export function ShelfStep({ view }: { view: YearView }) {
  const parts = view.rooms.flatMap((summary) => {
    const card = roomCard(summary.room, summary);
    return card.title && card.value ? [`${card.title} em ${card.value}`] : [];
  });
  return (
    <section className="next-step" aria-labelledby="ano-proximo" data-enter="3">
      <div className="next-step__body">
        <h2 className="next-step__title" id="ano-proximo">{parts.length ? `${parts.join(" e ")}.` : "Nenhum livro ou jogo em andamento nas salas."}</h2>
        <p className="next-step__meta">O que terminar entra na contagem do ano, pelas salas.</p>
        {/* Os números de uma sala fechada são da última consulta (04 §3.6): título em negrito e o texto da sala. */}
        {view.rooms.filter((summary) => roomSource(view, summary.room)).map((summary) => (
          <p key={summary.room} className="ano-room-note">
            <span className="status-pill status-pill--neutral">
              <Glyph name={summary.state === "closed" ? "sala-fechada" : "atencao"} />{summary.title ?? "Dados antigos"}
            </span>
            {" "}{summary.message ?? `Os números são da ${summary.last_consultation}.`}
          </p>
        ))}
      </div>
      <div className="next-step__actions"><ButtonLink variant="primary" to="/salas">Ver as salas</ButtonLink></div>
    </section>
  );
}

export function ShelfCounts({ view }: { view: YearView }) {
  const counts = shelfCounts(view);
  const goals = view.events.filter((event) => event.kind === "meta_concluida");
  const parcels = view.events.filter((event) => event.kind === "ultima_parcela");
  const parcelNote = parcels.length > 3 ? "uma a uma em Tudo em lista" : parcels.map((event) => `${event.title}, em ${monthName(event.month)}`).join(", ");
  const none = <span className="ano-fact__none">sem dado</span>;
  const from = (room: "reading" | "gaming", note: string) => [note, roomSource(view, room)].filter(Boolean).join(" · ");
  const items = [
    { icon: "livro" as const, label: "Livros terminados", value: counts.books ?? none, note: counts.books === null ? "o Reading Room ainda não mandou o ano" : from("reading", counts.pages !== null ? `${counts.pages.toLocaleString("pt-BR")} páginas, estimadas` : "pelo Reading Room") },
    { icon: "jogo" as const, label: "Jogos zerados", value: counts.games ?? none, note: counts.games === null ? "o Gaming Room ainda não mandou o ano" : from("gaming", counts.playMinutes !== null ? `${formatMinutes(counts.playMinutes)} de jogo, pela sala` : "pelo Gaming Room") },
    { icon: "filme" as const, label: "Filmes vistos", value: counts.films, note: "pelas listas" },
    { icon: "bandeira" as const, label: "Metas concluídas", value: counts.goals, note: goals.map((event) => event.title).join(", ") || "nenhuma ainda" },
    { icon: "parcela" as const, label: "Parcelas encerradas", value: counts.installments, note: parcelNote || "nenhuma ainda" },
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
              {view.events.map((event, index) => (
                <tr key={`${event.kind}-${event.title}-${event.month}-${index}`}>
                  <td>{monthName(event.month).slice(0, 3)}</td><td>{kindText(event)}</td><th scope="row">{event.title}</th><td>{whenText(event)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : <><p className="support__line">Nada com data em {view.year} ainda.</p><ActionLink icon="i-metas" to="/metas">Ver as metas e listas</ActionLink></>}
    </details>
  );
}
