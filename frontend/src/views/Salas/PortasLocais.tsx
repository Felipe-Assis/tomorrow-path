import { useEffect, useState, type ReactElement } from "react";
import { flushSync } from "react-dom";
import { Link, useLocation } from "react-router-dom";
import Button from "../../components/Button";
import { GoalIcon } from "../Metas/icons";
import AbrirSala from "./AbrirSala";
import ResumoLocal from "./ResumoLocal";
import { catalog, getPreferences, initial, keys, roomOpeningUrl, shortcutRoom, storageKey, type Preferences, type RoomDoor, type SummaryRoom } from "./atalhos";
import { moment } from "./model";
import { useResumoLocal } from "./resumo";

type Props = {
  doors?: RoomDoor[]; installed?: readonly string[]; loading: boolean; failed: boolean; refresh: () => void;
  unavailableLegacy?: ReactElement[];
};

export default function PortasLocais(props: Props) {
  const { hash, key } = useLocation();
  const room = shortcutRoom(hash);
  const [entry, setEntry] = useState({ key, id: 0, room });
  const [prefs, setPrefs] = useState(getPreferences);
  const [notice, setNotice] = useState("");
  if (entry.key !== key) {
    // Chegar por outro atalho começa uma leitura vazia. O link do resultado só move o foco.
    const leftShortcut = entry.room && hash !== `#resumo-${entry.room}`;
    setEntry(room || leftShortcut ? { key, id: entry.id + 1, room } : { ...entry, key });
  }

  function save(next: Preferences) {
    setPrefs(next);
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
      setNotice("");
    } catch {
      setNotice("As mudanças valem enquanto esta tela estiver aberta.");
    }
  }

  return <LocalDoors key={entry.id} {...props} room={entry.room} prefs={prefs} notice={notice} save={save} />;
}

function LocalDoors({ doors, installed, loading, failed, refresh, unavailableLegacy = [], room, prefs, notice, save }: Props & {
  room?: SummaryRoom; prefs: Preferences; notice: string; save: (next: Preferences) => void;
}) {
  const { search } = useLocation();
  const [readingOpen, setReadingOpen] = useState(!!room);
  const reading = useResumoLocal(room);
  const { summary } = reading;
  const [closedAt, setClosedAt] = useState<Partial<Record<string, number>>>({});
  // Uma sala pode fechar e reabrir antes mesmo de chegar o primeiro resumo.
  let latest = closedAt;
  for (const door of doors ?? []) {
    if (door.state !== "closed") continue;
    const at = Date.parse(door.checked_at);
    if (at > (latest[door.room] ?? 0)) latest = { ...latest, [door.room]: at };
  }
  if (latest !== closedAt) setClosedAt(latest);
  const previous = !!summary && (reading.unconfirmed || (latest[summary.room] ?? 0) > Date.parse(summary.generated_at));
  const checked = doors?.find(entry => entry.room in catalog)?.checked_at;

  // O atalho do Hoje chega em /salas#sala-watch. Um #resumo-watch recarregado já não tem resumo.
  useEffect(() => {
    const id = /^#(?:sala|resumo)-([a-z]+)$/.exec(window.location.hash)?.[1];
    const title = id && document.getElementById(`sala-${id}-nome`);
    if (!title) return;
    // A casca leva o foco ao h1 na troca de tela; o quadro seguinte vem depois dela.
    const frame = requestAnimationFrame(() => {
      title.focus({ preventScroll: true });
      title.closest("article")?.scrollIntoView({ block: "center" });
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  function move(from: number, delta: number, button: HTMLButtonElement) {
    const order = [...prefs.order];
    const to = from + delta;
    if (!order[from] || !order[to]) return;
    [order[from], order[to]] = [order[to], order[from]];
    // Trocar a linha de lugar no DOM pode tirar o foco do botão.
    flushSync(() => save({ ...prefs, order }));
    button.focus();
  }

  const cards = prefs.order.filter(id => !prefs.hidden.includes(id)).map(id => {
    const [name, description] = catalog[id];
    const door = installed && failed ? undefined : doors?.find(entry => entry.room === id);
    const openingUrl = roomOpeningUrl(id, true, installed, door?.state);
    const unavailable = !!installed && !openingUrl;
    const card = <article key={id} className={`local-door${!unavailable && door?.state === "closed" ? " local-door--closed" : ""}`} aria-labelledby={`sala-${id}-nome`}>
      <div className="local-door__head">
        <img src={`/rooms/${id}.svg`} width="28" height="28" alt="" />
        <h3 id={`sala-${id}-nome`} tabIndex={-1}>{name}</h3>
        <span className={`status-pill status-pill--${door?.state === "open" ? "progress" : "neutral"}`}>
          {!unavailable && <GoalIcon name={!door ? "circulo" : door.state === "open" ? "sala-aberta" : "sala-fechada"} />}
          {unavailable && !failed ? "Fora desta instalação" : !door ? "Não verificada" : door.state === "open" ? "Sala aberta" : "Sala fechada"}
        </span>
      </div>
      {!unavailable && <p>{description}</p>}
      {openingUrl ? <AbrirSala name={name} href={openingUrl} /> : !unavailable && door && (
        // A sondagem só sabe se a sala respondeu; o texto não afirma que ela está instalada.
        <p className="local-door__help">Abra pelo menu Iniciar ou pela bandeja e verifique de novo. Se não aparecer lá, pode não estar instalada neste PC.</p>
      )}
      {summary?.room === id && <div className="local-door__reading">
        {previous && <span className="status-pill status-pill--neutral"><GoalIcon name="atencao" />Resumo anterior</span>}
        <p><time dateTime={summary.generated_at}>Última consulta {moment(summary.generated_at)}</time>.
          <span className="muted"> Some ao sair de Salas ou recarregar.</span></p>
        <Link className="button button--secondary" to={{ search, hash: `#resumo-${id}` }} onClick={() => {
          flushSync(() => setReadingOpen(true));
          document.getElementById(`resumo-${id}`)?.focus();
        }}>
          Ver resumo de {summary.year.year}<span className="visually-hidden"> do {name}</span>
        </Link>
      </div>}
    </article>;
    return { unavailable, card };
  });
  const unavailable = [...unavailableLegacy, ...cards.filter(entry => entry.unavailable).map(entry => entry.card)];
  const orderedCards = cards.filter(entry => !entry.unavailable).map(entry => entry.card);
  if (unavailable.length && !failed) {
    orderedCards.push(
      <p key="install" className="local-doors__install">
        Para incluir uma sala, use um instalador do TomorrowPath que a ofereça e marque-a em <b>Escolha os aplicativos</b>.
      </p>,
    );
  }
  orderedCards.push(...unavailable);

  return <>
    <div className="section-head">
      <h2 id="outras-salas-t">{installed ? "Salas no PC" : "Outras salas"}</h2>
      <Button variant="ghost" aria-disabled={loading} onClick={() => { if (!loading) refresh(); }}>
        <GoalIcon name="recarregar" />Verificar outras salas
      </Button>
    </div>
    <p className="local-checked" role="status">
      {loading ? "" : failed
        ? `Não foi possível verificar as outras salas.${checked ? ` ${installed ? "Última verificação" : "Este é o estado de"} ${moment(checked)}.` : ""}`
        : checked ? `Verificadas ${moment(checked)}.` : ""}
    </p>
    <div className="local-doors">
      {orderedCards}
    </div>
    {prefs.hidden.length === keys.length && <p>Todos os atalhos estão ocultos. Escolha quais mostrar em Personalizar atalhos.</p>}
    <ResumoLocal reading={reading} room={room} previous={previous} open={readingOpen} onToggle={setReadingOpen} />
    <details className="local-fold">
      <summary>Personalizar atalhos</summary>
      <div className="local-fold__body">
        <p>{installed
          ? "Escolha quais atalhos aparecem em Salas e Hoje. A ordem vale dentro de cada grupo."
          : "Escolha a ordem e quais atalhos aparecem em Salas e Hoje, neste navegador."}</p>
        <ol className="local-order">
          {prefs.order.map((id, i) => {
            const [name] = catalog[id];
            return <li key={id}>
              <label><input type="checkbox" checked={!prefs.hidden.includes(id)}
                onChange={event => save({
                  ...prefs,
                  hidden: event.target.checked ? prefs.hidden.filter(key => key !== id) : [...prefs.hidden, id],
                  pinned: event.target.checked ? prefs.pinned : prefs.pinned.filter(key => key !== id),
                })} />Mostrar {name}</label>
              <label><input type="checkbox" disabled={prefs.hidden.includes(id)} checked={prefs.pinned.includes(id)}
                onChange={event => save({
                  ...prefs,
                  pinned: event.target.checked ? [...prefs.pinned, id] : prefs.pinned.filter(key => key !== id),
                })} />Fixar {name} em Hoje</label>
              <span className="local-order__move">
                <Button variant="ghost" aria-disabled={i === 0} aria-label={"Subir " + name} onClick={event => move(i, -1, event.currentTarget)}>Subir</Button>
                <Button variant="ghost" aria-disabled={i === prefs.order.length - 1} aria-label={"Descer " + name}
                  onClick={event => move(i, 1, event.currentTarget)}>Descer</Button>
              </span>
            </li>;
          })}
        </ol>
        <Button variant="ghost" onClick={() => save(initial)}>Restaurar ordem e atalhos</Button>
        {notice && <p role="status">{notice}</p>}
      </div>
    </details>
  </>;
}
