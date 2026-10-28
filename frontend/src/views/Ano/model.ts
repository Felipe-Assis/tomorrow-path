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

export function topCategories(categories: YearCategory[], size: number) {
  const top = categories.slice(0, size);
  const others = categories.slice(size);
  return { top, rest: { count: others.length, saidas_cents: others.reduce((total, item) => total + item.saidas_cents, 0) } };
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
