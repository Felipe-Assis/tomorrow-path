import { useEffect, useRef, useState } from "react";
import { Icon, IconSprite } from "../../app/Icons";
import Button from "../../components/Button";
import { ApiError } from "../../api/client";
import { isAccountDenied } from "../../api/accountAccess";
import { discoverRoomCaptureAvailability, listLocalRoomCaptureDestinations, readRoomCaptureSlot } from "../../offline/roomCapture";
import { joinEntries, keyOf, kinds, limited, place, summary, type Availability, type Destination, type Entry, type Row } from "./roomWritingModel";
import { CLOSED, UNREADABLE, claimOwner, closeOwner, denySession, forgetOwner, isEmptyMark, markForDenial,
  onDenial, onOwnerChange, ownerOf, readMark, recordedOwner, writeOwner, type Mark } from "./roomWritingOwner";
import RoomWritingText, { REMOVED } from "./RoomWritingText";
import "../Metas/Kit.css";
import "./RoomWriting.css";

const DISCOVERY_MS = 8_000;
type Link = "checking" | "ready" | "offline" | "failed" | "denied";

async function localRows(owner: string): Promise<Row[]> {
  const destinations = await listLocalRoomCaptureDestinations(owner);
  const rows = await Promise.all(destinations.map(async destination => {
    const slot = await readRoomCaptureSlot(destination);
    return slot && { destination, ...slot };
  }));
  // Outra aba pode ter esquecido um destino entre a lista e a leitura.
  return rows.filter(row => row !== null);
}

/** Só o navegador apaga o que é de outra conta: aqui não dá para mostrar de quem é nem o que se perderia. */
function Cleanup() {
  return <details className="room-writing__cleanup">
    <summary>Apagar o que outra conta guardou aqui</summary>
    <p>Este navegador pode ter textos de outra conta. Eles não aparecem e não são enviados.</p>
    <p>Para apagar, abra as configurações do navegador e limpe os dados deste site. Isso apaga também, de qualquer conta, os outros textos das salas, as tarefas e marcas de hábito ainda não enviadas e o último Hoje. Depois, o app só abre de novo com o PC ligado.</p>
  </details>;
}

export default function RoomWriting({ connected, onClose }: { connected: boolean; onClose: () => void }) {
  const owner = useRef(ownerOf(readMark()));
  const [rows, setRows] = useState<Row[]>([]);
  const [available, setAvailable] = useState<Availability | null>(null);
  const [link, setLink] = useState<Link>("checking");
  // Até a primeira resposta (ou a falta dela) a tela não diz o que há no celular: o PC pode recusar esta conta.
  const [settled, setSettled] = useState(false);
  const [selected, setSelected] = useState<Destination | null>(null);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [changed, setChanged] = useState(false);
  const turn = useRef(new AbortController());
  const checkingClosed = useRef<AbortSignal | null>(null);
  const ownerLifetime = useRef(new AbortController());
  const reads = useRef(0);
  const confirmedWithoutMark = useRef(false);
  const list = useRef<HTMLDivElement>(null);
  const returning = useRef(false);

  /** Trocar de dono descarta tudo o que está na tela, inclusive um texto em edição. */
  function changeOwner(next: string | null) {
    ownerLifetime.current.abort();
    ownerLifetime.current = new AbortController();
    owner.current = next;
    confirmedWithoutMark.current = false;
    reads.current += 1;
    setRows([]); setAvailable(null); setSelected(null); setError("");
  }

  /** Outra aba mudou a marca do dono: a consulta e as leituras em andamento respondiam pelo estado anterior. */
  function adopt() {
    const mark = readMark(), next = ownerOf(mark), recorded = recordedOwner(mark);
    if (mark === CLOSED) { showDenial(); return; }
    turn.current.abort();
    if (mark === UNREADABLE || (!mark && owner.current) || (recorded && recorded !== owner.current)) {
      hide();
      if (!connected && next) changeOwner(next);
    }
    else if (isEmptyMark(mark) && owner.current) setNotice(REMOVED);
    if (!connected) { setLink("offline"); setSettled(true); }
    void reload();
    // Em segundo plano a consulta fica para quando a aba voltar.
    if (connected && !document.hidden) void check();
  }

  // A revisão precisa continuar igual antes de aplicar uma leitura.
  function acceptsMark(seen: Mark) {
    if (readMark() === seen) return true;
    adopt();
    return false;
  }

  function hide() {
    changeOwner(null);
    setNotice(""); setLink("checking"); setSettled(false);
  }

  /** `null` quando a leitura falhou ou a conta mudou: não confundir com um celular sem textos. */
  async function reload(): Promise<Row[] | null> {
    const current = owner.current, mark = readMark(), ticket = ++reads.current;
    if (mark !== null) confirmedWithoutMark.current = false;
    try {
      if (mark === UNREADABLE) throw new Error("Marca do dono indisponível.");
      const next = current && (connected || ownerOf(mark) === current) ? await localRows(current) : [];
      if (owner.current !== current || readMark() !== mark) return null;
      if (ticket === reads.current) { setRows(next); setError(""); }
      return next;
    } catch {
      if (ticket === reads.current && readMark() === mark) setError("Não foi possível abrir os textos deste celular. Feche o app e abra de novo.");
      return null;
    }
  }

  function showDenial() {
    turn.current.abort();
    changeOwner(null);
    setNotice(""); setLink("denied"); setSettled(true);
  }

  async function check() {
    turn.current.abort();
    const controller = turn.current = new AbortController();
    const { signal } = controller;
    let mark = readMark();
    checkingClosed.current = mark === CLOSED ? signal : null;
    const deniedMark = mark === UNREADABLE ? markForDenial() : mark;
    const requestedOwner = recordedOwner(deniedMark);
    setLink("checking");
    try {
      // O prazo e o cancelamento limitam a atualização da tela. O veredito da conta ainda vale quando o PC responde.
      const found = await limited(signal, DISCOVERY_MS, async () => {
        let answer;
        try {
          answer = await discoverRoomCaptureAvailability();
        } catch (failure) {
          if (!isAccountDenied(failure)) throw failure;
          denySession(deniedMark);
          return null;
        }
        if (requestedOwner && answer.owner_id !== requestedOwner) {
          if (signal.aborted || mark === UNREADABLE || readMark() !== mark) {
            denySession(deniedMark);
            return null;
          }
          // O turno vivo pode mostrar a conta nova depois de fechar a sessão anterior.
          if (!closeOwner(deniedMark)) return null;
          mark = readMark();
        }
        return answer;
      });
      if (!found || signal.aborted || !acceptsMark(mark)) return;
      if (mark === UNREADABLE) {
        hide();
        setError("Não foi possível verificar a conta neste navegador. Confira de novo.");
        setLink("failed"); setSettled(true);
        return;
      }
      const previous = requestedOwner ?? owner.current;
      if (previous && previous !== found.owner_id) {
        setChanged(true); setNotice("A conta do PC mudou. Confira para onde você vai escrever.");
      }
      if (found.owner_id !== owner.current) changeOwner(found.owner_id);
      const saved = await reload();
      if (signal.aborted || !acceptsMark(mark)) return;
      confirmedWithoutMark.current = mark === null && saved?.length === 0;
      // O dono confirmado agora já tinha aceitado guardar textos aqui: volta a valer sem conexão.
      if (saved?.length && ownerOf(mark) !== found.owner_id) {
        try {
          if (recordedOwner(mark) === found.owner_id) claimOwner(found.owner_id);
          else writeOwner(found.owner_id);
        } catch { /* só com o PC */ }
      }
      if (saved?.length === 0 && mark === CLOSED) forgetOwner(mark);
      setAvailable(found);
      setLink("ready"); setSettled(true);
      return found.owner_id;
    } catch (failure) {
      if (signal.aborted) return;
      if (!acceptsMark(mark)) return;
      if (mark === UNREADABLE) hide();
      const silent = failure instanceof ApiError ? failure.status === 0 || failure.status === 503
        : failure instanceof DOMException && failure.name === "TimeoutError";
      setAvailable(null); setLink(silent ? "offline" : "failed"); setSettled(true);
    } finally {
      if (checkingClosed.current === signal) checkingClosed.current = null;
    }
  }

  // As funções só usam refs e setters; a consulta muda quando a conexão muda.
  useEffect(() => {
    const respectDenial = () => {
      if (readMark() !== CLOSED) return false;
      // Retomar a aba não invalida uma conferência que já começou com o aviso de recusa.
      if (checkingClosed.current !== turn.current.signal || turn.current.signal.aborted) showDenial();
      return true;
    };
    const resume = () => {
      if (document.hidden || respectDenial()) return;
      if (connected) void check(); else void reload();
    };
    const focus = () => { if (!respectDenial()) void reload(); };
    // Uma recusa some da marca se a conta voltar logo depois, mas esta aba ainda precisa esconder o que mostrava.
    const stop = onOwnerChange(mark => {
      if (mark === CLOSED) {
        const current = readMark();
        if (current === CLOSED || current === null) { showDenial(); return; }
        hide();
      }
      adopt();
    });
    const stopDenial = onDenial(showDenial);
    if (!connected) {
      const mark = readMark();
      const next = ownerOf(mark);
      // No primeiro aceite, a seleção já foi confirmada pelo PC e a marca só é gravada após a transação local.
      const firstConsent = mark === null && confirmedWithoutMark.current && selected?.owner_id === owner.current;
      if (!firstConsent && !isEmptyMark(mark) && next !== owner.current) {
        hide();
        if (next) changeOwner(next);
      }
    }
    void reload();
    if (connected) void check();
    else { setAvailable(null); setLink(previous => previous === "denied" ? previous : "offline"); setSettled(true); }
    document.addEventListener("visibilitychange", resume);
    window.addEventListener("focus", focus);
    return () => {
      turn.current.abort(); stop(); stopDenial();
      document.removeEventListener("visibilitychange", resume);
      window.removeEventListener("focus", focus);
    };
  }, [connected]);

  const entries = joinEntries(rows, available);
  // Um destino que sumiu em outra aba continua aberto se houver texto digitado; o editor decide.
  const entry: Entry | null = selected && (entries.find(item => keyOf(item.destination) === keyOf(selected))
    ?? { destination: selected, draft: null, version: null, link: "unknown" });

  useEffect(() => {
    if (selected || !returning.current) return;
    returning.current = false;
    list.current?.focus();
  }, [selected]);

  function goBack(message = "") {
    returning.current = true;
    const mark = readMark(), current = owner.current;
    const unaccepted = message === REMOVED && !connected && mark === null && confirmedWithoutMark.current;
    setSelected(null); setNotice(unaccepted ? "" : message);
    void reload().then(saved => { if (saved?.length === 0 && ownerOf(mark) === current) forgetOwner(mark); });
  }

  if (link === "denied") return <div className="room-writing">
    <p>Este celular não tem permissão para abrir os textos das salas. Confira se ele usa a sua conta do Tailscale.</p>
    <div className="room-writing__actions"><Button onClick={() => void check()}>Conferir de novo</Button></div>
    <Cleanup />
  </div>;

  return <div className="room-writing">
    <IconSprite />
    {entry && <RoomWritingText key={keyOf(entry.destination)} entry={entry} connected={connected} offline={link === "offline"}
      ownerSignal={ownerLifetime.current.signal} reload={reload} check={check} acceptsMark={acceptsMark}
      onBack={goBack} onMove={destination => { setNotice(""); setSelected(destination); }} />}
    {!entry && <div ref={list} tabIndex={-1} className="room-writing__list" role="group" aria-label="Para onde escrever">
      <p role="status">{!settled || (link === "checking" && !entries.length) ? "Conferindo com o PC…" : notice}</p>
      {settled && <>
        {error && <p role="alert">{error}</p>}
        {link === "offline" && <p>{entries.length ? "Sem conexão com o PC. Você pode escrever e guardar; envie quando o PC responder."
          : "Sem conexão com o PC. Na primeira vez, o celular precisa falar com ele para saber para onde escrever."}</p>}
        {available?.offline.map(room => <p key={room}>O {kinds[room].room} não respondeu. Abra a sala no PC e toque em Conferir de novo.</p>)}
        {entries.length > 0 && <ul className="room-writing__rows">{entries.map(item => {
          const open = !!item.draft && item.draft.status !== "saved";
          return <li key={keyOf(item.destination)}>
            <button type="button" className="room-writing__row" onClick={() => { setNotice(""); setSelected(item.destination); }}>
              <Icon name={item.destination.room === "content" ? "i-diario" : "i-conversa"} />
              <span className="room-writing__row-text"><b>{kinds[item.destination.room].item}</b> <span>{place(item.destination)}</span>{" "}
                <span className={open ? "room-writing__state room-writing__state--open" : "room-writing__state"}>{summary(item)}</span></span>
              <Icon name="i-chevron" />
            </button>
          </li>;
        })}</ul>}
        {link === "failed" && <p role="alert">Não deu para entender a resposta do PC. O que está guardado aqui não se perde. Confira de novo.</p>}
        {link === "ready" && available?.items.length === 0 && !available.offline.length && <div className="room-writing__steps">
          <p>{entries.length ? "O PC não confirmou a permissão para escrever. O que está guardado aqui não se perde." : "Nenhuma sala liberou a escrita pelo celular."}</p>
          <ol>
            <li>No PC, abra o Content Room ou o Social Room. Em <b>Conectar salas</b>, escolha <b>Celular</b>, gere o código e copie.</li>
            <li>No TomorrowPath do PC, abra <b>Salas</b> e cole o código em <b>Autorizar o celular no Content ou no Social</b>.</li>
            <li>Volte aqui e toque em Conferir de novo.</li>
          </ol>
          <p className="muted">A permissão acaba quando o TomorrowPath ou a sala fecha no PC. Para tirar antes, use Salas no PC.</p>
        </div>}
        <div className="room-writing__actions">
          <Button aria-disabled={link === "checking"} onClick={() => { if (link !== "checking") { setNotice(""); void check(); } }}>
            {link === "checking" ? "Conferindo…" : "Conferir de novo"}</Button>
          {rows.length === 0 && <Button variant="ghost" onClick={onClose}>Fechar</Button>}
        </div>
        {changed && <Cleanup />}
      </>}
    </div>}
  </div>;
}
