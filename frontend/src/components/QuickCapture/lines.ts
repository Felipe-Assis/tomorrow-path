import { emptyDraft, resolve, toggleOffer, type Choice, type Draft, type View } from "./draft";

// Marcador de lista no começo da linha: "-", "*", "•", "–", "[ ]", "[x]", "☐" e "1." / "1)" seguidos de espaço.
const MARKER = /^(?:[-*•–][ \t]+|\[[ xX]\][ \t]*|☐[ \t]*|\d{1,3}[.)][ \t]+)/;
// Depois de um marcador só pode vir uma caixa de seleção ("- [ ]"); um número ali é conteúdo ("- 2. via do boleto").
const CHECKBOX = /^(?:\[[ xX]\][ \t]*|☐[ \t]*)/;

export function clean(line: string): string {
  const text = line.trim().replace(MARKER, "").trim().replace(CHECKBOX, "").trim();
  // Linha que era só o marcador ("-", "[ ]", "2.") fica vazia.
  return /^(?:[-*•–☐]|\[[ xX]\]|\d{1,3}[.)])$/.test(text) ? "" : text;
}

/** Linhas do texto colado, sem marcadores; null quando há menos de duas (a captura segue com um título só). */
export function pastedLines(text: string): string[] | null {
  const lines = text.split(/\r\n|\r|\n/).map(clean).filter(Boolean);
  return lines.length >= 2 ? lines : null;
}

/** Por que uma linha da lista não vai ser enviada, ou null. */
export function lineError(title: string): string | null {
  const text = title.trim();
  if (!text) return "Sem texto, não vai ser guardada.";
  if (text.length > 500) return "Passa de 500 caracteres e não vai ser guardada.";
  return null;
}

export interface PastedTask {
  client_id: string;
  title: string;
  /** O que a pessoa escolheu só nesta linha. */
  marks?: Pick<Draft, "when" | "day" | "due">;
}

const lineDraft = (item: PastedTask): Draft => ({ ...emptyDraft, ...item.marks, text: item.title });
export function changeLine(item: PastedTask, change: (draft: Draft) => Draft): PastedTask {
  const { text, when, day, due } = change(lineDraft(item));
  return { ...item, title: text, marks: { when, day, due } };
}

/** O que a linha vai guardar: o dia dela ou, sem dia próprio, o comum da lista. */
export function lineView(item: PastedTask, today: string, shared: Choice, keepDue = false): View {
  return resolve(lineDraft(item), today, { keepDue, fallback: shared });
}

/** "Usar os dias sugeridos": fica de fora a linha com dia escolhido à mão ou com mais de um dia possível. */
export function suggestedDays(items: PastedTask[], today: string, keepDue = false): { used: boolean; toggle: () => PastedTask[] } | null {
  const offers = items.map((item) => {
    const all = lineError(item.title) || item.marks?.when !== undefined ? [] : lineView(item, today, "Hoje", keepDue).offers;
    return new Set(all.map(({ kind }) => kind)).size === all.length ? all : [];
  });
  if (!offers.some((all) => all.length)) return null;
  const used = offers.every((all) => all.every((offer) => offer.used));
  return { used, toggle: () => items.map((item, i) => offers[i].filter((offer) => offer.used === used)
    .reduce((line, offer) => changeLine(line, (draft) => toggleOffer(draft, offer, today)), item)) };
}

/** O client_id nasce aqui, ao montar a lista: o reenvio depois de falha usa o mesmo. */
export function toItems(lines: string[]): PastedTask[] {
  return lines.map((title) => ({ client_id: crypto.randomUUID(), title }));
}

export function countLabel(n: number): string {
  return `${n} ${n === 1 ? "tarefa" : "tarefas"}`;
}

/** "3 tarefas entraram. " antes do motivo da parada; nada quando nenhuma entrou. */
export function enteredPrefix(done: number): string {
  return done ? `${countLabel(done)} ${done === 1 ? "entrou" : "entraram"}. ` : "";
}

/** Título da lista: o total e, havendo linha com erro, quantas ficam de fora (o botão conta só as válidas). */
export function listCount(items: PastedTask[]): string {
  const out = items.filter((item) => lineError(item.title)).length;
  return out ? `${countLabel(items.length)}, ${out} ${out === 1 ? "fica" : "ficam"} de fora` : countLabel(items.length);
}

export function saveLabel(ready: number): string {
  return ready ? `Guardar ${countLabel(ready)}` : "Nenhuma tarefa para guardar";
}

/** No celular, "entrou" quer dizer "chegou ao PC"; aqui as tarefas só ficaram na fila deste celular. */
export function phoneFailure(done: number, left: number): string {
  if (!done) return "Não foi possível guardar neste celular. Tente de novo.";
  const kept = `${countLabel(done)} ${done === 1 ? "ficou guardada" : "ficaram guardadas"} neste celular.`;
  return `${kept} Não foi possível guardar ${left === 1 ? "a outra" : "as outras"}. Tente de novo.`;
}
