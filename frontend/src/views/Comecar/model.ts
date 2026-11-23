// Começar (R-2): regras puras do primeiro uso, dos passos até o primeiro fechamento e da carga de
// rotina por planilha. A tela e o shell só leem estes resultados.
import type { components } from "../../api/types";
import { monthLabel, parseMonth } from "../../app/month";
import { plural, shiftMonth } from "../Dinheiro/model";

type S = components["schemas"];
export type RoutinePreview = S["RoutinePreview"];
export type SheetPreview = S["SheetPreview"];
export type PreviewRow = S["PreviewRow"];
export type RoutineResult = S["RoutineImportResult"];
export type RoutineBatch = S["RoutineBatch"];

/** O que o shell lê para decidir se a abertura vai para /comecar. A janela do dia fica de fora de
 *  propósito: ela é só o primeiro toque, e sair do Começar por causa dela largaria a pessoa no Hoje
 *  sem contas nem dados. */
export interface FirstUseSignals { accounts: number; transactions: number; tasks: number; habits: number; goals: number }

export const isFirstUse = (signals: FirstUseSignals) => Object.values(signals).every((count) => count === 0);

type DayWindow = Record<string, { wake: string; bed: string }>;

/** As três janelas prontas do primeiro toque; a hora cheia sem zero à esquerda cabe no botão do celular. */
export const DAY_WINDOWS = [7, 8, 9].map((start) => ({
  wake: `${String(start).padStart(2, "0")}:00`,
  bed: `${start + 10}:00`,
  text: `${start}–${start + 10}`,
}));

export function weekWindow(wake: string, bed: string): DayWindow {
  return Object.fromEntries(Array.from({ length: 7 }, (_, day) => [String(day), { wake, bed }]));
}

/** "08:00–18:00" quando todos os dias são iguais; null sem janela (voz §4: intervalo de horas). */
export function dayWindowText(window: DayWindow): string | null {
  const days = Object.values(window);
  if (!days.length) return null;
  const [first] = days;
  return days.every((day) => day.wake === first.wake && day.bed === first.bed) ? `${first.wake}–${first.bed}` : "Horários por dia";
}

export interface StartFacts {
  /** Mês atual, "AAAA-MM". */
  month: string;
  /** Janela do dia em texto curto; null enquanto não foi definida. */
  dayWindow: string | null;
  accounts: number;
  previousTransactions: number;
  currentTransactions: number;
  /** Competência mais antiga entre os lançamentos ativos, quando é anterior ao mês atual. */
  history: string | null;
  tasks: number;
  habits: number;
  goals: number;
  /** Mês fechado mais recente entre o anterior e o atual, ou null. */
  closed: string | null;
}

export type StepAction = { label: string; to: string } | { label: string; capture: true };

export interface StartStep {
  id: "dia" | "contas" | "historico" | "mes" | "rotina" | "fechamento";
  title: string;
  text: string;
  done: boolean;
  state: string;
  actions: StepAction[];
}

const name = (month: string) => monthLabel(parseMonth(month)!).name;
const full = (month: string) => monthLabel(parseMonth(month)!).full;
const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

function listed(parts: string[]): string {
  return parts.length > 1 ? `${parts.slice(0, -1).join(", ")} e ${parts.at(-1)}` : parts[0];
}

function transactionsState(month: string, count: number): string {
  return count ? `${capital(name(month))} tem ${plural(count, "lançamento", "lançamentos")}.` : `${capital(name(month))} ainda não tem lançamentos.`;
}

export function startSteps(facts: StartFacts): StartStep[] {
  const { month } = facts;
  const previous = shiftMonth(month, -1);
  const routine = [
    facts.tasks && plural(facts.tasks, "tarefa", "tarefas"),
    facts.habits && plural(facts.habits, "hábito", "hábitos"),
    facts.goals && plural(facts.goals, "meta", "metas"),
  ].filter((part): part is string => Boolean(part));
  const importing = `/mes/${month}/importacao`;
  const ledger = (target: string) => ({ label: `Ver os lançamentos de ${name(target)}`, to: `/dinheiro/lancamentos?mes=${target}` });
  // No começo do mês o atual ainda está vazio: o primeiro fechamento possível é o do mês anterior.
  const closing = !facts.currentTransactions && facts.previousTransactions ? previous : month;
  return [
    {
      // Os botões da janela ficam no próprio passo (Comecar/index.tsx); o passo não leva a outra tela.
      id: "dia", title: "Seu dia", done: facts.dayWindow !== null, text: "",
      state: facts.dayWindow ?? "Sem horário ainda.",
      actions: facts.dayWindow ? [{ label: "Mudar o horário", to: "/ajustes/horarios" }] : [],
    },
    {
      id: "contas", title: "Cadastrar as contas", done: facts.accounts > 0,
      text: "O saldo e a data de abertura de cada uma.",
      state: facts.accounts ? `${plural(facts.accounts, "conta cadastrada", "contas cadastradas")}.` : "Nenhuma conta ainda.",
      actions: [{ label: facts.accounts ? "Ver as contas" : "Cadastrar as contas", to: "/dinheiro/contas" }],
    },
    {
      id: "historico", title: "Trazer o histórico", done: facts.history !== null,
      text: "Planilha antiga ou extratos. Os últimos 12 meses bastam.",
      state: facts.history ? `Lançamentos desde ${full(facts.history)}.` : `Nenhum lançamento antes de ${name(month)}.`,
      actions: [facts.history ? ledger(facts.previousTransactions ? previous : facts.history) : { label: "Importar o histórico", to: importing }],
    },
    {
      id: "mes", title: "Importar o mês atual", done: facts.currentTransactions > 0,
      text: "Extrato, fatura ou à mão.",
      state: transactionsState(month, facts.currentTransactions),
      actions: [facts.currentTransactions ? ledger(month) : { label: "Importar extrato ou fatura", to: importing }],
    },
    {
      id: "rotina", title: "Carregar a rotina", done: routine.length > 0,
      text: "Por planilha, ou colando uma lista no Anotar.",
      state: routine.length ? `${listed(routine)}.` : "Nenhuma tarefa, hábito ou meta ainda.",
      actions: [{ label: "Carregar a planilha", to: "/comecar/rotina" }, { label: "Colar uma lista de tarefas", capture: true }],
    },
    {
      id: "fechamento", title: "Fechar o mês", done: facts.closed !== null,
      text: `Revisar os lançamentos de ${name(closing)} e fechar o mês no Fechamento.`,
      state: facts.closed ? `${capital(name(facts.closed))} fechado.` : "Nenhum mês fechado ainda.",
      actions: [{ label: "Ir para o fechamento", to: `/mes/${closing}/fechamento` }],
    },
  ];
}

/** A manchete diz o estado: o mês fechado, o próximo passo ou o primeiro gesto, a janela do dia
 *  ("caminho" fica só na marca). */
export function startHeadline(steps: StartStep[]): string {
  if (steps.find((step) => step.id === "fechamento")?.done) return "O primeiro mês está fechado.";
  const next = steps.find((step) => !step.done);
  if (!next || next.id === "dia") return "Comece pelo seu dia.";
  return `O próximo passo é ${next.title.charAt(0).toLowerCase()}${next.title.slice(1)}.`;
}

// --- carga de rotina --------------------------------------------------------------------------

export const SHEETS = [["tarefas", "Tarefas"], ["habitos", "Hábitos"], ["metas", "Metas"]] as const;

export const ROW_STATUS: Record<PreviewRow["status"], string> = { ok: "Nova", ja_existe: "Já existe", erro: "Com erro" };

export function sheetSummary(sheet: SheetPreview): string {
  const parts = [
    sheet.ok && plural(sheet.ok, "nova", "novas"),
    sheet.ja_existe && `${sheet.ja_existe} ${sheet.ja_existe === 1 ? "já existe" : "já existem"}`,
    sheet.erro && `${sheet.erro} com erro`,
  ].filter(Boolean);
  return parts.length ? parts.join(" · ") : "Nenhuma linha";
}

const newCount = (preview: RoutinePreview) => SHEETS.reduce((total, [key]) => total + preview[key].ok, 0);

export const canLoad = (preview: RoutinePreview) => preview.erros === 0 && newCount(preview) > 0;

export function previewHeadline(preview: RoutinePreview): string {
  if (preview.erros) return `${plural(preview.erros, "linha", "linhas")} da planilha ${preview.erros === 1 ? "tem" : "têm"} erro.`;
  const ready = newCount(preview);
  if (ready) return `${plural(ready, "linha pronta", "linhas prontas")} para carregar.`;
  return SHEETS.some(([key]) => preview[key].ja_existe) ? "Tudo da planilha já está no TomorrowPath." : "A planilha não tem linhas para carregar.";
}

export function rowError(row: PreviewRow): string {
  if (!row.error) return "";
  const { field, message } = row.error;
  return message.startsWith(field) ? message : `${field}: ${message}`;
}

function routineParts(counts: { tarefas: number; habitos: number; metas: number; areas: number }): string[] {
  return [
    counts.tarefas && plural(counts.tarefas, "tarefa", "tarefas"),
    counts.habitos && plural(counts.habitos, "hábito", "hábitos"),
    counts.metas && plural(counts.metas, "meta", "metas"),
    counts.areas && plural(counts.areas, "área nova", "áreas novas"),
  ].filter((part): part is string => Boolean(part));
}

export function loadedHeadline(result: RoutineResult): string {
  const total = result.tarefas + result.habitos + result.metas;
  return `${plural(total, "item carregado", "itens carregados")} da planilha.`;
}

export function loadedParts(result: RoutineResult): string {
  const parts = routineParts(result);
  if (result.ja_existiam) parts.push(`${result.ja_existiam} ${result.ja_existiam === 1 ? "já existia" : "já existiam"}`);
  return parts.join(" · ");
}

export const batchLine = (batch: RoutineBatch) => routineParts(batch).join(" · ");

/** O 409 lote_alterado traz a contagem no texto da API; a tela reescreve no plural certo. */
export function undoConflict(message: string): string {
  const count = /^(\d+) item\(ns\)/.exec(message);
  if (!count) return message;
  const changed = Number(count[1]);
  return `${changed === 1 ? "1 item mudou" : `${changed} itens mudaram`} depois da carga. Nada foi apagado.`;
}
