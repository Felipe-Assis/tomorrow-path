// Salas (WP 3.7; draft salas.html; N1 §3.10; V§6 6.4). Pergunta: o que estou lendo e jogando? As duas
// portas são o próximo passo e não há botão primário (06 decisão 19). O resumo vem do cache da 3.5:
// abrir a tela pede uma consulta com os intervalos de 04 §3.5, e "Tentar de novo" força a consulta.
import { useMutation, useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import { postJson, putJson, request } from "../../api/client";
import type { components } from "../../api/types";
import Button from "../../components/Button";
import PageHeader from "../../components/PageHeader";
import DocTitle from "../Metas/DocTitle";
import { GoalIcon } from "../Metas/icons";
import Lists from "./Lists";
import PortasLocais from "./PortasLocais";
import { nowLine, roomsHeadline, yearNumbers, type RoomView } from "./model";
import "../Metas/Kit.css";
import "./Salas.css";

type RoomDoor = components["schemas"]["RoomDoorResponse"];
type Summary = components["schemas"]["CachedSummary"];

const ROOMS = [
  { room: "reading", name: "Reading Room", kind: "Livros", url: "http://127.0.0.1:8788/", icon: "reading-room", mark: "rr-simbolo", doing: "Lendo agora" },
  { room: "gaming", name: "Gaming Room", kind: "Jogos", url: "http://127.0.0.1:8790/", icon: "gaming-room", mark: "gr-simbolo", doing: "Jogando" },
] as const;

const longDate = new Intl.DateTimeFormat("pt-BR", { weekday: "long", day: "numeric", month: "long", timeZone: "America/Sao_Paulo" });
const shortDate = new Intl.DateTimeFormat("pt-BR", { weekday: "short", day: "2-digit", month: "2-digit", timeZone: "America/Sao_Paulo" });

export default function Salas() {
  const client = useQueryClient();
  const year = Number(new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric" }).format(new Date()));
  const doors = useQuery({
    queryKey: ["rooms", "doors"],
    queryFn: () => request<RoomDoor[]>("/api/rooms"),
    staleTime: 60_000,
    retry: false,
  });
  // Abrir a tela pede o resumo; a API respeita 5 min de validade e 60 s por sala (04 §3.5).
  const summaries = useQueries({
    queries: ROOMS.map(({ room }) => ({
      queryKey: ["rooms", "refresh", room, year],
      queryFn: () => postJson<Summary>(`/api/rooms/${room}/refresh?year=${year}`),
      staleTime: 60_000,
      retry: false,
    })),
  });
  const retrying = doors.isFetching || summaries.some((summary) => summary.isFetching);

  async function retry(room?: string) {
    if (retrying) return;
    const targets = ROOMS.filter((item) => !room || item.room === room);
    await Promise.allSettled([
      doors.refetch(),
      ...targets.map(async ({ room: name }) => {
        const fresh = await postJson<Summary>(`/api/rooms/${name}/refresh?year=${year}&force=true`).catch(() => null);
        if (fresh) client.setQueryData(["rooms", "refresh", name, year], fresh);
        else void client.invalidateQueries({ queryKey: ["rooms", "refresh", name, year] });
      }),
    ]);
  }

  const selectMainReader = useMutation({
    mutationFn: () => putJson("/api/rooms/reading/reader", { reader_id: 1 }),
    onSuccess: () => retry("reading"),
  });

  const views: RoomView[] = ROOMS.map((item, index) => {
    const door = doors.data?.find((entry) => entry.room === item.room);
    const summary = summaries[index].data;
    return {
      room: item.room, name: item.name,
      open: door ? door.state === "open" : summary && summary.state !== "unknown" ? summary.state === "open" : null,
      now: summary?.payload?.now[0]?.title ??
        (summary?.state === "open" && summary.payload?.now_total === 0 && !summaries[index].isError ? null : undefined),
    };
  });
  const today = new Date();
  // No celular (pela Tailscale) 127.0.0.1 é o próprio celular: o link para a sala só vale no PC.
  const onPc = typeof window === "undefined" || ["127.0.0.1", "localhost"].includes(window.location.hostname);
  const title = summaries.some((summary) => summary.isPending) ? "Salas" : roomsHeadline(views);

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
      <section className="stage salas" aria-labelledby="portas-t">
        <h2 className="visually-hidden" id="portas-t">As duas portas</h2>
        <div className="doors">
          {ROOMS.map((item, index) => {
            const view = views[index];
            const summary = summaries[index].data;
            const payload = summary?.payload ?? null;
            const now = payload?.now[0];
            const partial = payload && !now && payload.now_total > 0;
            const line = now ? nowLine(item.room, now.measures) : null;
            const numbers = payload ? yearNumbers(item.room, payload.year.year, payload.year.measures) : [];
            const closed = view.open === false;
            // Fechada, a pílula, a hora da última consulta e o botão já dizem tudo; o texto da API só repetiria.
            const notice = summary && summary.state !== "open" && summary.state !== "unknown" && summary.state !== "closed" && summary.message;
            return (
              <article key={item.room} className={`room-door door${closed ? " door--closed" : ""}`} data-room={`${item.room}-room`} aria-labelledby={`${item.room}-nome`}>
                <div className="door__head">
                  {/* O ícone da sala (o mesmo do atalho e da sala avulsa) fica mesmo com a porta vazia ou fechada. */}
                  <svg className="room-door__mark" viewBox="0 0 128 128" aria-hidden="true" focusable="false"><use href={`#${item.mark}`} /></svg>
                  <h3 className="room-door__name" id={`${item.room}-nome`}>{item.name}</h3>
                  <span className="room-door__kind">{item.kind}</span>
                  <p className="door__state">
                    {view.open === null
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
                      <span className="door__now-label"><GoalIcon name={item.icon} />{item.doing}</span>
                      <p className="door__title">{now.title}</p>
                      {line?.fraction != null && <span className="door__bar" aria-hidden="true"><i style={{ width: `${Math.round(line.fraction * 100)}%` }} /></span>}
                      {line && <p className="door__measure tabular-nums">{line.text}</p>}
                    </div>
                  </div>
                ) : view.now === null && views.some((other) => other.now) ? (
                  <p className="door__empty">{item.room === "reading" ? "Nenhum livro em andamento." : "Nenhum jogo em andamento."}</p>
                ) : null}
                {notice && (
                  <p className="door__notice" role="status">
                    {summary?.title && <><b>{summary.title}</b> · </>}{notice}
                  </p>
                )}
                {summaries[index].isError && (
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
                <div className="door__actions">
                  {view.open !== true || summaries[index].isError || (summary && summary.state !== "open") || partial
                    ? <Button className="door__go" aria-disabled={retrying} onClick={() => void retry(item.room)}><GoalIcon name="recarregar" />Tentar de novo</Button>
                    : null}
                  {summary?.state === "reader_not_found" && <Button variant="ghost" disabled={selectMainReader.isPending || retrying} onClick={() => selectMainReader.mutate()}>Usar o leitor principal</Button>}
                  {onPc ? (
                    <a className={`button button--${closed ? "ghost" : "secondary"} door__go`} href={item.url} target="_blank" rel="noopener noreferrer">
                      Abrir o {item.name}<GoalIcon name="externo" /><span className="visually-hidden"> (abre em outra janela)</span>
                    </a>
                  ) : <span className="door__pc"><GoalIcon name="sala-fechada" />A sala abre no PC.</span>}
                </div>
                {summary?.state === "reader_not_found" && selectMainReader.isError && <p className="door__notice" role="alert">Não foi possível trocar o leitor. Tente de novo.</p>}
              </article>
            );
          })}
        </div>
        {doors.isError && !doors.isFetching && (
          <p className="notice notice--attention salas__alert" role="alert">
            {doors.data ? "Estado desatualizado. Não foi possível atualizar, mostrando a última consulta." : "Não foi possível consultar as salas. Tente de novo em alguns segundos."}
          </p>
        )}
        <p className="salas__notice" role="status">{retrying ? "Consultando as salas…" : ""}</p>
      </section>
      <section className="stage salas" aria-labelledby="outras-salas-t">
        <h2 id="outras-salas-t">Outras salas</h2>
        {onPc ? <PortasLocais doors={doors.data} loading={doors.isFetching} refresh={() => void doors.refetch()} />
          : <p>Abra o TomorrowPath no PC para acessar Watch, Social, Content e Finance.</p>}
      </section>
      <Lists />
    </>
  );
}
