import { parseDateInput } from "../../components/FormInput/parse";
import type { RoomCaptureAvailability as Availability, RoomCaptureDestination as Destination, RoomCaptureDraft as Draft, RoomCaptureFields as Fields, RoomCaptureSlot as Slot } from "../../offline/roomCapture";

export type { Availability, Destination, Draft, Fields, Slot };
export type Room = Destination["room"];
/** Os campos como a pessoa digitou; a data pode estar incompleta. */
export type Typed = Record<string, string>;
export type Row = Slot & { destination: Destination };
export type Entry = {
  destination: Destination;
  draft: Draft | null;
  /** `null`: a pessoa ainda não aceitou guardar textos deste destino neste celular. */
  version: string | null;
  /** `offline`: a sala não respondeu ao PC. `replaced`: foi restaurada ou trocada, e o texto antigo não vai para a nova. */
  link: "active" | "offline" | "replaced" | "missing" | "unknown";
  /** O destino ativo que substituiu este, com a mesma área e a versão que a tela conhece dele. */
  current?: { destination: Destination; version: string | null; taken: boolean };
};
export type FieldSpec = { name: string; label: string; max: number; kind: "line" | "text" | "date"; required?: string; hint?: string };

export const kinds = {
  content: { room: "Content Room", item: "Pauta", the: "a pauta", this: "Esta pauta", another: "outra pauta", fresh: "nova pauta", end: "a" },
  social: { room: "Social Room", item: "Retorno", the: "o retorno", this: "Este retorno", another: "outro retorno", fresh: "novo retorno", end: "o" },
} as const;

export const specs: Record<Room, FieldSpec[]> = {
  content: [
    { name: "title", label: "Título", max: 240, kind: "line", required: "Escreva um título para a pauta." },
    { name: "public_text", label: "Texto público", max: 4000, kind: "text", hint: "Pode ficar para depois." },
  ],
  social: [
    { name: "person", label: "Pessoa", max: 160, kind: "line", required: "Escreva o nome da pessoa." },
    { name: "commitment", label: "Combinado", max: 500, kind: "text", required: "Escreva o que foi combinado." },
    { name: "due_date", label: "Data do retorno", max: 10, kind: "date" },
    { name: "draft", label: "Rascunho", max: 4000, kind: "text", hint: "É só um rascunho. Nada vai para a pessoa." },
  ],
};

export const place = (destination: Destination) => destination.room === "content" ? kinds.content.room
  : `${kinds.social.room}, ${destination.scope === "personal" ? "Pessoal" : "Trabalho"}`;

export const keyOf = (item: Destination) => [item.owner_id, item.room, item.scope, item.installation_id].join(":");

export function joinEntries(rows: Row[], available: Availability | null): Entry[] {
  const local = rows.map((row): Entry => {
    if (!available) return { ...row, link: "unknown" };
    if (available.offline.includes(row.destination.room)) return { ...row, link: "offline" };
    const same = available.items.find(item => item.room === row.destination.room);
    if (same && keyOf(same) === keyOf(row.destination)) return { ...row, link: "active" };
    if (same && same.installation_id !== row.destination.installation_id) {
      const slot = rows.find(other => keyOf(other.destination) === keyOf(same));
      return { ...row, link: "replaced", current: same.scope === row.destination.scope
        ? { destination: same, version: slot?.version ?? null, taken: !!slot?.draft } : undefined };
    }
    return { ...row, link: "missing" };
  });
  const known = new Set(local.map(entry => keyOf(entry.destination)));
  return [...local, ...(available?.items ?? []).filter(item => !known.has(keyOf(item)))
    .map((destination): Entry => ({ destination, draft: null, version: null, link: "active" }))];
}

export const typed = (room: Room, fields?: Fields): Typed =>
  Object.fromEntries(specs[room].map(({ name }) => [name, fields ? (fields as Typed)[name] : ""]));

export function toFields(values: Typed): Fields {
  return ("due_date" in values ? { ...values, due_date: parseDateInput(values.due_date) ?? values.due_date } : values) as Fields;
}

export function sameText(room: Room, values: Typed, fields?: Fields): boolean {
  const left = toFields(values) as Typed, right = typed(room, fields);
  return specs[room].every(({ name }) => left[name] === right[name]);
}

export const size = (value: string) => [...value].length;
export const count = (value: number) => value.toLocaleString("pt-BR");

/** Um aviso por campo, com o que falta. Nada é cortado em silêncio ao colar um texto longo. */
export function problems(room: Room, values: Typed): Record<string, string> {
  const found: Record<string, string> = {};
  for (const { name, max, kind, required } of specs[room]) {
    const value = values[name];
    if (kind === "date") {
      if (!parseDateInput(value)) found[name] = "Escolha o dia ou escreva no formato 24/10/2026.";
    } else if (required && !value.trim()) found[name] = required;
    else if (size(value) > max) found[name] = `O texto tem ${count(size(value))} caracteres. O limite é ${count(max)}.`;
  }
  return found;
}

/** Onde o texto está, em palavras: serve à lista e ao desenho celular/PC. */
export function whereabouts(draft: Draft): { phone: string; pc: string; state: "none" | "done" | "doubt" } {
  const { end } = kinds[draft.destination.room];
  if (draft.status === "saved") return { phone: `Guardad${end}`, pc: `Recebid${end}`, state: "done" };
  if (draft.status === "awaiting") return { phone: `Guardad${end}`, pc: "Sem confirmação", state: "doubt" };
  if (draft.status === "conflict") return { phone: "Seu texto", pc: "Texto diferente", state: "doubt" };
  if (draft.status === "unavailable") return { phone: `Guardad${end}`, pc: "Não aceita correção", state: "doubt" };
  return draft.revision === null ? { phone: `Guardad${end}`, pc: `Ainda não envi${end === "a" ? "ada" : "ado"}`, state: "none" }
    : { phone: "Correção guardada", pc: "Texto anterior", state: "none" };
}

/** A lista não mostra o texto: quem olhar a tela só sabe que existe algo guardado. */
export function summary({ draft, version, link }: Entry): string {
  if (version === null) return "Toque para começar";
  if (!draft) return link === "replaced" ? "Da ligação anterior, sem texto" : "Nada escrito ainda";
  if (link === "replaced") return "Da ligação anterior com o PC";
  const { end } = kinds[draft.destination.room];
  if (draft.status === "saved") return `Recebid${end} no PC`;
  if (draft.status === "awaiting") return "Envio sem confirmação";
  if (draft.status === "conflict") return "Escolha qual texto fica";
  if (draft.status === "unavailable") return "O PC não aceita mais correção";
  return draft.revision === null ? `Guardad${end} só neste celular` : "Correção ainda não enviada";
}

/** Numa rede muda o pedido não termina sozinho; depois do prazo a tela volta a responder. */
export function limited<T>(owner: AbortSignal, ms: number, work: (signal: AbortSignal) => Promise<T>): Promise<T> {
  const signal = AbortSignal.any([owner, AbortSignal.timeout(ms)]);
  const stopped = new Promise<never>((_, reject) => signal.addEventListener("abort", () => reject(signal.reason), { once: true }));
  return Promise.race([work(signal), stopped]);
}
