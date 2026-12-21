// Salas no Hoje (WP 3.6, F-35; draft hoje.html): o que está lendo e jogando, com um número por sala, e
// a meta que conta pela sala em uma linha. O resumo vem do cache da 3.5 pelo mesmo refresh não forçado
// da tela Salas (mesma chave; a API respeita 5 min e 60 s por sala, 04 §3.5). Sala indisponível só
// muda este bloco (03 §9).
import { useQueries } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import ActionLink from "../../components/ActionLink";
import { useGoals, usePaces } from "../Metas/api";
import { GoalIcon } from "../Metas/icons";
import { amountText, status } from "../Metas/model";
import { catalog, getPreferences, installedRooms, isOnPc, roomOpeningUrl, roomWindowTarget, summaryShortcut, useRoomDoors } from "../Salas/atalhos";
import { roomSummaryQuery, useConfirmedReader } from "../Salas/summaryQuery";
import Glyph from "./Glyph";
import { goalMarks, roomCard } from "./model";

const ROOMS = [
  { room: "reading", name: "Reading Room", data: "reading-room" },
  { room: "gaming", name: "Gaming Room", data: "gaming-room" },
] as const;

export function PinnedRooms() {
  const { order, hidden, pinned } = getPreferences();
  const chosen = order.filter(id => pinned.includes(id) && !hidden.includes(id));
  const onPc = isOnPc();
  const doors = useRoomDoors(onPc && chosen.length > 0);
  if (!chosen.length || !onPc) return null;
  const installed = installedRooms();
  const shortcuts = chosen.map(id => {
    const door = doors.isError ? undefined : doors.data?.find(entry => entry.room === id);
    return { id, door, openingUrl: roomOpeningUrl(id, onPc, installed, door?.state) };
  });
  if (installed) {
    shortcuts.sort((a, b) => Number(!!b.openingUrl) - Number(!!a.openingUrl));
  }
  return (
    <section className="support__block" aria-labelledby="h-salas-fixadas">
      <h2 id="h-salas-fixadas">Salas fixadas</h2>
      <ul className="hoje-rooms hoje-rooms--pinned">
        {shortcuts.map(({ id, door, openingUrl }) => {
          const [name] = catalog[id];
          const summaryLink = summaryShortcut(id);
          const meta = doors.isError ? "Ver em Salas" : installed ? "Ver como incluir"
            : doors.isPending ? "Verificando…" : door?.state === "closed" ? "Fechada · ver como abrir" : "Ver em Salas";
          return (
            <li key={id}>
              <Link className="hoje-media" to={openingUrl ?? `/salas#sala-${id}`} reloadDocument={!!openingUrl}
                {...(openingUrl ? roomWindowTarget : undefined)}>
                <img src={`/rooms/${id}.svg`} width="22" height="22" alt="" />
                <span className="hoje-media__body">
                  <span className="hoje-media__title">{name}</span>
                  <span className="hoje-media__meta">{openingUrl ? <>Abrir <GoalIcon name="externo" /></> : meta}</span>
                </span>
                {openingUrl && <span className="visually-hidden"> (abre em outra janela)</span>}
              </Link>
              {summaryLink && <Link className="hoje-media__summary" to={summaryLink}>
                Consultar resumo com código<span className="visually-hidden"> do {name}</span>
              </Link>}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function Rooms() {
  const readerId = useConfirmedReader();
  const year = Number(new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric" }).format(new Date()));
  const summaries = useQueries({
    queries: ROOMS.map(({ room }) => roomSummaryQuery(room, year, readerId)),
  });
  const failed = summaries.every((summary) => summary.isError);
  // Sem livro nem jogo em andamento, a sala não tem o que dizer no Hoje: o estado dela fica em Salas.
  const shown = ROOMS.map((item, index) => ({ ...item, query: summaries[index] }))
    .filter(({ room, query }) => !query.isPending && (!query.data || roomCard(room, query.data).title));
  if (summaries.every((summary) => summary.isPending)) return null;
  const none = !failed && !shown.length;
  return (
    <section className="support__block" aria-labelledby="h-salas">
      <h2 id="h-salas" className={none ? "visually-hidden" : undefined}>Salas</h2>
      {failed && <p className="hoje-muted" role="status">Não foi possível conferir as salas agora.</p>}
      {none && <ActionLink icon="i-salas" to="/salas">Ver as salas</ActionLink>}
      {!failed && shown.length > 0 && (
        <ul className="hoje-rooms">
          {shown.map(({ room, name, data, query }) => {
            if (!query.data) {
              return <li key={room} className="hoje-media hoje-media--note"><span className="hoje-room-dot" data-room={data} aria-hidden="true" />{`Não foi possível conferir o ${name}.`}</li>;
            }
            const card = roomCard(room, query.data);
            return (
              <li key={room}>
                {/* O nome do link vem do conteúdo (WCAG 2.5.3): o número por extenso e as pausas ficam ocultos na tela. */}
                <Link className="hoje-media" to="/salas" data-room={data}>
                  <span className="hoje-cover" aria-hidden="true" />
                  <span className="hoje-media__body">
                    <span className="hoje-media__title">{card.title}</span>
                    <span className="hoje-media__meta">
                      {card.value && <span><span aria-hidden="true">{card.value}</span><span className="visually-hidden">{`, ${card.spoken}`}</span></span>}
                      <span><i className="hoje-room-dot" aria-hidden="true" /><span className="visually-hidden">, </span>{name}</span>
                      {card.pill && (
                        <span className="status-pill status-pill--neutral">
                          <Glyph name={query.data.state === "closed" ? "sala-fechada" : "atencao"} /><span className="visually-hidden">, </span>{card.pill}
                        </span>
                      )}
                    </span>
                  </span>
                  <span className="visually-hidden">. Abrir Salas</span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

/** "Ler 24 livros · 19 de 24 · No ritmo" (draft hoje.html), só para metas que contam pela sala. */
export function RoomGoals({ today }: { today: string }) {
  const goals = useGoals();
  const linked = (goals.data ?? []).filter((goal) => goal.progress_source === "sala" && goal.state === "ativa");
  const paces = usePaces(linked, today);
  if (!linked.length) return null;
  return (
    <ul className="hoje-goals" aria-label="Metas das salas">
      {linked.map((goal, index) => {
        const pace = paces[index].data?.pace;
        const current = pace?.current ?? null;
        const marks = goalMarks(goal.target, current);
        const pill = status(pace ?? { status: "dados_insuficientes" }, goal.unit);
        const number = current === null ? "sem contagem ainda" : `${amountText(current, goal.unit)} de ${amountText(goal.target, goal.unit)}`;
        return (
          <li key={goal.id}>
            <Link className="hoje-goal" to={`/metas/${goal.id}`}>
              <span className="hoje-goal__name">{goal.title}</span>
              {marks && (
                <span className="hoje-goal__marks" aria-hidden="true">
                  {Array.from({ length: marks.total }, (_, mark) => <i key={mark} className={mark < marks.done ? undefined : "hoje-goal__ahead"} />)}
                </span>
              )}
              <span className="hoje-goal__row">
                <span className="hoje-goal__num">{number}</span>
                {pace && <span className={`status-pill status-pill--${pill.tone}`}><Glyph name={pill.icon} />{pill.text}</span>}
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
