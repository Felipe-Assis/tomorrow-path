// Salas (WP 3.7; draft salas.html; N1 §3.10; V§6 6.4). Pergunta: o que estou lendo e jogando? As duas
// portas são o próximo passo e não há botão primário (06 decisão 19). O resumo vem do cache da 3.5:
// abrir a tela pede uma consulta com os intervalos de 04 §3.5, e "Tentar de novo" força a consulta.
import { Fragment, useEffect, useState } from "react";
import { flushSync } from "react-dom";
import { matchPath, useBlocker } from "react-router-dom";
import { useMutation, useQueries, useQueryClient } from "@tanstack/react-query";
import { putJson } from "../../api/client";
import Button from "../../components/Button";
import PageHeader from "../../components/PageHeader";
import DocTitle from "../Metas/DocTitle";
import { GoalIcon } from "../Metas/icons";
import AbrirSala from "./AbrirSala";
import CapturaCelular from "./CapturaCelular";
import Lists from "./Lists";
import PortasLocais from "./PortasLocais";
import PrepararLista from "./PrepararLista";
import { catalog, installedRooms, isOnPc, keys, roomOpeningUrl, useRoomDoors } from "./atalhos";
import { nowLine, roomsHeadline, yearNumbers, type RoomView } from "./model";
import { readingReaderKey, readingSummaryKey, roomSummaryQuery, useConfirmedReader, type ReaderSelection } from "./summaryQuery";
import "../Metas/Kit.css";
import "./Salas.css";

const ROOMS = [
  { room: "reading", name: "Reading Room", kind: "Livros", icon: "reading-room", mark: "rr-simbolo", doing: "Lendo agora" },
  { room: "gaming", name: "Gaming Room", kind: "Jogos", icon: "gaming-room", mark: "gr-simbolo", doing: "Jogando" },
] as const;

const longDate = new Intl.DateTimeFormat("pt-BR", { weekday: "long", day: "numeric", month: "long", timeZone: "America/Sao_Paulo" });
const shortDate = new Intl.DateTimeFormat("pt-BR", { weekday: "short", day: "2-digit", month: "2-digit", timeZone: "America/Sao_Paulo" });

export default function Salas() {
  const client = useQueryClient();
  const year = Number(new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric" }).format(new Date()));
  const doors = useRoomDoors();
  const readerId = useConfirmedReader();
  const [visit, setVisit] = useState({ active: true, id: 0 });
  // A próxima tela pode suspender e o Voltar pode cancelar a troca sem desmontar Salas.
  // A chave descarta a leitura mesmo se saída e volta ocorrerem no mesmo render.
  useBlocker(({ nextLocation }) => {
    const active = !!matchPath("/salas", nextLocation.pathname);
    setVisit(prev => prev.active === active ? prev : { active, id: prev.id + 1 });
    return false;
  });
  useEffect(() => {
    // Só pagehide confirma a saída do documento. Limpe antes de o navegador congelar a tela.
    function leave() {
      flushSync(() => setVisit(prev => ({ ...prev, id: prev.id + 1 })));
    }
    window.addEventListener("pagehide", leave);
    return () => window.removeEventListener("pagehide", leave);
  }, []);
  // Abrir a tela pede o resumo; a API respeita 5 min de validade e 60 s por sala (04 §3.5).
  const summaries = useQueries({
    queries: ROOMS.map(({ room }) => roomSummaryQuery(room, year, readerId)),
  });
  const retrying = doors.isFetching || summaries.some((summary) => summary.isFetching);

  async function retry(room?: string) {
    if (retrying) return;
    const targets = ROOMS.filter((item) => !room || item.room === room);
    await Promise.allSettled([
      doors.refetch(),
      ...targets.map(({ room: name }) => client.fetchQuery(roomSummaryQuery(name, year, readerId, true))),
    ]);
  }

  const selectMainReader = useMutation({
    mutationFn: () => putJson<ReaderSelection>("/api/rooms/reading/reader", { reader_id: 1 }),
    onSuccess: (selection) => {
      client.setQueryData(readingReaderKey, selection);
      client.removeQueries({ queryKey: readingSummaryKey, predicate: (query) => query.queryKey.at(-1) !== selection.reader_id });
      return Promise.allSettled([
        doors.refetch(),
        client.fetchQuery(roomSummaryQuery("reading", year, selection.reader_id, true)),
      ]);
    },
  });

  const onPc = isOnPc();
  const installed = onPc ? installedRooms() : undefined;
  const doorStates = ROOMS.map(({ room }) =>
    installed && doors.isError ? undefined : doors.data?.find((entry) => entry.room === room)?.state,
  );
  const views: RoomView[] = ROOMS.map((item, index) => {
    const state = doorStates[index];
    const summary = summaries[index].data;
    return {
      room: item.room, name: item.name,
      open: state ? state === "open" : !installed && summary && summary.state !== "unknown" ? summary.state === "open" : null,
      current: (installed ? state === "open" : state !== "closed") && summary?.state === "open" && !summary.stale && !summaries[index].isError,
      now: summary?.payload?.now[0]?.title ??
        (summary?.state === "open" && summary.payload?.now_total === 0 && !summaries[index].isError ? null : undefined),
    };
  });
  const today = new Date();
  const title = installed ? "Suas salas" : summaries.some((summary) => summary.isPending) ? "Salas" : roomsHeadline(views);

  const legacyCards = ROOMS.map((item, index) => {
    const view = views[index];
    const summary = summaries[index].data;
    const payload = summary?.payload ?? null;
    const now = payload?.now[0];
    const partial = payload && !now && payload.now_total > 0;
    const line = now ? nowLine(item.room, now.measures) : null;
    const numbers = payload ? yearNumbers(item.room, payload.year.year, payload.year.measures) : [];
    const closed = view.open === false;
    const openingUrl = roomOpeningUrl(item.room, onPc, installed, doorStates[index]);
    const unavailable = !!installed && !openingUrl;
    // Fechada, a pílula, a hora da última consulta e o botão já dizem tudo; o texto da API só repetiria.
    const notice = summary && summary.state !== "open" && summary.state !== "unknown" && summary.state !== "closed" && summary.message;
    const card = (
      <article key={item.room} className={`room-door door${unavailable ? " door--unavailable" : closed ? " door--closed" : ""}`} data-room={`${item.room}-room`} aria-labelledby={`${item.room}-nome`}>
        <div className="door__head">
          {/* O ícone da sala (o mesmo do atalho e da sala avulsa) fica mesmo com a porta vazia ou fechada. */}
          <svg className="room-door__mark" viewBox="0 0 128 128" aria-hidden="true" focusable="false"><use href={`#${item.mark}`} /></svg>
          <h3 className="room-door__name" id={`${item.room}-nome`}>{item.name}</h3>
          {!unavailable && <span className="room-door__kind">{item.kind}</span>}
          <p className="door__state">
            {unavailable
              ? <span className="status-pill status-pill--neutral">{doors.isError ? "Não verificada" : "Fora desta instalação"}</span>
              : view.open === null
              ? <span className="status-pill status-pill--neutral"><GoalIcon name="circulo" />Sem consulta</span>
              : <span className={`status-pill status-pill--${view.open ? "progress" : "neutral"}`}>
                <GoalIcon name={view.open ? "sala-aberta" : "sala-fechada"} />{view.open ? "Sala aberta" : "Sala fechada"}
              </span>}
            {summary?.last_consultation && summary.fetched_at && (
              <time className="door__checked" dateTime={summary.fetched_at}>{summary.last_consultation}</time>
            )}
          </p>
        </div>
        {now ? (
          <div className="door__now">
            <span className="room-cover room-cover--plate door__cover" aria-hidden="true" />
            <div className="door__now-text">
              <span className="door__now-label"><GoalIcon name={item.icon} />{view.current ? item.doing : "Na última consulta"}</span>
              <p className="door__title">{now.title}</p>
              {line?.fraction != null && <span className="door__bar" aria-hidden="true"><i style={{ width: `${Math.round(line.fraction * 100)}%` }} /></span>}
              {line && <p className="door__measure tabular-nums">{line.text}</p>}
            </div>
          </div>
        ) : view.now === null && views.some((other) => other.now) ? (
          <p className="door__empty">{item.room === "reading" ? "Nenhum livro em andamento." : "Nenhum jogo em andamento."}</p>
        ) : null}
        {!unavailable && notice && (
          <p className="door__notice" role="status">
            {summary?.title && <><b>{summary.title}</b> · </>}{notice}
          </p>
        )}
        {(!unavailable || payload) && summaries[index].isError && (
          <p className="door__notice" role="status">
            {payload ? "Não foi possível atualizar o resumo. Mostrando a última consulta." : "Não foi possível consultar o resumo agora."}
          </p>
        )}
        {numbers.length > 0 && (
          <dl className="door__year">
            {numbers.map((number) => (
              <div key={number.label}>
                <dt>{number.label}</dt>
                <dd><span className="door__num tabular-nums">{number.value}</span>{number.note && <small>{number.note}</small>}</dd>
              </div>
            ))}
          </dl>
        )}
        {!unavailable && <div className="door__actions">
          {openingUrl && installed && <AbrirSala name={item.name} href={openingUrl} />}
          {view.open !== true || summaries[index].isError || (summary && summary.state !== "open") || partial
            ? <Button variant={installed && openingUrl ? "ghost" : "secondary"} className="door__go" aria-disabled={retrying} onClick={() => void retry(item.room)}><GoalIcon name="recarregar" />Tentar de novo</Button>
            : null}
          {summary?.state === "reader_not_found" && <Button variant="ghost" disabled={selectMainReader.isPending || retrying} onClick={() => selectMainReader.mutate()}>Usar o leitor principal</Button>}
          {openingUrl && !installed && <AbrirSala name={item.name} href={openingUrl} quiet={closed} />}
          {!onPc && <span className="door__pc"><GoalIcon name="salas" />A sala abre no PC.</span>}
          {onPc && !installed && closed && <p className="door__help">Inicie o {item.name} antes de abrir pelo navegador.</p>}
        </div>}
        {!unavailable && summary?.state === "reader_not_found" && selectMainReader.isError && <p className="door__notice" role="alert">Não foi possível trocar o leitor. Tente de novo.</p>}
      </article>
    );
    return { unavailable, card };
  });
  const availableLegacy = legacyCards.filter(({ unavailable }) => !unavailable).map(({ card }) => card);
  const unavailableLegacy = legacyCards.filter(({ unavailable }) => unavailable).map(({ card }) => card);
  const probeFailed = doors.isError && !doors.isFetching;

  return (
    <>
      <DocTitle text={title} />
      <PageHeader
        long
        kicker={<>
          <span className="salas__kicker"><GoalIcon name="salas" /><b>Salas</b>
            <span className="headline__long"> · {longDate.format(today)}</span>
            <span className="headline__short"> · {shortDate.format(today)}</span></span>
        </>}
        title={title}
      />
      {(availableLegacy.length > 0 || probeFailed) && <section className="stage salas" aria-labelledby="portas-t">
        <h2 className="visually-hidden" id="portas-t">{installed ? "Leitura e jogos" : "As duas portas"}</h2>
        {availableLegacy.length > 0 && <div className="doors">
          {availableLegacy}
        </div>}
        {probeFailed && (
          <p className="notice notice--attention salas__alert" role="alert">
            {!installed && doors.data ? "Estado desatualizado. Não foi possível atualizar, mostrando a última consulta." : "Não foi possível consultar as salas. Tente de novo em alguns segundos."}
          </p>
        )}
        <p className="salas__notice" role="status">{retrying ? "Consultando as salas…" : ""}</p>
      </section>}
      {visit.active && <section className="stage salas" aria-labelledby="outras-salas-t">
        {onPc ? <Fragment key={visit.id}>
            <PortasLocais doors={doors.data} installed={installed} unavailableLegacy={unavailableLegacy}
              loading={doors.isFetching} failed={doors.isError} refresh={() => void doors.refetch()} />
            <CapturaCelular />
            <PrepararLista />
          </Fragment>
          : <>
            <h2 id="outras-salas-t">Outras salas</h2>
            <p>Estas salas abrem só no PC em que estão instaladas. Neste aparelho, o TomorrowPath não abre as salas nem mostra o resumo delas.</p>
            <ul className="local-names">
              {keys.map((id) => <li key={id}><img src={`/rooms/${id}.svg`} width="28" height="28" alt="" />{catalog[id][0]}</li>)}
            </ul>
          </>}
      </section>}
      <Lists />
    </>
  );
}
