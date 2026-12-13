// Folha de categorias do Ano: marcas por mês, selos, manchete e geometria do terreno. Sem I/O.
import { ledgerSearch } from "../Dinheiro/model";
import { capital, ddmm, joinAnd, monthName, moneyRound, monthsTotals, NO_CATEGORY, plural, type YearCategory, type YearMonth, type YearView } from "./model";

const TOP_ROWS = 8;
/** Com menos meses, nada pode ser chamado de repetido. */
const MIN_MONTHS = 3;
/** A compra de um mês só vai para a manchete quando foi ao menos um quinto das saídas daquele mês. */
const PEAK_SHARE = 0.2;

type Detail = YearView["details"][number];
export type MarkKind = "gasto" | "parcela" | "devolvido" | "vazio" | "sem_dado" | "futuro";
export interface Mark { month: string; kind: MarkKind; cents: number }
export interface Seal { kind: "todo_mes" | "parcelado" | "alguns"; text: string }
export interface RhythmRow {
  id: number | null;
  name: string;
  total: number;
  marks: Mark[];
  /** Meses com gasto e a média só deles. */
  active: string[];
  average: number;
  seal: Seal | null;
  places: Detail["places"];
}
export interface Rhythm { rows: RhythmRow[]; others: RhythmRow[]; months: number; total: number; everyMonth: RhythmRow[] }

/** Mês sem importação ou sem os gastos não é mês sem gasto: fica fora dos selos e da sobra. */
const isCounted = (month: YearMonth) => month.saidas_cents !== null && month.spending === "registrado";

/** Tem saída a mostrar. O mês sem os gastos pode ter só um estorno, que entra no total do ano. */
export const hasSpending = (month: YearMonth) => isCounted(month) || !!month.saidas_cents;

/** O que dizer no lugar da sobra. Sem entrada, não há renda parecendo sobra, e nada a avisar. */
export function missingText(month: YearMonth, today: string): string | null {
  if (month.spending === "a_revisar") return "Gastos por revisar";
  if (month.spending === "registrado" || !month.entradas_cents) return null;
  return month.month === today.slice(0, 7) ? "Nenhum gasto ainda" : "Faltam os gastos do mês";
}

/** Meses cujos valores não entram na sobra do ano. */
export const leftOut = (view: YearView) =>
  view.months.filter((month) => month.spending !== "registrado" && (month.entradas_cents || month.saidas_cents)).map((month) => month.month);

function rowOf(view: YearView, item: YearCategory, base: YearMonth[]): RhythmRow {
  const detail = view.details.find((each) => each.category_id === item.category_id);
  const marks = view.months.map((month): Mark => {
    const cents = month.categories.find((each) => each.category_id === item.category_id)?.saidas_cents ?? 0;
    let kind: MarkKind = "vazio";
    if (month.state === "futuro") kind = "futuro";
    else if (cents < 0) kind = "devolvido";
    else if (cents > 0) kind = detail?.installment_months.includes(month.month) ? "parcela" : "gasto";
    else if (!isCounted(month)) kind = "sem_dado";
    return { month: month.month, kind, cents };
  });
  const spent = marks.filter((mark) => mark.cents > 0);
  const current = view.today.slice(0, 7);
  // O mês em andamento ainda pode receber o gasto: a falta dele não tira o "todo mês".
  const every = item.category_id !== null && spent.length >= MIN_MONTHS
    && base.every((month) => month.month === current || spent.some((mark) => mark.month === month.month));
  let seal: Seal | null = null;
  if (base.length >= MIN_MONTHS && spent.length) {
    if (detail?.mostly_installments) seal = { kind: "parcelado", text: `parcelas em ${spent.length} de ${base.length} meses` };
    else if (every) seal = { kind: "todo_mes", text: "todo mês" };
    else seal = { kind: "alguns", text: `${spent.length} de ${base.length} meses` };
  }
  return {
    id: item.category_id, name: item.name ?? NO_CATEGORY, total: item.saidas_cents, marks, seal,
    active: spent.map((mark) => mark.month),
    average: spent.length ? Math.round(spent.reduce((sum, mark) => sum + mark.cents, 0) / spent.length) : 0,
    places: detail?.places ?? [],
  };
}

export function rhythm(view: YearView): Rhythm {
  const base = view.months.filter(isCounted);
  const all = view.categories.map((item) => rowOf(view, item, base));
  const named = all.filter((row) => row.id !== null);
  return {
    // "A identificar" entra depois das oito e não ocupa o lugar de nenhuma.
    rows: [...named.slice(0, TOP_ROWS), ...all.filter((row) => row.id === null)],
    others: named.slice(TOP_ROWS),
    months: base.length,
    total: monthsTotals(view).saidas,
    everyMonth: named.filter((row) => row.seal?.kind === "todo_mes"),
  };
}

export function averageText(row: RhythmRow): string {
  if (!row.active.length) return "no ano";
  if (row.active.length === 1) return `só em ${monthName(row.active[0])}`;
  return `média ${moneyRound(row.average)} em ${row.active.length} meses`;
}

/** Altura da marca em px. A raiz mantém visível o gasto pequeno ao lado de um muito maior. */
export const markHeight = (cents: number, max: number) => Math.round(4 + 34 * Math.sqrt(Math.max(0, cents) / Math.max(1, max)));

export function sheetHeadline(view: YearView): string {
  if (view.through === null) return `${view.year} ainda não começou.`;
  if (!monthsTotals(view).counted) return `Nenhum lançamento em ${view.year} ainda.`;
  const { rows, others, everyMonth, months, total } = rhythm(view);
  if (!months || total <= 0) return `Nenhuma saída revisada em ${view.year} ainda.`;
  const named = [...rows, ...others].filter((row) => row.id !== null && row.total > 0);
  const peak = months >= MIN_MONTHS ? named.find((row) => {
    if (row.active.length !== 1 || row.seal?.kind === "parcelado") return false;
    const month = view.months.find((item) => item.month === row.active[0])!;
    // Com devoluções, o mês pode terminar sem saída: aí não há de que ser a maior parte.
    return month.saidas_cents! > 0 && row.total >= month.saidas_cents! * PEAK_SHARE;
  }) : undefined;
  // Uma categoria arquivada pode ter o nome da que a substituiu.
  const every = everyMonth.find((row) => row.name !== peak?.name);
  if (peak && every) return `${peak.name} pesou em ${monthName(peak.active[0])}; ${every.name}, todo mês.`;
  if (peak) return `${peak.name} pesou em ${monthName(peak.active[0])}.`;
  if (every) return `${every.name} aparece todo mês.`;
  if (!named.length) return `Os gastos de ${view.year} ainda não têm categoria.`;
  return `${named[0].name} foi o maior gasto de ${view.year}${view.days_left > 0 ? " até agora" : ""}.`;
}

export function sheetSubline(view: YearView): [string, string | null][] {
  const { everyMonth, months, total } = rhythm(view);
  if (!months || total <= 0) return [];
  const repeated = everyMonth.reduce((sum, row) => sum + row.total, 0);
  // Uma categoria negativa encolhe o total, que deixa de conter a parte: não há o que comparar.
  if (!everyMonth.length || view.categories.some((item) => item.saidas_cents < 0)) return [[moneyRound(total), `saíram em ${plural(months, "mês", "meses")}.`]];
  return [[moneyRound(repeated), `dos ${moneyRound(total)} foram em categorias de todo mês.`]];
}

/** Texto e valor alternados: as posições ímpares são os valores em destaque. */
export function installmentsText(item: NonNullable<YearView["installments"]>): string[] {
  const now = monthName(item.month);
  const value = moneyRound(item.amount_cents);
  const inMonth = (month: string) => `em ${monthName(month)}${month.slice(0, 4) === item.month.slice(0, 4) ? "" : ` de ${month.slice(0, 4)}`}`;
  const { drop_month: drop, drop_cents: less, rise_month: rise } = item;
  if (rise) {
    const up = ["As parcelas sobem de ", value, ` em ${now} para `, moneyRound(item.rise_cents!)];
    if (!drop) return [...up, ` ${inMonth(rise)}.`];
    if (!less) return [...up, ` ${inMonth(rise)} e acabam ${inMonth(drop)}.`];
    return [...up, ` ${inMonth(rise)} e caem para `, moneyRound(less), ` ${inMonth(drop)}.`];
  }
  if (!drop) return ["As parcelas somam ", value, ` em ${now}.`];
  if (!less) return ["As parcelas somam ", value, ` em ${now} e acabam ${inMonth(drop)}.`];
  return ["As parcelas caem de ", value, ` em ${now} para `, moneyRound(less), ` ${inMonth(drop)}.`];
}

export function balance(month: YearMonth): { label: string; cents: number } | null {
  if (month.sobra_cents === null) return null;
  const open = month.state === "importado" || month.state === "revisado" ? "até agora, " : "";
  if (month.sobra_cents === 0) return { label: `${open}entrou o mesmo que saiu`, cents: 0 };
  return { label: `${open}${month.sobra_cents > 0 ? "sobrou" : "faltou"}`, cents: Math.abs(month.sobra_cents) };
}

/** "Sobraram R$ X no ano, sem contar março": mês sem os gastos não entra na sobra. */
export function yearBalance(view: YearView): string | null {
  const { sobra, balanced } = monthsTotals(view);
  if (!balanced) return null;
  const out = leftOut(view).map(monthName);
  const what = sobra === 0 ? "Entrou o mesmo que saiu" : `${sobra > 0 ? "Sobraram" : "Faltaram"} ${moneyRound(Math.abs(sobra))}`;
  return `${what} no ano${out.length ? `, sem contar ${joinAnd(out)}` : ""}`;
}

// --- terreno ----------------------------------------------------------------------------------

export const TERRAIN = { width: 1200, height: 230, top: 70 };
const COLUMN = TERRAIN.width / 12;

/** O maior valor do ano, de saída ou de entrada: a escala do terreno e das faixas dos meses. */
export function terrainMax(view: YearView): number {
  return Math.max(1, ...view.months.flatMap((month) => [hasSpending(month) ? month.saidas_cents! : 0, month.entradas_cents ?? 0]));
}

function yearFraction(iso: string): number {
  const year = Number(iso.slice(0, 4));
  const start = Date.UTC(year, 0, 1);
  const day = Date.UTC(year, Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10)), 12);
  return (day - start) / (Date.UTC(year + 1, 0, 1) - start);
}

export interface Terrain {
  ground: string;
  line: string;
  income: string;
  /** Região acima das entradas, para recortar o trecho que passou delas. */
  above: string;
  /** Altura do terreno em cada mês; nulo quando não há gasto registrado. */
  y: (number | null)[];
  today: number | null;
  peak: number;
  over: string[];
}

export function terrain(view: YearView): Terrain {
  const { width, height, top } = TERRAIN;
  const max = terrainMax(view);
  const y = (cents: number) => Math.round((height - (Math.max(0, cents) / max) * (height - top)) * 10) / 10;
  const out = view.months.map((month) => (hasSpending(month) ? y(month.saidas_cents!) : null));
  const income = view.months.map((month) => (month.entradas_cents ? y(month.entradas_cents) : null));
  const last = view.months.reduce((index, month, i) => (month.state !== "futuro" ? i : index), -1);
  const today = view.through && view.days_left > 0 ? yearFraction(view.through) * width : null;
  // O terreno termina em hoje, mas nunca antes do meio do mês, onde fica o valor dele.
  const end = (i: number) => (i === last && today !== null ? Math.max(COLUMN * (i + 0.5), today) : COLUMN * (i + 1));
  // Mês sem dado interrompe a linha: ligar os vizinhos inventaria um valor.
  const runs = (known: (i: number) => boolean) => view.months.reduce<number[][]>((found, _, i) => {
    if (!known(i)) return found;
    if (found.at(-1)?.at(-1) === i - 1) found.at(-1)!.push(i);
    else found.push([i]);
    return found;
  }, []);
  const curve = (values: (number | null)[], run: number[]) => {
    const steps = run.map((i, n) => {
      const x = COLUMN * (i + 0.5);
      return n === 0 ? `M${COLUMN * i} ${values[i]} L${x} ${values[i]}` : `C${COLUMN * i} ${values[i - 1]} ${COLUMN * i} ${values[i]} ${x} ${values[i]}`;
    });
    return `${steps.join(" ")} L${end(run.at(-1)!)} ${values[run.at(-1)!]}`;
  };
  const close = (path: string, run: number[], edge: number) => `${path} L${end(run.at(-1)!)} ${edge} L${COLUMN * run[0]} ${edge} Z`;
  const spent = runs((i) => out[i] !== null);
  const both = runs((i) => out[i] !== null && income[i] !== null);
  const highest = Math.min(...out.filter((value): value is number => value !== null), height);
  return {
    line: spent.map((run) => curve(out, run)).join(" "),
    ground: spent.map((run) => close(curve(out, run), run, height)).join(" "),
    income: runs((i) => income[i] !== null).map((run) => curve(income, run)).join(" "),
    above: both.map((run) => close(curve(income, run), run, 0)).join(" "),
    y: out,
    today,
    peak: highest < height ? out.indexOf(highest) : -1,
    over: view.months.filter((month) => month.entradas_cents && hasSpending(month) && month.saidas_cents! > month.entradas_cents).map((month) => month.month),
  };
}

export const settledIn = (view: YearView, month: string) => view.events.filter((event) => event.kind === "ultima_parcela" && event.month === month).length;

export function terrainText(view: YearView, over: string[]): string {
  const passed = over.length ? ` Saiu mais do que entrou em ${joinAnd(over.map(monthName))}.` : "";
  const until = view.through && view.days_left > 0 ? `, até ${ddmm(view.through)}` : "";
  return `Saídas e entradas de cada mês de ${view.year}${until}.${passed} Os valores estão em Ver em tabela.`;
}

/** Só os revisados, que são os que entram nas somas. Lançamentos não filtra por falta de categoria. */
export const ledgerLink = (month: string, categoryId: number | null) =>
  `/dinheiro/lancamentos?${ledgerSearch({ month, state: "revisados", accountId: null, categoryId })}`;
export const monthTitle = (month: string) => capital(monthName(month));
