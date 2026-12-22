import { useEffect, useLayoutEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Icon } from "../../app/Icons";
import Button from "../../components/Button";
import FormInput from "../../components/FormInput";
import { displayInput } from "../../components/FormInput/parse";
import { plannedDate } from "../../components/QuickCapture";
import { discardRoomCapture, moveRoomCaptureLocally, readRoomCaptureSlot, rememberRoomCaptureDestination, resolveRoomCaptureConflict, saveRoomCaptureLocally, sendRoomCapture } from "../../offline/roomCapture";
import { count, kinds, limited, problems, sameText, size, specs, toFields, typed, whereabouts,
  type Destination, type Draft, type Entry, type Fields, type Room, type Row, type Slot, type Typed } from "./roomWritingModel";
import { CLOSED, claimOwner, denySession, markForDenial, readMark, recordedOwner, type Mark } from "./roomWritingOwner";

/** Maior que a soma dos prazos do PC para conferir e gravar numa sala. */
const SEND_MS = 20_000;
const CHANGED = "O texto mudou em outra aba. Esta é a versão atual.";
export const REMOVED = "Os textos foram retirados deste celular em outra aba.";
type Busy = "" | "local" | "send" | "check";
type Confirmation = "" | "leave" | { version: string; draft: Draft | null };
/** O texto digitado e a versão guardada de onde ele partiu, mesmo vazia. `null`: o destino deixou de ser lembrado. */
type Form = { base: string | null; values: Typed };

function Written({ room, fields, other }: { room: Room; fields: Fields; other?: Fields }) {
  return <dl className="room-writing__text">{specs[room].map(({ name, label, kind }) => {
    const value = (fields as Typed)[name];
    const differs = other && (other as Typed)[name] !== value;
    return <div key={name}><dt>{label}{differs && <span className="room-writing__differs"> (diferente)</span>}</dt>
      <dd>{value.trim() ? kind === "date" ? displayInput(value, "date") : value : <span className="muted">Vazio</span>}</dd></div>;
  })}</dl>;
}

/** Celular e PC lado a lado: onde o texto está agora, em desenho e em palavras. */
function Where({ draft }: { draft: Draft }) {
  const { phone, pc, state } = whereabouts(draft);
  return <dl className="room-writing__where">
    <div data-state="done">
      <dt><svg viewBox="0 0 24 24" className="icon" aria-hidden="true"><rect x="7" y="2.5" width="10" height="19" rx="2" /><path d="M11 18.5h2" /></svg>Neste celular</dt>
      <dd><Icon name="i-concluido" />{phone}</dd>
    </div>
    <div data-state={state}>
      <dt><svg viewBox="0 0 24 24" className="icon" aria-hidden="true"><rect x="3" y="4" width="18" height="12" rx="2" /><path d="M9 20h6M12 16v4" /></svg>No PC</dt>
      <dd><Icon name={state === "done" ? "i-concluido" : state === "doubt" ? "i-atencao" : "i-circulo"} />{pc}</dd>
    </div>
  </dl>;
}

/** A marca vem depois da gravação local, se a conta que recebeu o aceite continuar vigente. */
async function consent(destination: Destination, editorSignal: AbortSignal, ownerSignal: AbortSignal): Promise<Slot> {
  const signal = AbortSignal.any([editorSignal, ownerSignal]);
  signal.throwIfAborted();
  const seen = readMark();
  const slot = await rememberRoomCaptureDestination(destination);
  signal.throwIfAborted();
  claimOwner(destination.owner_id, seen);
  return slot;
}

export default function RoomWritingText({ entry, connected, offline, ownerSignal, reload, check, acceptsMark, onBack, onMove }: {
  entry: Entry; connected: boolean; offline: boolean; reload: () => Promise<Row[] | null>; check: () => Promise<string | undefined>;
  ownerSignal: AbortSignal;
  acceptsMark: (mark: Mark) => boolean;
  onBack: (notice?: string) => void; onMove: (destination: Destination) => void;
}) {
  const { destination, draft, version, link, current } = entry;
  const remembered = version !== null;
  const { room } = destination;
  const kind = kinds[room], item = kind.item.toLowerCase();
  const scope = destination.scope === "personal" ? "Pessoal" : "Trabalho";
  const help = `No PC, abra Cópia de segurança → Conectar salas → Celular no ${kind.room}${room === "social" ? ` e confira ${scope}` : ""}. Depois, confira a autorização em Salas no TomorrowPath.`;
  const [form, setForm] = useState<Form | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<Busy>("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [ask, setAsk] = useState<Confirmation>("");
  const [clash, setClash] = useState<{ slot: Slot | null } | null>(null);
  // O que a pessoa viu ou escreveu aqui. Se uma releitura trouxer outro texto, ele precisa ser lido antes de sair daqui.
  const [read, setRead] = useState(draft);
  const life = useRef(new AbortController());
  const working = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const alert = useRef<HTMLParagraphElement>(null);
  const question = useRef<HTMLParagraphElement>(null);
  const remover = useRef<HTMLButtonElement>(null);

  // Um sinal por abertura: voltar, trocar de destino ou perder o dono interrompe a espera, inclusive em A, B, A.
  useEffect(() => {
    const controller = life.current = new AbortController();
    return () => controller.abort();
  }, []);

  // Sem texto guardado, a tela já é o formulário.
  const editing = form ?? (remembered && !draft && link !== "replaced" ? { base: version, values: typed(room) } : null);
  // Depois que o PC recebeu um retorno, só o rascunho muda por aqui.
  const correcting = !!draft && draft.revision !== null;
  const dirty = !!form && !sameText(room, form.values, draft?.fields);
  const usable = (stored?: Draft | null) => !stored || stored.status === "local" || stored.status === "saved";
  const same = (seen?: Fields, now?: Fields) => !!seen && sameText(room, typed(room, seen), now);
  const conflict = draft?.status === "conflict" && link !== "replaced" ? draft : null;
  const mineChanged = !!draft && !same(read?.fields, draft.fields);
  const pcChanged = !!conflict && !same(read?.status === "conflict" ? read.pcFields : undefined, conflict.pcFields);
  const unread = !editing && !busy && (mineChanged || pcChanged);
  const view = editing ? "form" : remembered ? `text:${draft?.version}:${unread}` : "consent";
  const checking = busy === "check";
  useLayoutEffect(() => { if (!checking) heading.current?.focus(); }, [view, checking]);
  useLayoutEffect(() => { if (ask || clash) question.current?.focus(); }, [ask, clash]);
  useLayoutEffect(() => { if (error) alert.current?.focus(); }, [error]);
  const had = useRef(remembered);
  const gone = !remembered && !form && (link !== "active" || had.current);
  useEffect(() => {
    if (remembered) had.current = true;
    if (gone && !working.current) onBack(REMOVED);
  }, [gone, remembered]);
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  /** Uma ação por vez. Depois de sair desta tela, nada do que ela pediu muda a próxima. */
  async function act(next: Exclude<Busy, "">, failure: string, work: (signal: AbortSignal) => Promise<void>) {
    if (working.current) return;
    working.current = true;
    const { signal } = life.current;
    setBusy(next); setMessage(""); setError(""); setAsk("");
    try {
      await work(signal);
    } catch {
      if (signal.aborted) return;
      // A causa mais comum é outra aba ter mudado o texto: a versão atual já aparece com o aviso.
      await reload();
      if (!signal.aborted) setError(failure);
    } finally {
      working.current = false;
      if (!signal.aborted) setBusy("");
    }
  }

  const accept = () => act("local", "Não foi possível guardar neste celular. Confira se há espaço livre e se a aba não é anônima.", async signal => {
    await consent(destination, signal, ownerSignal);
    if (!signal.aborted) await reload();
  });

  const store = (base: string | null, values: Typed) => act("local", "Não foi possível guardar neste celular. O que você escreveu continua na tela.", async signal => {
    try {
      if (base === null) throw new Error("Destino não lembrado.");
      setRead(await saveRoomCaptureLocally(destination, base, toFields(values)));
    } catch (failure) {
      const slot = await readRoomCaptureSlot(destination);
      if (signal.aborted) return;
      if (slot && slot.version === base) throw failure;
      setClash({ slot });
      return;
    }
    if (signal.aborted) return;
    await reload();
    if (signal.aborted) return;
    setForm(null); setClash(null);
  });

  /** Outra aba esqueceu o destino: guardar de novo depende de um novo aceite, dado neste toque. */
  const restore = (values: Typed) => act("local", "Não foi possível guardar neste celular. O que você escreveu continua na tela.", async signal => {
    const slot = await consent(destination, signal, ownerSignal);
    if (signal.aborted) return;
    // Uma terceira aba pode ter escrito enquanto isso; o texto dela não é trocado sem perguntar.
    if (slot.draft) { setClash({ slot }); return; }
    setForm({ base: slot.version, values });
    setRead(await saveRoomCaptureLocally(destination, slot.version, toFields(values)));
    if (signal.aborted) return;
    await reload();
    if (signal.aborted) return;
    setForm(null); setClash(null);
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!editing || working.current) return;
    const found = problems(room, editing.values);
    setErrors(found);
    const first = specs[room].find(({ name }) => found[name]);
    if (first) document.getElementById(`room-writing-field-${first.name}`)?.focus();
    else void store(editing.base, editing.values);
  }

  const send = () => draft && act("send", "Não foi possível abrir o texto deste celular. Nada foi enviado agora.", async signal => {
    const mark = markForDenial();
    const owner = recordedOwner(mark);
    if (mark === CLOSED || (owner && owner !== destination.owner_id)) return;
    let result: Awaited<ReturnType<typeof sendRoomCapture>> | { status: "slow" };
    try {
      result = await limited(signal, SEND_MS, async inner => {
        const answer = await sendRoomCapture(destination, draft.version, inner);
        // A recusa vale para a conta, inclusive depois que a pessoa saiu deste editor.
        if (answer.status === "denied") denySession(mark);
        return answer;
      });
    } catch (failure) {
      if (signal.aborted) return;
      if (!(failure instanceof DOMException && failure.name === "TimeoutError")) throw failure;
      result = { status: "slow" };
    }
    const { status } = result;
    if (status === "denied" || status === "cancelled" || signal.aborted || !acceptsMark(mark)) return;
    // O conflito que nasce deste envio já mostra os dois textos e pede a escolha.
    if (result.status === "updated") setRead(result.draft);
    if (status === "permission" || status === "session" || (status === "stale" && connected)) {
      setBusy("check");
      // A consulta confirma a conta antes de reler seus textos e atualiza o vínculo exibido.
      if (await check() !== destination.owner_id) return;
    } else {
      await reload();
    }
    if (signal.aborted) return;
    const kept = "O texto continua neste celular.";
    const stuck = `Se ele não chegou ao PC, copie o que quiser aproveitar, exclua daqui e comece ${kind.another}.`;
    if (status === "offline" || status === "slow") setMessage(`O PC ou o ${kind.room} não respondeu. ${kept} Confira se os dois estão abertos no PC e envie de novo.`);
    if (status === "permission") setMessage(`O PC não confirmou a permissão para escrever no ${kind.room}. ${kept} ${help}`);
    if (status === "session") setMessage(`O PC não aceitou este envio porque a ligação com a sala mudou. ${kept} ${stuck}`);
    if (result.status === "invalid") setMessage(`O PC não aceitou este texto. ${kept}${result.editable ? " Corrija antes de enviar de novo." : ` ${stuck}`}`);
    if (status === "unverified") setMessage(`Não deu para entender a resposta do PC. ${kept} Você pode enviar de novo.`);
    if (status === "stale") setMessage(CHANGED);
  });

  const choose = (choice: "device" | "pc") => draft && act("local", "O texto mudou em outra aba. Confira a versão atual e escolha de novo.", async signal => {
    setRead(await resolveRoomCaptureConflict(destination, draft.version, choice));
    if (!signal.aborted) await reload();
  });

  const discard = (confirmed: Extract<Confirmation, object>) => act("local", "O texto mudou em outra aba e não foi excluído. Confira a versão atual.", async signal => {
    await discardRoomCapture(destination, confirmed.version);
    if (!signal.aborted) onBack(confirmed.draft ? `${kind.item} excluíd${kind.end} deste celular.` : `${kind.room} esquecido neste celular.`);
  });

  /** O PC já tem o texto anterior: o celular só deixa de acompanhar aquela ficha. */
  const another = () => draft && act("local", `Não foi possível começar ${kind.another}. Confira a versão atual.`, async signal => {
    await discardRoomCapture(destination, version!);
    await consent(destination, signal, ownerSignal);
    if (!signal.aborted) await reload();
  });

  /** Ficha nova, só a pedido, com o texto que não pode mais seguir pela antiga. A fila troca uma pela outra de uma vez. */
  const copy = () => draft && act("local", `Não foi possível guardar como ${kind.fresh}. O texto continua como estava. Confira a versão atual e tente de novo.`, async signal => {
    const target = current ?? { destination, version };
    await moveRoomCaptureLocally(destination, version!, target.destination, target.version);
    if (signal.aborted) return;
    await reload();
    if (!signal.aborted && current) onMove(current.destination);
  });

  function change(name: string, value: string) {
    if (!editing || working.current) return;
    setForm({ ...editing, values: { ...editing.values, [name]: value } });
    if (errors[name]) setErrors({ ...errors, [name]: "" });
  }

  function closeForm() {
    setForm(null); setErrors({}); setClash(null); setAsk("");
  }

  function leave() {
    if (busy === "local") return;
    if (dirty) setAsk("leave");
    else if (form && draft) closeForm();
    else onBack();
  }

  const theirs = clash?.slot?.draft;
  const blocked = busy !== "" || undefined;
  const confirmation = (text: string, actions: ReactNode) => <div className="room-writing__ask">
    <p ref={question} tabIndex={-1}>{text}</p><div className="room-writing__actions">{actions}</div></div>;
  const confirming = typeof ask === "object" ? ask.draft : null;
  const consequence = !confirming ? `Este celular deixa de lembrar o ${kind.room}. A permissão no PC não muda.`
    : confirming.status === "saved" ? `${kind.this} continua no PC. Só a cópia deste celular sai.`
      : confirming.status === "awaiting" ? "O PC pode já ter recebido. Excluir aqui não apaga o que chegou lá."
        : confirming.revision === null ? "Este texto só existe neste celular. Depois de excluir, não dá para recuperar."
          : "Esta correção só existe neste celular. O texto que está no PC não muda.";
  const removal = typeof ask === "object"
    ? confirmation(consequence, <>
      <Button variant="danger" aria-disabled={blocked} onClick={() => void discard(ask)}>{confirming ? `Excluir ${item}` : `Esquecer o ${kind.room}`}</Button>
      <Button onClick={() => { setAsk(""); requestAnimationFrame(() => remover.current?.focus()); }}>{confirming ? `Manter ${item}` : "Continuar lembrando"}</Button></>)
    : <Button ref={remover} variant="ghost" className="room-writing__remove" aria-disabled={blocked} onClick={() => {
      if (!working.current && version !== null) setAsk({ version, draft });
    }}>
      {draft ? "Excluir deste celular" : `Esquecer o ${kind.room} neste celular`}</Button>;

  // Uma versão que chega entre apertar e soltar recria o botão, e o toque não vale para ela.
  const confirmRead = unread && <div className="room-writing__actions">
    <Button key={draft!.version} variant="primary" onClick={() => { setRead(draft); setMessage(""); setError(""); }}>{conflict ? "Continuar com estes textos" : "Continuar com este texto"}</Button>
    <p className="field__hint">Leia antes de continuar. Este toque não copia nem envia nada.</p></div>;

  if (checking) return <p role="status">Conferindo a conta e a permissão com o PC…</p>;

  return <article className="room-writing__sheet" aria-labelledby="room-writing-title" aria-busy={busy !== ""}>
    <Button variant="ghost" className="room-writing__back" aria-disabled={busy === "local" || undefined} onClick={leave}><Icon name="i-chevron" />Voltar</Button>
    {ask === "leave" && confirmation("O que você escreveu ainda não foi guardado.", <>
      <Button variant="primary" onClick={() => { setAsk(""); heading.current?.focus(); }}>Continuar escrevendo</Button>
      <Button onClick={() => { if (draft) closeForm(); else onBack(); }}>Sair sem guardar</Button></>)}
    <header>
      <h3 id="room-writing-title" ref={heading} tabIndex={-1}>{editing && draft ? `Corrigir ${item}` : `${kind.item} para o ${kind.room}`}</h3>
      {room === "social" && <p className="muted">Área {scope}</p>}
    </header>
    {error && <p ref={alert} tabIndex={-1} role="alert" className="room-writing__alert">{error}</p>}
    <p role="status" className="room-writing__message">{busy === "send" ? "Enviando para o PC. Não precisa tocar de novo." : unread ? <span key={draft!.version}>{mineChanged ? CHANGED : "O texto do PC mudou. Esta é a versão atual."}</span> : message}</p>

    {!remembered && !form && <>
      <p><b>Guardar neste celular o que você escrever?</b></p>
      <ul>
        <li>O texto fica aqui até você excluir, mesmo sem conexão.</li>
        <li>Quem abrir este app neste celular consegue ler.</li>
        <li>Nada vai para o PC sem você tocar em Enviar.</li>
      </ul>
      <p>Se o celular é emprestado ou dividido com alguém, escolha Agora não.</p>
      <div className="room-writing__actions">
        <Button variant="primary" aria-disabled={blocked} onClick={() => void accept()}>Guardar neste celular</Button>
        <Button onClick={() => { if (!working.current) onBack(); }}>Agora não</Button>
      </div>
    </>}

    {editing && <form className="room-writing__form" onSubmit={submit} noValidate>
      {specs[room].map(({ name, label, max, kind: input, required, hint }) => {
        const id = `room-writing-field-${name}`, value = editing.values[name], wrong = errors[name];
        if (correcting && room === "social" && name !== "draft") return <div key={name} className="field"><span className="field__label">{label}</span>
          <span className="room-writing__fixed">{input === "date" ? displayInput(value, "date") : value}</span></div>;
        if (input === "date") return <div key={name} className="room-writing__date">
          <FormInput id={id} label={label} kind="date" value={value} error={wrong} readOnly={busy !== ""} onChange={next => change(name, next)} />
          <div className="room-writing__days" role="group" aria-label="Escolher o dia">
            {([["Hoje", 0], ["Amanhã", 1], ["Em 7 dias", 7]] as const).map(([text, days]) => {
              const day = plannedDate("Hoje", new Date(Date.now() + days * 864e5))!;
              return <Button key={text} aria-pressed={(toFields(editing.values) as Typed)[name] === day} onClick={() => change(name, day)}>{text}</Button>;
            })}
          </div>
        </div>;
        const long = size(value) > max * 0.9;
        const common = { id, name, className: "field__control", value, readOnly: busy !== "", required: !!required, "aria-invalid": !!wrong || undefined,
          "aria-describedby": [wrong && `${id}-error`, (hint || long) && `${id}-hint`].filter(Boolean).join(" ") || undefined };
        return <div key={name} className="field"><label className="field__label" htmlFor={id}>{label}</label>
          {input === "text" ? <textarea {...common} rows={max > 1000 ? 6 : 3} onChange={event => change(name, event.target.value)} />
            : <input {...common} type="text" autoComplete="off" onChange={event => change(name, event.target.value)} />}
          {wrong && <span id={`${id}-error`} className="field__error"><Icon name="i-erro" />{wrong}</span>}
          {(hint || long) && <span id={`${id}-hint`} className="field__hint">{long ? `${count(size(value))} de ${count(max)} caracteres.` : hint}</span>}
        </div>;
      })}
      {correcting && room === "social" && <p className="muted">Pessoa, combinado e data só mudam no PC.</p>}
      {clash ? <div className="room-writing__ask">
        <p ref={question} tabIndex={-1}>{theirs ? "Este texto mudou em outra aba." : "Este texto foi excluído em outra aba."} O que você escreveu ainda está aqui em cima.</p>
        {!clash.slot && <p>Para guardar, este celular precisa lembrar o {kind.room} de novo. Quem abrir este app neste celular consegue ler.</p>}
        {theirs && <><h4>Guardado pela outra aba</h4><Written room={room} fields={theirs.fields} other={toFields(editing.values)} /></>}
        {!usable(theirs) && <p>Ela já mandou o texto para o PC. Copie o que quiser aproveitar antes de abrir a versão guardada.</p>}
        {usable(theirs) && theirs?.revision != null && room === "social" && <p>O PC já recebeu este retorno. Só o seu rascunho será guardado.</p>}
        <div className="room-writing__actions">
          {!clash.slot ? <Button variant="primary" aria-disabled={blocked} onClick={() => void restore(editing.values)}>Lembrar e guardar o que escrevi</Button>
            : usable(theirs) && <Button variant="primary" aria-disabled={blocked} onClick={() => void store(clash.slot!.version,
              room === "social" && theirs?.revision != null ? { ...typed(room, theirs.fields), draft: editing.values.draft } : editing.values)}>Guardar o que escrevi</Button>}
          <Button onClick={() => { if (theirs) setRead(theirs); closeForm(); void reload(); }}>{theirs ? "Ficar com o da outra aba" : "Não guardar"}</Button>
        </div>
      </div> : <div className="room-writing__actions">
        <Button type="submit" variant="primary" aria-disabled={blocked}>{busy === "local" ? "Guardando…" : draft ? "Guardar correção" : `Guardar ${item}`}</Button>
        <p className="field__hint">Fica só neste celular. O envio para o PC é no próximo passo.</p>
      </div>}
      {!draft && !dirty && remembered && removal}
    </form>}

    {!editing && draft && <>
      <Where draft={draft} />
      {unread && !conflict ? <><Written room={room} fields={draft.fields} />{confirmRead}</> : link === "replaced" ? <>
        <p>A sala do PC foi restaurada ou trocada. Este texto é da ligação anterior e não vai para a nova.</p>
        {draft.status !== "awaiting" && (draft.status !== "local" || draft.revision !== null) && <p>O PC pode ter recebido uma versão antes. Confira lá para não repetir.</p>}
        {!current && <p>Esta área não está liberada agora no {kind.room}.</p>}
        <Written room={room} fields={draft.fields} />
        {current?.taken && draft.status !== "awaiting" && <p>Já existe {kind.another} na ligação atual. Termine ou exclua {kind.end === "a" ? "aquela" : "aquele"} antes de aproveitar este texto.</p>}
        {current && draft.status === "awaiting" && <p>O último envio pode ter chegado ao PC, por isso o texto não passa para a nova ligação. Confira no PC. Se não chegou, copie o que quiser aproveitar, exclua daqui e comece {kind.another}.</p>}
        {current && !current.taken && draft.status !== "awaiting" && <div className="room-writing__actions"><Button variant="primary" aria-disabled={blocked} onClick={() => void copy()}>Guardar como {kind.fresh}</Button>
          <p className="field__hint">O texto passa para a ligação atual e continua guardado neste celular. O envio é outro toque.</p></div>}
      </> : draft.status === "conflict" ? <>
        <p>O texto mudou no PC depois do último envio. {unread ? "Leia os dois antes de escolher." : "Escolha qual fica."}</p>
        <section className="room-writing__side" aria-labelledby="room-writing-mine"><h4 id="room-writing-mine">Seu texto, neste celular</h4>
          <Written room={room} fields={draft.fields} other={draft.pcFields} />
          {!unread && <><Button aria-disabled={blocked} onClick={() => void choose("device")}>Usar o meu texto</Button>
          <p className="field__hint">O PC só muda depois que você tocar em Enviar.</p></>}</section>
        <section className="room-writing__side" aria-labelledby="room-writing-pc"><h4 id="room-writing-pc">Texto que está no PC</h4>
          <Written room={room} fields={draft.pcFields} other={draft.fields} />
          {!unread && <><Button aria-disabled={blocked} onClick={() => void choose("pc")}>Ficar com o texto do PC</Button>
          <p className="field__hint">O seu texto sai deste celular.</p></>}</section>
        {confirmRead}
      </> : <>
        {draft.status === "awaiting" && <p>Pode ter chegado ou não. Enviar de novo não cria {kind.another}. Para corrigir, espere a confirmação.</p>}
        {draft.status === "unavailable" && <p>{kind.this} pode ter sido apagad{kind.end}, encerrad{kind.end} ou mudad{kind.end} no PC. O seu texto continua aqui.</p>}
        {!message && !busy && (draft.status === "local" || draft.status === "awaiting") && (offline || link === "offline" || link === "missing") && <p>{offline
          ? "Sem conexão com o PC. Envie quando ele responder."
          : link === "offline" ? `O ${kind.room} não respondeu. Abra a sala no PC antes de enviar.`
          : `O PC ainda não confirmou a permissão para escrever no ${kind.room}. ${help}`}</p>}
        {draft.status === "saved" && <p>{room === "content"
          ? "No Content Room, abra Peças e busque pelo título."
          : `No Social Room, selecione ${scope} e busque pela pessoa na fila do retorno. A mensagem não foi enviada ao contato.`}</p>}
        <Written room={room} fields={draft.fields} />
        <div className="room-writing__actions">
          {(draft.status === "local" || draft.status === "awaiting") && <Button variant="primary" aria-disabled={blocked} onClick={() => void send()}>
            {busy === "send" ? "Enviando…" : draft.status === "awaiting" ? "Enviar de novo" : draft.revision === null ? `Enviar ${item}` : "Enviar correção"}</Button>}
          {(draft.status === "local" || draft.status === "saved") && <Button aria-disabled={blocked} onClick={() => {
            if (working.current) return;
            closeForm(); setMessage(""); setError("");
            setForm({ base: draft.version, values: typed(room, draft.fields) });
          }}>Corrigir {item}</Button>}
          {draft.status === "saved" && <Button aria-disabled={blocked} onClick={() => void another()}>Começar {kind.another}</Button>}
          {draft.status === "saved" && <p className="field__hint">Ao começar {kind.another}, a cópia {kind.end === "a" ? "desta" : "deste"} sai do celular. O próximo texto também fica guardado aqui.</p>}
          {draft.status === "unavailable" && <>
            <Button aria-disabled={blocked} onClick={() => void copy()}>Guardar como {kind.fresh}</Button>
            <p className="field__hint">Cria outra ficha no PC quando você enviar. Confira lá antes, para não repetir.</p></>}
        </div>
      </>}
      {removal}
    </>}

    {!editing && !draft && remembered && <><p>A sala do PC foi restaurada ou trocada. Volte e escolha a ligação atual.</p>{removal}</>}
  </article>;
}
