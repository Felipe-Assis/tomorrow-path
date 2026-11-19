// Mesmo formato do resto do app: "R$ 1.234,50" e o menos U+2212. Sem centavos, só na escala do mapa de calor.
export { money } from "../../Dinheiro/model";
export { moneyRound } from "../../Ano/model";
export const civilDate = (value: string) => new Date(`${value}T12:00:00-03:00`);
export const dayLabel = (value: string) => new Intl.DateTimeFormat("pt-BR", { weekday: "long", day: "numeric", month: "long", timeZone: "America/Sao_Paulo" }).format(civilDate(value));
export const shortDate = (value: string) => `${value.slice(8, 10)}/${value.slice(5, 7)}`;
