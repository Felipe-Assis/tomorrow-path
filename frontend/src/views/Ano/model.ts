// Regras de texto e de número do Ano (F-43; narrativa §3.9; V§6 6.3 e 6.4; DD "Ano, dinheiro e
// investimentos"). Sem I/O: testado em tests/ano.test.ts com os números fictícios dos drafts.
import type { components } from "../../api/types";
import { monthLabel, parseMonth } from "../../app/month";

type S = components["schemas"];
export type YearView = S["YearView"];
export type YearMonth = S["YearMonth"];
export type YearDay = S["YearDay"];
export type YearCategory = S["YearCategory"];
export type YearEvent = S["YearEvent"];
export type Visao = "meses" | "dias" | "dinheiro" | "prateleira";
export type Layer = "gastos" | "agenda" | "feito" | "habitos" | "tudo";
export type Season = "verao" | "outono" | "inverno" | "primavera";

export const VISOES: { key: Visao; label: string }[] = [
  { key: "meses", label: "Meses" }, { key: "dias", label: "Dias" },
  { key: "dinheiro", label: "Dinheiro" }, { key: "prateleira", label: "Prateleira" },
];

/** R$ sem centavos: nos números grandes do Ano os centavos podem cair (voz 6.3). */
export function moneyRound(cents: number): string {
  const reais = Math.round(Math.abs(cents) / 100);
  return `${cents < 0 ? "−" : ""}R$ ${reais.toLocaleString("pt-BR")}`;
}

export const plural = (count: number, one: string, many: string) => `${count.toLocaleString("pt-BR")} ${count === 1 ? one : many}`;
export const ddmm = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
export const monthName = (month: string) => monthLabel(parseMonth(month)!).name;
export const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** Estações do Rio de Janeiro pelo mês (verão de dezembro a fevereiro). */
export function seasonOf(month: string): Season {
  const number = Number(month.slice(5, 7));
  if (number === 12 || number <= 2) return "verao";
  if (number <= 5) return "outono";
  return number <= 8 ? "inverno" : "primavera";
}

export const SEASON_NAMES: Record<Season, string> = { verao: "verão", outono: "outono", inverno: "inverno", primavera: "primavera" };

function measure(view: YearView, room: "reading" | "gaming", key: string): number | null {
  const found = view.rooms.find((item) => item.room === room)?.payload?.year.measures.find((item) => item.key === key);
  return found && found.value !== null && found.quality !== "unknown" ? Number(found.value) : null;
}

const ROOM_STATES: Partial<Record<YearView["rooms"][number]["state"], string>> = {
  closed: "sala fechada", incompatible: "versão incompatível", error: "sala com erro", reader_not_found: "leitor não encontrado",
};

/** Números de uma sala que não respondeu agora vêm do cache: a tela diz o estado e a última consulta (04 §3.6; GC §8). */
export function roomSource(view: YearView, room: "reading" | "gaming"): string | null {
  const summary = view.rooms.find((item) => item.room === room);
  if (!summary?.payload) return null;
  const state = ROOM_STATES[summary.state] ?? (summary.stale ? "dados antigos" : null);
  if (!state) return null;
  return summary.last_consultation ? `${state}, ${summary.last_consultation}` : state;
}

export function shelfCounts(view: YearView) {
  const events = view.events;
  return {
    books: measure(view, "reading", "books_finished"),
    pages: measure(view, "reading", "pages_read"),
    games: measure(view, "gaming", "games_finished"),
    playMinutes: measure(view, "gaming", "play_minutes"),
    films: events.filter((event) => event.kind === "item_lista" && event.domain === "filme").length,
    goals: events.filter((event) => event.kind === "meta_concluida").length,
    installments: events.filter((event) => event.kind === "ultima_parcela").length,
  };
}

export function monthsTotals(view: YearView) {
  const counted = view.months.filter((month) => month.sobra_cents !== null);
  const sum = (key: "entradas_cents" | "saidas_cents" | "sobra_cents") => counted.reduce((total, month) => total + (month[key] ?? 0), 0);
  const sobra = sum("sobra_cents");
  return {
    entradas: sum("entradas_cents"), saidas: sum("saidas_cents"), sobra,
    closed: view.months.filter((month) => month.state === "fechado").length,
    counted: counted.length,
    average: counted.length ? Math.round(sobra / counted.length) : 0,
  };
}

const isTaxes = (item: YearCategory) => item.name?.trim().toLocaleLowerCase("pt-BR") === "impostos";

/** As três maiores e Impostos, quando houve imposto no ano, para ele não sumir em "Outras" (DD; A3 da
 *  revisão v4; aprovado pelo orquestrador). Sem Impostos, a quarta maior. As categorias vêm em ordem. */
export function moneyHighlights(categories: YearCategory[]) {
  const top = categories.slice(0, 3);
  const taxes = categories.find(isTaxes);
  top.push(...(taxes && !top.includes(taxes) ? [taxes] : categories.slice(3, 4)));
  const others = categories.filter((item) => !top.includes(item));
  return { top, rest: { count: others.length, saidas_cents: others.reduce((total, item) => total + item.saidas_cents, 0) } };
}

export interface MoneyStacks {
  top: YearCategory[];
  rest: { count: number; saidas_cents: number };
  /** values: um valor por destaque, na ordem de top, e Outras por último. */
  months: { month: string; total: number; values: number[] }[];
}

export function moneyStacks(view: YearView): MoneyStacks {
  const { top, rest } = moneyHighlights(view.categories);
  const months = view.months.filter((month) => month.saidas_cents !== null).map((month) => {
    const values = top.map((item) => month.categories.find((each) => each.category_id === item.category_id)?.saidas_cents ?? 0);
    const others = month.categories.filter((each) => !top.some((item) => item.category_id === each.category_id))
      .reduce((total, each) => total + each.saidas_cents, 0);
    return { month: month.month, total: month.saidas_cents!, values: [...values, others] };
  });
  return { top, rest, months };
}

const abbr = (month: string) => monthName(month).slice(0, 3);

/** Nome de cada área no fim do gráfico; quem não aparece todo mês leva o período ("Impostos, jan a mar"). */
export function areaLabels({ top, rest, months }: MoneyStacks): string[] {
  const names = [...top.map((item) => item.name ?? "Sem categoria"), rest.count === 1 ? "Outra 1" : `Outras ${rest.count}`];
  return names.map((name, layer) => {
    const active = months.filter((month) => month.values[layer] > 0);
    if (!active.length || active.length === months.length) return name;
    const [first, last] = [active[0].month, active.at(-1)!.month];
    return first === last ? `${name}, em ${abbr(first)}` : `${name}, ${abbr(first)} a ${abbr(last)}`;
  });
}

function joinAnd(items: string[]): string {
  return items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} e ${items.at(-1)}`;
}

const thousands = (cents: number) => cents >= 1_000_000 ? `R$ ${Math.round(cents / 100_000).toLocaleString("pt-BR")} mil` : moneyRound(cents);

/** Dias que já terminaram (hoje ainda está começando), com e sem saída (DD: 296 e 34 em 24/10). */
export function dayCounts(view: YearView) {
  const before = view.days.filter((day) => day.saidas_cents !== null && day.date !== view.today);
  return {
    total: before.length,
    without: before.filter((day) => day.saidas_cents === 0).length,
    with: before.filter((day) => (day.saidas_cents ?? 0) > 0).length,
  };
}

export function headline(view: YearView, visao: Visao): string {
  if (view.through === null) return `${view.year} ainda não começou.`;
  const left = view.days_left > 0 ? plural(view.days_left, "dia", "dias") : null;
  if (visao === "dias") {
    if (view.fixed_day) return `Todo dia ${view.fixed_day.day} saem ${moneyRound(view.fixed_day.amount_cents)} de contas fixas.`;
    return `${plural(dayCounts(view).with, "dia", "dias")} com saída em ${view.year}.`;
  }
  if (visao === "dinheiro") {
    const [top] = view.categories;
    const { saidas } = monthsTotals(view);
    if (!top) return `Nenhuma saída revisada em ${view.year} ainda.`;
    return `${top.name ?? "Sem categoria"} levou ${moneyRound(top.saidas_cents)} dos ${thousands(saidas)} que saíram.`;
  }
  if (visao === "prateleira") {
    const counts = shelfCounts(view);
    const parts = [
      counts.books ? plural(counts.books, "livro", "livros") : null,
      counts.films ? plural(counts.films, "filme", "filmes") : null,
      counts.games ? plural(counts.games, "jogo", "jogos") : null,
    ].filter((part): part is string => part !== null);
    return parts.length ? `Já são ${joinAnd(parts)}.` : `A prateleira de ${view.year} ainda está vazia.`;
  }
  const books = shelfCounts(view).books;
  const parts = [
    books !== null ? `${plural(books, "livro lido", "livros lidos")}` : null,
    view.saved_cents !== null && view.saved_cents > 0 ? `${moneyRound(view.saved_cents)} guardados` : null,
  ].filter((part): part is string => part !== null);
  if (!parts.length) return left ? `Faltam ${left} para o fim de ${view.year}.` : `${view.year} terminou.`;
  return `${parts.join(" e ")} em ${view.year}.${left ? ` Faltam ${left}.` : ""}`;
}

/** Pares [texto, número em destaque] do subtítulo, separados por " · " na tela. */
export function subline(view: YearView, visao: Visao, behind: string[] = []): [string, string | null][] {
  if (view.through === null) return [];
  if (visao === "dias") {
    const counts = dayCounts(view);
    const result: [string, string | null][] = [[String(counts.total), "dias até hoje"], [String(counts.without), "sem saída"]];
    if (view.largest_outflow) result.push([`${view.largest_outflow.description} em ${ddmm(view.largest_outflow.on)},`, moneyRound(view.largest_outflow.amount_cents)]);
    return result;
  }
  if (visao === "dinheiro") {
    const result: [string, string | null][] = [["Entradas", moneyRound(monthsTotals(view).entradas)]];
    if (view.saved_cents !== null) result.push([`Guardado em ${view.year}`, moneyRound(view.saved_cents)]);
    const taxes = view.categories.find(isTaxes);
    if (taxes) result.push([taxes.name!, moneyRound(taxes.saidas_cents)]);
    return result;
  }
  if (visao === "prateleira") {
    return view.events.flatMap((event): [string, null][] => {
      if (event.kind === "ultima_parcela") return [[`${event.title}, última parcela`, null]];
      if (event.kind === "meta_concluida") return [[`${event.title}, meta concluída`, null]];
      if (event.kind === "habito_pausado") return [[`${event.title} em pausa`, null]];
      return [];
    });
  }
  const { counted, sobra } = monthsTotals(view);
  const result: [string, string | null][] = counted ? [["Sobra do ano", moneyRound(sobra)]] : [];
  return [...result, ...behind.map((title): [string, null] => [`${title} atrás do ritmo`, null])];
}

const SHELF_NAMES: [(event: YearEvent) => boolean, string, string][] = [
  [(event) => event.kind === "item_lista" && event.domain === "filme", "filme visto", "filmes vistos"],
  [(event) => event.kind === "item_lista" && event.domain === "serie", "série vista", "séries vistas"],
  [(event) => event.kind === "item_lista" && event.domain === "curso", "curso feito", "cursos feitos"],
  [(event) => event.kind === "ultima_parcela", "compra quitada", "compras quitadas"],
  [(event) => event.kind === "meta_concluida", "meta concluída", "metas concluídas"],
  [(event) => event.kind === "habito_pausado", "hábito pausado", "hábitos pausados"],
];

/** Linha de um mês da estante, pelo nome da coisa (voz 6.1 e 6.2): "1 filme visto · 1 meta concluída". */
export function shelfMonthLine(events: YearEvent[]): string {
  const parts = SHELF_NAMES.flatMap(([match, one, many]) => {
    const count = events.filter(match).length;
    return count ? [plural(count, one, many)] : [];
  });
  return parts.join(" · ") || "nada com data";
}

const GASTOS = [10_000, 25_000, 50_000, 100_000];

/** Nível 0 a 5 da célula; nulo nos dias que ainda não chegaram (DD "Ano › Dias"). */
export function dayLevel(day: YearDay, layer: Layer): number | null {
  if (day.saidas_cents === null) return null;
  const gastos = day.saidas_cents <= 0 ? 0 : 1 + GASTOS.filter((cut) => day.saidas_cents! >= cut).length;
  const feito = Math.min(5, day.done_count ?? 0);
  const habitos = Math.min(5, day.habit_count ?? 0);
  if (layer === "gastos") return gastos;
  if (layer === "feito") return feito;
  if (layer === "habitos") return habitos;
  if (layer === "agenda") return null;
  // Sem a agenda (decisão 47), a média usa só as três camadas com dado.
  return Math.round((gastos + feito + habitos) / 3);
}

export interface Step { title: string; meta: string; label: string; to: string }

/** O mês aberto mais antigo do ano leva ao fechamento; com tudo fechado, não há cartão. */
export function nextStep(view: YearView): Step | null {
  const open = view.months.find((month) => ["importado", "revisado"].includes(month.state));
  if (!open) return null;
  const name = monthName(open.month);
  const to = `/mes/${open.month}/fechamento`;
  if (open.state === "revisado") {
    return { title: `${capital(name)} está revisado.`, meta: `Fechar ${name} grava os números do mês.`, label: `Fechar ${name}`, to };
  }
  if (open.pending_count > 0) {
    const one = open.pending_count === 1;
    return {
      title: `${capital(name)} está importado, com ${plural(open.pending_count, "lançamento", "lançamentos")} para revisar.`,
      meta: `Fechar ${name} deixa o ano em dia.`,
      label: one ? "Revisar o lançamento" : `Revisar os ${open.pending_count} lançamentos`,
      to,
    };
  }
  return { title: `${capital(name)} está importado e sem pendências.`, meta: `Fechar ${name} deixa o ano em dia.`, label: `Revisar e fechar ${name}`, to };
}

export function monthStateText(month: YearMonth): string {
  if (month.state === "fechado") return "Mês fechado";
  if (month.state === "revisado") return "Revisado";
  if (month.state === "importado") return month.pending_count ? `Importado, ${month.pending_count} para revisar` : "Importado";
  if (month.state === "futuro") return "ainda não chegou";
  return "sem lançamentos";
}

export function kicker(view: YearView): { long: string; short: string } {
  if (view.through === null) return { long: `${view.year}`, short: `${view.year}` };
  const end = view.through;
  const long = `1º de janeiro a ${Number(end.slice(8, 10))} de ${monthName(end.slice(0, 7))} de ${view.year}`;
  return { long, short: `1º/01 a ${ddmm(end)}` };
}
