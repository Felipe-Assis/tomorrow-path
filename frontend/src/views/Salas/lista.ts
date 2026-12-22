// Limpeza de títulos copiados, para levar ao cadastro em lote do Gaming ou do Reading.
import { clean } from "../../components/QuickCapture/lines";

// Marcadores de editores de texto e notas que a captura rápida não reconhece.
const SYMBOL = /^\s*[•●○■□▪◦‣☑☒]\s*/;
const NUMBER = /^\s*(\d{1,3})[.)][ \t]+\S/;

/** Um título por linha. Repetidos ficam, para a pessoa decidir. */
export function cleanList(text: string): string {
  const rows = text.split(/\r\n|\r|\n/).map(row => row.replace(SYMBOL, "- "));
  const numbered = rows.filter(row => NUMBER.test(row)).map(row => parseInt(row, 10));
  let at = 0;
  return rows.map(row => {
    if (!NUMBER.test(row)) return clean(row);
    // Só é numeração se segue a linha numerada vizinha, ou se as duas são "1.". Senão, pode ser do título: "1. FC Köln".
    const n = numbered[at++];
    const marker = [numbered[at - 2], numbered[at]].some(next => Math.abs(next - n) === 1 || (n === 1 && next === 1));
    return marker ? clean(row) : row.trim();
  }).filter(Boolean).join("\n");
}

export function countTitles(text: string): number {
  return text.split("\n").filter(row => row.trim()).length;
}
