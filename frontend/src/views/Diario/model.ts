// Textos e datas do Diário. Os cálculos vêm prontos da API (core/money/journal.py); aqui só viram frase.
import type { components } from "../../api/types";
import { addDays } from "../Semana/model";
import { capital, monthName, moneyRound, plural, seasonOf, type Season } from "../Ano/model";
import { billName } from "../Mes/Calendario/recurring";

type S = components["schemas"];
export type JournalView = S["JournalView"];
export type JournalWeek = S["JournalWeek"];
export type JournalDay = S["JournalDay"];
export type JournalMonth = S["JournalMonth"];
export type JournalDayView = S["JournalDayView"];
export type Finding = S["JournalFinding"];

/** Sem quebra entre "R$" e o número. */
export const reais = (cents: number) => moneyRound(cents).replace(" ", "\u00a0");

const utc = (date: string) => new Date(`${date}T12:00:00Z`);
const format = (options: Intl.DateTimeFormatOptions) => {
  const formatter = new Intl.DateTimeFormat("pt-BR", { ...options, timeZone: "UTC" });
  return (date: string) => formatter.format(utc(date)).replace(/\./g, "");
};
export const weekdayShort = format({ weekday: "short" });
export const dayLabel = format({ weekday: "long", day: "numeric", month: "long" });
const weekdayLong = format({ weekday: "long" });
const monthShort = format({ month: "short" });
export const dayNumber = (date: string): number => Number(date.slice(8, 10));
export const weekdayName = (date: string) => weekdayLong(date).replace("-feira", "");

/** "16 a 22"; na semana que cruza o mês, "30 nov a 6 dez". */
export function weekTitle(start: string, end: string): string {
  if (start.slice(0, 7) === end.slice(0, 7)) return `${dayNumber(start)} a ${dayNumber(end)}`;
  return `${dayNumber(start)} ${monthShort(start)} a ${dayNumber(end)} ${monthShort(end)}`;
}

/** "16 a 22 de novembro", com o ano quando não é o atual. */
export function rangeText(start: string, end: string, today: string): string {
  const year = end.slice(0, 4) === today.slice(0, 4) ? "" : ` de ${end.slice(0, 4)}`;
  const month = start.slice(0, 7) === end.slice(0, 7) ? ` de ${monthName(end.slice(0, 7))}` : "";
  return `${weekTitle(start, end)}${month}${year}`;
}

export const monthTitle = (month: string, today: string) =>
  `${capital(monthName(month))}${month.slice(0, 4) === today.slice(0, 4) ? "" : ` de ${month.slice(0, 4)}`}`;

/** O mês inteiro pelo nome; em curso, até que dia a conta vai (ela sempre começa no dia 1). */
function monthSpan({ end }: Finding, today: string): string {
  return end.slice(0, 7) === addDays(end, 1).slice(0, 7) ? `até ${dayNumber(end)} de ${monthTitle(end.slice(0, 7), today).toLowerCase()}` : `em ${monthTitle(end.slice(0, 7), today).toLowerCase()}`;
}

const NUMBERS = ["", "uma", "duas", "três", "quatro", "cinco", "seis", "sete", "oito", "nove", "dez"];
const days = (count: number) => `${count === 1 ? "um" : count === 2 ? "dois" : NUMBERS[count] ?? count} ${count === 1 ? "dia" : "dias"}`;

/** "CASA TIJOLO DO VALE" → "Casa Tijolo do Vale". */
export const storeName = (name: string) => billName(name).replace(/ (D[aeo]s?|E) /g, (word) => word.toLowerCase());

const weekdayOf = (finding: Finding) => weekdayName(finding.days[0].date);

export interface FindingText { headline: string; title: string; detail: string; how: string }

export function findingText(finding: Finding, today: string): FindingText {
  const range = rangeText(finding.start, finding.end, today);
  const name = finding.name ?? "";
  const cents = reais(finding.cents);
  const base = reais(finding.base_cents);
  switch (finding.kind) {
    case "semana": {
      const side = finding.percent > 0 ? "acima" : "abaixo";
      const week = weekTitle(finding.start, finding.end);
      return {
        headline: `Semana de ${week}: ${Math.abs(finding.percent)}% ${side} do costume.`,
        title: `Semana de ${week}`,
        detail: `${cents}; o costume é ${base}`,
        how: `Comparamos as compras de ${range} com a mediana de ${finding.of} semanas completas entre as oito anteriores. Só aparece quando a diferença passa de 25%.`,
      };
    }
    case "dia_da_semana": {
      const weekday = capital(weekdayOf(finding));
      return {
        headline: `${weekday} foi o dia mais caro, ${finding.count} de ${finding.of}.`,
        title: weekday,
        detail: `o mais caro em ${finding.count} de ${finding.of} semanas`,
        how: `Olhamos ${finding.of} semanas completas, de ${range}. A mediana desse dia foi ${cents}; a de todos os dias, ${base}.`,
      };
    }
    case "mes_concentrado":
      return {
        headline: `Cinco dias levaram ${finding.percent}% das compras.`,
        title: "Cinco dias",
        detail: `${cents} dos ${base} ${monthSpan(finding, today)}`,
        how: `Somamos os cinco dias mais caros e dividimos pelas compras do período, de ${range}. Só aparece a partir de 40%, com 20 dias de compra.`,
      };
    case "lugar":
      return {
        headline: `${storeName(name)} apareceu em ${days(finding.count)}.`,
        title: storeName(name),
        detail: `em ${finding.count} de ${finding.of} dias, ${cents}`,
        how: `Contamos os dias com compra nesse lugar, de ${range}, pelo nome que veio na fatura ou no extrato. Pix fica de fora.`,
      };
    case "pequenas":
      return {
        headline: `${finding.count} compras pequenas somaram ${cents}.`,
        title: `${finding.count} compras pequenas`,
        detail: `${cents} ${monthSpan(finding, today)}`,
        how: `São as compras abaixo de R$ 30, de ${range}. IOF e compra devolvida em parte ficam de fora.`,
      };
    case "categoria":
      return {
        headline: `${name} subiu ${finding.percent}% em três meses.`,
        title: name,
        detail: `${cents} por mês; antes, ${base}`,
        how: `É a média por mês, de ${range}, contra a dos três meses anteriores. Gasto concentrado num mês só não conta como subida.`,
      };
  }
}

export const HOW_WE_COUNT = "Vale o dia da compra. A parcelada conta uma vez, pelo total; sem o total, calculamos pelas parcelas que já apareceram. Transferências e o que falta revisar ficam de fora.";

export const pendingText = (count: number) => `${count === 1 ? "Falta" : "Faltam"} ${plural(count, "lançamento", "lançamentos")} para revisar.`;

export function factText(fact: NonNullable<JournalWeek["fact"]>, pending: number): string {
  const cents = reais(fact.cents);
  const name = fact.name ?? "";
  switch (fact.kind) {
    case "acima": return `Acima do costume, que é ${cents}.`;
    case "abaixo": return `Abaixo do costume, que é ${cents}.`;
    case "lugar": return `${storeName(name)} apareceu em ${days(fact.count)}.`;
    case "pequenas": return `${capital(NUMBERS[fact.count] ?? String(fact.count))} compras abaixo de R$ 30 somaram ${cents}.`;
    case "habito": return `${name} em ${days(fact.count)}.`;
    case "parcial": return "A importação não cobre a semana toda.";
    case "sem_compras": return "Nenhuma compra.";
    case "maior": return `${pending ? "Maior compra revisada" : "Maior compra"}: ${storeName(name)}, ${cents}.`;
  }
}

const bought = (week: JournalWeek) => week.days.some((day) => day.purchases > 0);

/** Importação inteira e nada para revisar: o total não muda mais. */
const settled = (week: JournalWeek) => week.complete && !week.pending_count;

/** Sem nada revisado e sem essa certeza, "R$ 0" afirmaria o que não se sabe. */
export const weekTotal = (week: JournalWeek): string | null => (bought(week) || week.total_cents || settled(week) ? reais(week.total_cents) : null);
export const weekPartial = (week: JournalWeek): boolean => weekTotal(week) !== null && !settled(week);

/** O achado escolhido; sem ele, um fato da semana mais nova, sem inventar padrão. */
export function headline(view: JournalView, finding: Finding | undefined): string {
  if (finding) return findingText(finding, view.today).headline;
  const spent = view.weeks.filter(bought);
  const week = spent.find((item) => !weekPartial(item)) ?? (view.pending_count ? undefined : spent[0]);
  if (week) return `As compras de ${weekTitle(week.start, week.end)} somaram ${reais(week.total_cents)}.`;
  if (view.pending_count) return pendingText(view.pending_count);
  const stoned = view.months.find((month) => month.stones > 0);
  if (stoned) return `${capital(monthName(stoned.month))} tem ${plural(stoned.stones, "dia encerrado", "dias encerrados")}.`;
  return "Diário";
}

/** Período das semanas abertas, sem passar de hoje. */
export function openRange(view: JournalView): string | null {
  const first = view.weeks.at(-1);
  if (!first) return null;
  const end = view.weeks[0].end;
  return rangeText(first.start, end > view.today ? view.today : end, view.today);
}

/** Fatura antiga não é problema, mas a tela diz até onde os dados vão. */
export function importedUntil(view: JournalView): string | null {
  const until = view.covered_until;
  return until && until < addDays(view.today, -7) ? `importado até ${dayNumber(until)} de ${monthName(until.slice(0, 7))}` : null;
}

export function dayState(day: JournalDay): string {
  const spent = !day.purchases && day.cents < 0 ? `só estorno de ${reais(-day.cents)}`
    : day.state === "compra" ? `${reais(day.cents)} em ${plural(day.purchases, "compra", "compras")}`
    : { revisar: "compras para revisar", sem_compra: "sem compra", sem_dados: "sem dado de compra", futuro: "" }[day.state];
  return day.closed ? `${spent}, dia encerrado` : spent;
}

/** Segunda-feira da semana e o mês em que ela aparece, o da quinta, como na API. */
export function weekOf(date: string): { start: string; month: string } {
  const start = addDays(date, -((utc(date).getUTCDay() + 6) % 7));
  return { start, month: addDays(start, 3).slice(0, 7) };
}

/** O dia que abre ao lado das semanas: o mais novo com compra ou encerrado. */
export const firstDay = (view: JournalView): string | null =>
  view.weeks.flatMap((week) => [...week.days].reverse()).find((day) => day.purchases > 0 || day.closed)?.date ?? null;

/** Trechos fixos: a estrada serpenteia pelos mesmos pontos, sem sortear a cada renderização. */
const WAYPOINTS = [30, 66, 38, 72, 26, 60];
export const roadX = (index: number): number => WAYPOINTS[index % WAYPOINTS.length];

const hourInSaoPaulo = new Intl.DateTimeFormat("en-US", { timeZone: "America/Sao_Paulo", hour: "numeric", hourCycle: "h23" });

/** De noite o andarilho descansa; a hora é a de São Paulo, mesmo com o relógio do PC em outro fuso. */
export function isNight(now: Date): boolean {
  const hour = Number(hourInSaoPaulo.format(now));
  return hour >= 18 || hour < 6;
}

/** Faixa da estação do mês: 390 e 768 são os recortes publicados em public/ilustracoes. */
const ART: Record<Season, string> = { verao: "06-ano-verao", outono: "07-ano-outono", inverno: "08-ano-inverno", primavera: "09-ano-primavera" };

export function seasonArt(month: string): string {
  return `/ilustracoes/${ART[seasonOf(month)]}`;
}
