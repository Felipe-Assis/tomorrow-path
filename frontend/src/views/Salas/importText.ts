// Textos da importação de CSV nas listas de filmes e séries (X-8; voz e tom §4 e §6): número +
// substantivo no plural certo, sem zeros soltos, com o site de origem.
import type { components } from "../../api/types";

type Preview = components["schemas"]["ListImportPreview"];
type Result = components["schemas"]["ListImportResult"];
type Domain = "filme" | "serie";

const SITES = { letterboxd: "Letterboxd", imdb: "IMDb", trakt: "Trakt" } as const;
// Concordância: "filme novo", "série nova"; "filme importado", "série importada".
const WORDS = {
  filme: { one: "filme", many: "filmes", ending: "o" },
  serie: { one: "série", many: "séries", ending: "a" },
} as const;

export function previewText(domain: Domain, preview: Preview): string {
  const word = WORDS[domain];
  const site = SITES[preview.source];
  const parts: string[] = [];
  if (preview.new > 0) {
    parts.push(`${preview.new} ${preview.new === 1 ? word.one : word.many} nov${word.ending}${preview.new === 1 ? "" : "s"} do ${site}.`);
  } else if (preview.existing > 0) {
    parts.push(`Nenhum ${word.one} nov${word.ending} do ${site}.`);
  } else {
    parts.push(`Nenhum ${word.one} neste arquivo do ${site}.`);
  }
  if (preview.existing > 0) parts.push(`${preview.existing} já ${preview.existing === 1 ? "estava" : "estavam"} na lista.`);
  if (preview.ignored > 0) {
    parts.push(`${preview.ignored} ${preview.ignored === 1 ? "linha de outro tipo ficou" : "linhas de outro tipo ficaram"} de fora.`);
  }
  return parts.join(" ");
}

export function doneText(domain: Domain, result: Result): string {
  if (result.created === 0) return "Nada novo para importar.";
  const word = WORDS[domain];
  const many = result.created !== 1;
  return `${result.created} ${many ? word.many : word.one} importad${word.ending}${many ? "s" : ""} do ${SITES[result.source]}.`;
}

const ERRORS: Record<string, string> = {
  list_layout_unknown: "Esse arquivo não parece um export do Letterboxd, do IMDb ou do Trakt. Use o CSV da watchlist, do diário ou das avaliações.",
  list_too_large: "O arquivo passa de 5.000 linhas. Divida em partes e importe uma de cada vez.",
  list_encoding: "O arquivo não está em UTF-8. Exporte de novo pelo site.",
  list_csv_invalid: "O arquivo tem linhas quebradas. Exporte de novo pelo site.",
  upload_too_large: "O arquivo passa do tamanho permitido. Divida em partes e importe uma de cada vez.",
  upload_empty: "O arquivo está vazio. Escolha o CSV exportado pelo site.",
  // Desfazer recusado de propósito (409): nada foi apagado, e a pessoa sabe o que fazer.
  item_linked: "Um item desta importação está ligado a uma meta. Remova o vínculo na meta e desfaça de novo. Os itens continuam na lista.",
};

// Recusa do servidor (4xx) acontece antes de gravar ou apagar: o resultado é certo. Sem resposta ou
// com erro do servidor, só a prévia garante que nada mudou. A importação grava tudo ou nada, e
// desfazer de novo só apaga o mesmo lote, então o texto manda conferir e repetir sem medo.
const REFUSED = {
  preview: "Não foi possível ler o arquivo. Nada foi gravado.",
  import: "O servidor recusou a importação. Nada foi gravado.",
  undo: "O servidor recusou desfazer a importação. Os itens continuam na lista.",
} as const;
const UNKNOWN = {
  preview: "Não foi possível ler o arquivo. Nada foi gravado.",
  import: "Não foi possível confirmar a importação. Ela pode já ter entrado, confira a lista. Importar de novo não repete o que já veio do mesmo site.",
  undo: "Não foi possível confirmar se a importação foi desfeita. Confira a lista ou tente de novo. Desfazer de novo não apaga nada além desta importação.",
} as const;

export function importErrorText(code: string | undefined, step: keyof typeof UNKNOWN = "preview", status = 0): string {
  if (code && ERRORS[code]) return ERRORS[code];
  return status >= 400 && status < 500 ? REFUSED[step] : UNKNOWN[step];
}
