import { useQuery } from "@tanstack/react-query";
import { request } from "../../api/client";
import type { components } from "../../api/types";
import Button, { ButtonLink } from "../../components/Button";
import ErrorState from "../../components/ErrorState";
import PageHeader from "../../components/PageHeader";
import "./Salas.css";

type RoomDoor = components["schemas"]["RoomDoorResponse"];

const rooms = [
  { room: "reading", name: "Reading Room", kind: "Livros", url: "http://127.0.0.1:8788/" },
  { room: "gaming", name: "Gaming Room", kind: "Jogos", url: "http://127.0.0.1:8790/" },
] as const;

const date = new Intl.DateTimeFormat("pt-BR", { year: "numeric", month: "2-digit", day: "2-digit", timeZone: "America/Sao_Paulo" });
const shortDate = new Intl.DateTimeFormat("pt-BR", { month: "2-digit", day: "2-digit", timeZone: "America/Sao_Paulo" });
const time = new Intl.DateTimeFormat("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" });

function calendarDay(value: Date) {
  const parts = Object.fromEntries(date.formatToParts(value).map(({ type, value }) => [type, value]));
  // Compara dias do calendário de São Paulo, independentemente do fuso do navegador.
  return Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day)) / 86_400_000;
}

function checkedLabel(checkedAt: string, now: Date) {
  const checked = new Date(checkedAt);
  const daysAgo = calendarDay(now) - calendarDay(checked);
  const day = daysAgo === 0 ? "hoje" : daysAgo === 1 ? "ontem" : shortDate.format(checked);
  return `${day} às ${time.format(checked)}`;
}

// Origem: assets/icons/sala-aberta.svg e sala-fechada.svg; mesmos traços do draft salas.html.
function DoorIcon({ open }: { open: boolean }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d={open ? "M6 20V9a6 6 0 0 1 12 0M3 20h18M18 7v15l-6-2V9l6-2Z" : "M6 20V9a6 6 0 0 1 12 0v11M3 20h18M14 13h.01"} />
    </svg>
  );
}

export default function Salas() {
  const query = useQuery({
    queryKey: ["rooms", "doors"],
    queryFn: () => request<RoomDoor[]>("/api/rooms"),
    staleTime: 60_000,
    retry: false,
  });
  const hasPrevious = Boolean(query.data?.length);
  const stale = hasPrevious && (query.isStale || query.isError);
  const now = new Date();

  return (
    <>
      <PageHeader title="Salas" />
      <section className="salas" aria-label="Portas das salas">
        <div className="salas__doors">
          {rooms.map((room) => {
            const door = query.data?.find((item) => item.room === room.room);
            const open = door?.state === "open";
            return (
              <article
                key={room.room}
                className={`salas__door${door?.state === "closed" ? " salas__door--closed" : ""}`}
                data-room={`${room.room}-room`}
                aria-labelledby={`sala-${room.room}`}
              >
                <header className="salas__head">
                  <h2 className="salas__name" id={`sala-${room.room}`}>
                    <span className="salas__dot" aria-hidden="true" />{room.name}
                  </h2>
                  <p className="salas__kind">{room.kind}</p>
                </header>
                <div className="salas__state">
                  {door ? (
                    <>
                      <p className={`salas__status salas__status--${door.state}`}>
                        <DoorIcon open={open} />{open ? "Sala aberta" : "Sala fechada"}
                      </p>
                      <p className="salas__checked">
                        Última consulta <time dateTime={door.checked_at}>
                          {checkedLabel(door.checked_at, now)}
                        </time>
                      </p>
                    </>
                  ) : <p className="salas__checked">Sem consulta anterior</p>}
                </div>
                <ButtonLink to={room.url} className="salas__link">Abrir o {room.name}</ButtonLink>
              </article>
            );
          })}
        </div>
        {query.isError && !query.isFetching ? (
          <ErrorState title={hasPrevious ? "Estado desatualizado" : "Não foi possível consultar as salas"}>
            {hasPrevious ? "Não foi possível atualizar. Mostrando a última consulta." : "Tente de novo para consultar se as salas estão abertas."}
          </ErrorState>
        ) : (
          <p className="salas__notice" role="status">
            {query.isFetching ? "Consultando as salas…" : stale ? "Estado desatualizado. Consulte de novo para atualizar." : ""}
          </p>
        )}
        <Button onClick={() => { if (!query.isFetching) void query.refetch(); }} aria-disabled={query.isFetching}>Tentar de novo</Button>
      </section>
    </>
  );
}
