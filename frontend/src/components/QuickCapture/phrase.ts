// Leitor da frase de Anotar: acha dia, prazo e duração em português, só com cálculo local. Função pura:
// recebe o dia de hoje e nunca olha o relógio. Tudo o que ele acha é sugestão: o texto não muda e nada
// entra sem um toque. Na dúvida sobre ser mesmo um dia, não sugere.
import { addDays, mondayOf } from "../../views/Semana/model";

export interface Suggestion {
  kind: "day" | "due";
  date: string;
  /** O trecho reconhecido, inteiro: se ele mudar de qualquer forma, a sugestão é outra. */
  key: string;
  /** O mesmo trecho, como a pessoa escreveu. */
  text: string;
}
export interface MinutesPiece { key: string; text: string; minutes: number }
export interface Reading {
  suggestions: Suggestion[];
  minutes: MinutesPiece | null;
  /** "todo dia 5": a captura guarda uma tarefa só, e a pessoa precisa saber. */
  repeats: string | null;
}

const WEEKDAYS: Record<string, number> = { domingo: 0, segunda: 1, terca: 2, quarta: 3, quinta: 4, sexta: 5, sabado: 6 };
/** Sem "ter" e "dom", que são palavras comuns. */
const SHORT: Record<string, number> = { seg: 1, qua: 3, qui: 4, sex: 5, sab: 6 };
const MONTHS = ["janeiro", "fevereiro", "marco", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const NUMBERS: Record<string, number> = { um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7 };
const START = "(?<=^|[\\s,;(])";
const END = "(?=$|[\\s,;:.!?)])";
const NAMES = Object.keys(WEEKDAYS).join("|");

/** "até" também diz quanto algo dura ("férias até dia 5"): só é prazo depois de um destes. */
const DELIVERS = /(?<!\S)(?:pagar|quitar|entregar|enviar|mandar|devolver|fazer|terminar|concluir|finalizar|resolver|assinar|responder|renovar|declarar|comprar|preencher|protocolar|publicar|marcar|confirmar|cancelar|reservar|pedir)\s/;
/** Com isto em volta, a palavra não é um dia a escolher: limite, nome de rua, ordem, dia que já foi. */
const NOT_AFTER = /(?<!\S)(?:(?:antes|depois|alem|fora|longe|vespera|partir|semana|mes|final|fim|inicio|comeco)\s+d[aeo]|desde|apos|(?<!pa?ra\s)n?[ao]|(?:ultim|outr|n?aquel|algum|nenhum|qualquer)[aeo]?|\d+\s+e)\s+$/;
const NOT_BEFORE = /^\s+(?:d[aeo]s?\s+(?!manha|tarde|noite|madrugada)|\d+(?![\dh:]|\s*(?:h|min))|(?:que|uteis|via|parte|parcela|mao|vez|etapa|temporada|fase|opcao|dose|chamada|camada|edicao|avenida|guerra|versao|tentativa|rodada|aula|prova|pessoa|metade|serie|sinfonia|ordem|santa|negra|gorda|passad[ao]|retrasad[ao])(?!\w))/;
const STREET = /(?<!\S)(?:rua|avenida|av|praca|travessa|rodovia|ponte|n[ao])\s+\d{1,2}\s+de\s+[a-z]+$/;
const NEXT_PERIOD = /(?:mes|semana)\s+que\s+vem|proxim[ao]\s+(?:mes|semana)/;
const REPEATS = new RegExp(`${START}(?:(?:tod[ao]s?(?:\\s+[ao]s)?|cada)\\s+(?:dias?(?:\\s+\\d{1,2})?|semanas?|mes(?:es)?|anos?|manhas?|tardes?|noites?|(?:${NAMES}|dom|seg|ter|qua|qui|sex|sab)s?(?:-feiras?)?)`
  + `|a\\s+cada\\s+\\S+\\s+(?:horas|dias|semanas|meses|anos)|(?:as|aos)\\s+(?:${NAMES})s(?:-feiras)?|diariamente|semanalmente|mensalmente|anualmente)${END}`);

/** Sem acento e minúsculo, com o mesmo comprimento: as posições valem no texto original. */
function fold(text: string): string {
  return Array.from({ length: text.length }, (_, i) => {
    const plain = text[i].normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    return plain.length === 1 ? plain : text[i];
  }).join("");
}

function civil(year: number, month: number, day: number): string | null {
  const value = new Date(Date.UTC(year, month - 1, day, 12));
  return value.getUTCMonth() === (month + 11) % 12 && value.getUTCDate() === day ? value.toISOString().slice(0, 10) : null;
}
/** A primeira data que existe e não passou. */
const upcoming = (today: string, dates: (string | null)[]) => dates.filter((date) => date && date >= today).slice(0, 1) as string[];

/** Sem ano, a próxima vez que a data existir; oito anos alcançam o 29/02. */
function monthDay(today: string, day: number, month: number, year?: string): string[] {
  const first = Number(today.slice(0, 4));
  return upcoming(today, year ? [civil(Number(year) + (year.length === 2 ? 2000 : 0), month, day)] : Array.from({ length: 9 }, (_, i) => civil(first + i, month, day)));
}
function monthly(today: string, day: number, skip = 0): string[] {
  const [year, month] = today.split("-").map(Number);
  return upcoming(today, (skip ? [1] : [0, 1, 2]).map((i) => civil(year, month + i, day)));
}
/** Duas datas quando a frase tem dois sentidos: "segunda" dita numa segunda, "próxima terça". */
function weekday(today: string, index: number, next: boolean): string[] {
  const away = (index - new Date(`${today}T12:00:00Z`).getUTCDay() + 7) % 7;
  const near = addDays(today, away), far = addDays(today, away + 7);
  if (away === 0) return next ? [far] : [near, far];
  return next ? [near, far] : [near];
}

type Groups = (string | undefined)[];
/** "sábado, 7/11": quem manda é a data. */
const WITH_NAME = `(?:(?:n[ao]\\s+)?(?:${NAMES})(?:-feira)?,?\\s+)?`;
const RULES: [string, (groups: Groups, today: string) => string[]][] = [
  ["depois\\s+de\\s+amanha", (_, today) => [addDays(today, 2)]],
  ["hoje", (_, today) => [today]],
  ["amanha", (_, today) => [addDays(today, 1)]],
  [`(?:daqui\\s+a|em)\\s+(\\d{1,3}|${Object.keys(NUMBERS).join("|")})\\s+(dias?|semanas?)`, ([amount, unit], today) =>
    [addDays(today, (NUMBERS[amount!] ?? Number(amount)) * (unit!.startsWith("s") ? 7 : 1))]],
  // Número/número também é parcela, apartamento ou medida: só é data com ano ou com um sinal antes.
  [`${WITH_NAME}(\\d{1,2})/(\\d{1,2})/(\\d{4}|\\d{2})`, ([day, month, year], today) => monthDay(today, Number(day), Number(month), year)],
  [`(?:${WITH_NAME}(?:em|no|(?:no\\s+)?dia)|(?:${NAMES})(?:-feira)?,?)\\s+(\\d{1,2})/(\\d{1,2})`, ([day, month], today) => monthDay(today, Number(day), Number(month))],
  [`${WITH_NAME}(?:em\\s+|(?:no\\s+)?dia\\s+)?(\\d{1,2})[oº]?\\s+de\\s+(${MONTHS.join("|")})(?:\\s+de\\s+(\\d{4}))?`, ([day, month, year], today) =>
    monthDay(today, Number(day), MONTHS.indexOf(month!) + 1, year)],
  [`${WITH_NAME}(?:no\\s+)?dia\\s+(\\d{1,2})[oº]?(\\s+d[oe]\\s+(?:proximo\\s+mes|mes\\s+que\\s+vem))?`, ([day, next], today) => monthly(today, Number(day), next ? 1 : 0)],
  [`(?:n[ao]\\s+)?(${NAMES})(?:-feira|\\s+feira)?\\s+da\\s+(?:proxima\\s+semana|semana\\s+que\\s+vem)`, ([name], today) =>
    [addDays(mondayOf(today), 7 + (WEEKDAYS[name!] + 6) % 7)]],
  // "nesta segunda" não deixa dúvida de qual é.
  [`(?:(n[ao]|n?est[ae]|n?ess[ae])\\s+)?(proxim[ao]\\s+)?(${NAMES})(?:-feira|\\s+feira)?(\\s+que\\s+vem)?`, ([lead, next, name, coming], today) =>
    weekday(today, WEEKDAYS[name!], !!next || !!coming).slice(0, lead && lead.length > 2 && !next && !coming ? 1 : 2)],
  [`(?:n[ao]\\s+)?(${Object.keys(SHORT).join("|")})(?=[,.!]|$|\\s+(?:as\\s+)?\\d{1,2}(?:h|:)|\\s+(?:de|a)\\s+(?:manha|tarde|noite))`, ([name], today) => weekday(today, SHORT[name!], false)],
];
const compile = (source: string) => new RegExp(`${START}(?:${source})${END}`, "g");
const PATTERNS = [
  // "até 30/10": a palavra do prazo já é o sinal de data.
  ...[...RULES.map(([source, read]) => [`(?:${source})`, read] as const), ["(\\d{1,2})/(\\d{1,2})", ([day, month]: Groups, today: string) => monthDay(today, Number(day), Number(month))] as const]
    .map(([source, read]) => [compile(`(?:ate|prazo:?|vence|vencimento:?)\\s+(?:[ao]\\s+)?${source}`), read, true] as const),
  ...RULES.map(([source, read]) => [compile(source), read, false] as const),
];

const MINUTES: [RegExp, (groups: Groups) => number][] = [
  [compile("(?:por|durante)\\s+(\\d{1,2})\\s*h(?:oras?)?\\s*(\\d{2})?(?:\\s*min)?"), ([hours, rest]) => Number(hours) * 60 + Number(rest ?? 0)],
  [compile("(?:(?:por|durante)\\s+)?(\\d{1,3})\\s*min(?:utos?)?(?!\\s+(?:antes|depois))"), ([minutes]) => Number(minutes)],
  [compile("(?:(?:por|durante)\\s+)?meia\\s+hora"), () => 30],
  // A partir de 5, "15 horas" é hora do relógio.
  [compile("(?:(?:por|durante)\\s+)?(uma|duas|tres|quatro|[1-4])\\s+horas?(\\s+e\\s+meia)?(?!\\s+d[ae]\\s+(?:manha|tarde|noite))"), ([hours, half]) => (NUMBERS[hours!] ?? Number(hours)) * 60 + (half ? 30 : 0)],
];
export function readMinutes(text: string): MinutesPiece | null {
  const plain = fold(text);
  for (const [pattern, value] of MINUTES) {
    for (const match of plain.matchAll(pattern)) {
      const end = match.index + match[0].length, minutes = value(match.slice(1));
      if (minutes > 0 && !/(?<!\S)(?:em|de|d[ao]|a|as|ate|cada|daqui)\s+$/.test(plain.slice(0, match.index)) && !/^\s+(?:d[aeo]s?|e|ou)\s/.test(plain.slice(end)))
        return { key: match[0], text: text.slice(match.index, end), minutes };
    }
  }
  return null;
}

export function readPhrase(text: string, today: string): Reading {
  const plain = fold(text), found: Suggestion[] = [];
  let rest = plain;
  for (const [pattern, read, until] of PATTERNS) {
    for (const match of rest.matchAll(pattern)) {
      const start = match.index, end = start + match[0].length, before = plain.slice(0, start);
      // Reconhecida, a expressão sai da conta mesmo quando não vale: um pedaço dela não vira outro dia.
      rest = rest.slice(0, start) + "#".repeat(end - start) + rest.slice(end);
      if (NOT_AFTER.test(before) || NOT_BEFORE.test(plain.slice(end)) || STREET.test(plain.slice(0, end))) continue;
      const kind = until && (!match[0].startsWith("ate") || DELIVERS.test(before)) ? "due" : "day";
      for (const date of read(match.slice(1), today)) {
        if (!found.some((item) => item.kind === kind && item.date === date)) found.push({ kind, date, key: `${kind}:${match[0]}`, text: text.slice(start, end) });
      }
    }
  }
  const repeats = REPEATS.exec(plain);
  // Repetição, "semana que vem" solta ou três dias na frase: não há um dia a sugerir.
  const unclear = repeats || NEXT_PERIOD.test(rest) || new Set(found.map((item) => item.key)).size > 2;
  return { suggestions: unclear ? [] : found, minutes: readMinutes(text), repeats: repeats && text.slice(repeats.index, repeats.index + repeats[0].length) };
}
