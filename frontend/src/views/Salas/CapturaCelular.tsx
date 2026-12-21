// Autorização para o celular enviar texto ao Content e ao Social (docs/contracts/room-capture-v1.md).
// O código da sala fica só no campo, sem estado do React: não vira atributo no DOM e some ao recolher ou sair.
import { useEffect, useRef, useState, type FormEvent } from "react";
import { flushSync } from "react-dom";
import { ApiError, postJson } from "../../api/client";
import type { paths } from "../../api/types";
import Button from "../../components/Button";
import { GoalIcon } from "../Metas/icons";
import { catalog } from "./atalhos";
import "./CapturaCelular.css";

type Json<T extends { content: { "application/json": unknown } }> = T["content"]["application/json"];
type Route = "/api/room-capture/status" | "/api/room-capture/pair" | "/api/room-capture/forget";
function post<Path extends Route>(path: Path, body: Json<paths[Path]["post"]["requestBody"]>) {
  return postJson<Json<paths[Path]["post"]["responses"][200]>>(path, body);
}

const targets = [
  {
    id: "content", room: "content", scope: "default", label: "Content Room", sends: "Pautas",
    can: "Criar pautas e corrigir o título e o texto público das que enviou. O resto do Content Room não vai para o celular.",
  },
  {
    id: "social-personal", room: "social", scope: "personal", label: "Social Room, Pessoal", sends: "Retornos do contexto Pessoal",
    can: "Criar retornos em Pessoal e corrigir o rascunho dos que enviou. Nada é enviado aos seus contatos.",
  },
  {
    id: "social-work", room: "social", scope: "work", label: "Social Room, Trabalho", sends: "Retornos do contexto Trabalho",
    can: "Criar retornos em Trabalho e corrigir o rascunho dos que enviou. Nada é enviado aos seus contatos.",
  },
] as const;
type Target = (typeof targets)[number];
/** A versão muda a cada vínculo do hub, inclusive ao refazer o mesmo destino. */
type Link = { target: Target; version: string; online: boolean };

function codeProblem(code: string) {
  if (!code) return "Cole o código da sala.";
  if (/^(watch|social|content):/.test(code)) return "Este é o código do resumo. Copie o da opção Celular.";
  return /^[0-9a-f]{64}$/.test(code) ? "" : "O código está incompleto ou tem caracteres a mais. Copie de novo na sala.";
}

function refusal(error: unknown, target: Target) {
  const name = catalog[target.room][0];
  const code = error instanceof ApiError ? error.code : "";
  if (code === "capture_forbidden") return `O ${name} recusou o código. Ele pode ter vencido, já ter sido usado ou ser de outro contexto. Gere outro na sala.`;
  if (code === "capture_conflict") return `O ${name} mudou de sessão. Gere outro código na sala.`;
  if (code === "validation_error") return "O código não foi reconhecido. Gere outro na sala.";
  if (code === "capture_offline") return `O ${name} não respondeu. Abra a sala neste PC e tente de novo. Se o código for recusado, gere outro.`;
  return "Não foi possível confirmar a autorização. Tente de novo.";
}

export default function CapturaCelular() {
  const [open, setOpen] = useState(false);
  return <details className="local-fold" open={open} onToggle={event => setOpen(event.currentTarget.open)}>
    <summary>Autorizar o celular no Content ou no Social</summary>
    {/* Recolher desmonta: código, escolha e respostas atrasadas não sobrevivem à próxima abertura. */}
    {open && <Autorizacoes />}
  </details>;
}

/** null quando o hub não confirmou o que está autorizado. */
async function readLinks(): Promise<Link[] | null> {
  try {
    const { items } = await post("/api/room-capture/status", {});
    return items.map(item => {
      const target = targets.find(other => other.room === item.room && other.scope === item.scope);
      if (!target) throw new Error("Destino desconhecido.");
      return { target, version: item.version, online: item.state === "linked" };
    });
  } catch {
    return null;
  }
}

const versions = (links: Link[]) => links.map(link => link.version).sort().join();

function Autorizacoes() {
  /** undefined durante a primeira consulta. */
  const [links, setLinks] = useState<Link[] | null>();
  const [target, setTarget] = useState<Target>();
  const [busy, setBusy] = useState("Conferindo autorizações…");
  const [notice, setNotice] = useState("");
  const [invalid, setInvalid] = useState(false);
  const field = useRef<HTMLInputElement>(null);
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let ignored = false;
    void readLinks().then(found => {
      if (ignored) return;
      setLinks(found);
      setBusy("");
    });
    return () => { ignored = true; };
  }, []);

  /** Encerra a operação com o que o hub informa agora. Se o controle com foco sair da tela, o foco vai para `next`. */
  function settle(found: Link[] | null, message: string, next = "input") {
    const focused = document.activeElement;
    flushSync(() => {
      // Outra autorização, ou nenhuma confirmada: a escolha e o código digitado eram para o estado anterior.
      if (!found || !links || versions(found) !== versions(links)) {
        setTarget(undefined);
        setInvalid(false);
      }
      setLinks(found);
      setNotice(message);
      setBusy("");
    });
    if (focused && !focused.isConnected) {
      const root = panel.current;
      (root?.querySelector<HTMLElement>(next) ?? root?.querySelector<HTMLElement>("button"))?.focus();
    }
  }

  async function recheck() {
    if (busy) return;
    setBusy("Conferindo autorizações…");
    settle(await readLinks(), "");
  }

  function choose(next: Target) {
    // Durante a operação a escolha não muda debaixo da resposta pendente.
    if (busy) return;
    setTarget(next);
    setNotice("");
    setInvalid(false);
  }

  async function authorize(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const input = field.current;
    if (busy || !target || !input) return;
    const code = input.value.trim();
    const problem = codeProblem(code);
    setInvalid(!!problem);
    setNotice(problem);
    if (problem) {
      input.focus();
      return;
    }
    setBusy("Autorizando…");
    const name = catalog[target.room][0];
    let failure: unknown;
    try {
      await post("/api/room-capture/pair", { room: target.room, scope: target.scope, code });
    } catch (error) {
      failure = error;
    }
    // Sem resposta da sala o código ainda pode valer; recusado, ele não serve mais.
    const retry = failure instanceof ApiError && (failure.status === 0 || failure.status >= 500);
    if (!retry) input.value = "";
    const found = await readLinks();
    const link = found?.find(item => item.target.room === target.room);
    if (link) {
      settle(found, !failure && link.target === target
        ? `Celular autorizado: ${target.label}. Agora escreva pelo TomorrowPath no celular.`
        : `O ${name} já tem uma autorização. Para fazer outra, retire a atual.`, `#captura-${link.target.id}`);
    } else if (failure) {
      setInvalid(!retry);
      settle(found, refusal(failure, target));
      if (!retry && input.form?.contains(document.activeElement)) input.focus();
    } else {
      settle(found, found ? `A autorização do ${name} já terminou. Gere outro código na sala.` : "");
    }
  }

  async function remove({ target: { room }, version }: Link) {
    if (busy) return;
    setBusy("Retirando…");
    const name = catalog[room][0];
    let failure: unknown;
    try {
      await post("/api/room-capture/forget", { room, expected_version: version });
    } catch (error) {
      failure = error;
    }
    const found = await readLinks();
    const changed = failure instanceof ApiError && failure.status === 409;
    // Sem resposta, a retirada só é dada como feita se o hub não tiver mais esta versão.
    const removed = !failure || (!changed && found && !found.some(link => link.version === version));
    // Se o botão sumir, volte ao título da sala ou à opção de autorizar, sem ativar outra retirada com Enter mantido.
    settle(found, removed
      ? `Autorização retirada do ${name}. O que está guardado no celular continua lá até você apagar. Se a sala ainda mostrar acesso autorizado, interrompa lá também.`
      : changed && found && !found.some(link => link.target.room === room) ? `A autorização do ${name} já tinha terminado.`
      : changed ? `A autorização do ${name} mudou em outra janela e não foi retirada. Confira como está agora.`
        : `Não foi possível retirar a autorização do ${name}. Tente de novo ou feche a sala para encerrar.`,
    `[data-room="${room}"]`);
  }

  const choices = links ? targets.filter(item => !links.some(link => link.target.room === item.room)) : [];

  return <div className="local-fold__body" ref={panel}>
    <p>Se você usa o TomorrowPath no celular, pode escrever lá uma pauta ou um retorno e enviar para a sala neste PC. É opcional.</p>

    {!!links?.length && <>
      <ul className="phone-links" aria-label="Autorizações">
        {links.map(link => <li key={link.version}>
          <img src={`/rooms/${link.target.room}.svg`} width="28" height="28" alt="" />
          <div className="phone-links__text">
            <strong id={`captura-${link.target.id}`} data-room={link.target.room} tabIndex={-1}>{link.target.label}</strong>
            {link.online
              ? <span className="status-pill status-pill--done"><GoalIcon name="concluido" />Celular autorizado</span>
              : <span className="status-pill status-pill--attention"><GoalIcon name="atencao" />Sala sem resposta</span>}
          </div>
          <Button variant="ghost" aria-disabled={!!busy} onClick={() => void remove(link)}>
            Retirar autorização<span className="visually-hidden"> do {catalog[link.target.room][0]}</span>
          </Button>
          {!link.online && <p className="field__hint">O celular pode voltar a enviar se a sala responder. Retire se não quiser isso.</p>}
        </li>)}
      </ul>
      <p className="field__hint">Vale enquanto o TomorrowPath e a sala estiverem abertos neste PC.</p>
    </>}

    {links === null && <p className="notice notice--attention"><GoalIcon name="atencao" />
      <span><b>Não foi possível conferir as autorizações.</b> Se havia uma, ela pode continuar ativa.</span></p>}
    {(links === null || !!links?.length) && <Button variant={links ? "ghost" : "secondary"} aria-disabled={!!busy} onClick={() => void recheck()}>
      <GoalIcon name="recarregar" />Conferir de novo
    </Button>}

    {choices.length > 0 && <form className="phone-form" onSubmit={event => void authorize(event)}>
      <fieldset className="phone-choice" aria-disabled={!!busy || undefined}>
        <legend>{links?.length ? "Autorizar também" : "O que você quer enviar do celular?"}</legend>
        {choices.map(item => <label key={item.id}>
          <input type="radio" name="captura-destino" data-room={item.room} checked={target === item} onChange={() => choose(item)} />
          <img src={`/rooms/${item.room}.svg`} width="28" height="28" alt="" />
          <span><b>{item.label}</b><small>{item.sends}</small></span>
        </label>)}
      </fieldset>
      {target && <>
        <dl className="phone-terms">
          <div><dt>O celular poderá</dt><dd>{target.can}</dd></div>
          <div><dt>Quais aparelhos</dt><dd>Todos em que você abre o TomorrowPath com a sua conta do Tailscale.</dd></div>
          <div><dt>Até quando</dt><dd>Enquanto o TomorrowPath e o {catalog[target.room][0]} estiverem abertos neste PC. Você pode retirar antes, aqui ou na sala. Restaurar uma cópia da sala também encerra.</dd></div>
          <div><dt>Guardado no celular</dt><dd>O destino e o texto ficam no aparelho, mesmo depois do envio, até você apagar lá. Retirar a autorização não apaga nada do celular.</dd></div>
        </dl>
        <ol className="phone-steps" aria-label="Como obter o código">
          <li>Abra o {catalog[target.room][0]} neste PC.</li>
          <li>Em <b>Conectar salas</b>, escolha <b>Celular</b>, gere o código{target.room === "social" && <> para <b>{target.scope === "work" ? "Trabalho" : "Pessoal"}</b></>} e copie.</li>
          <li>Cole abaixo em até 5 minutos. O código funciona uma vez.</li>
        </ol>
        <div className="local-reading__form">
          <div className="field">
            <label className="field__label" htmlFor="codigo-captura">Código do {catalog[target.room][0]}</label>
            {/* A chave troca o campo com o destino: um código colado para uma sala não segue para outra. */}
            <input key={target.id} ref={field} id="codigo-captura" className="field__control phone-code" type="text" maxLength={84}
              autoComplete="off" autoCapitalize="none" spellCheck={false} readOnly={!!busy}
              aria-invalid={invalid || undefined} aria-describedby="aviso-captura"
              onInput={() => { setInvalid(false); setNotice(""); }} />
          </div>
          <Button type="submit" aria-disabled={!!busy}>Autorizar celular</Button>
        </div>
      </>}
    </form>}
    <p className="phone-status" id="aviso-captura" role="status">{busy || notice}</p>
  </div>;
}
