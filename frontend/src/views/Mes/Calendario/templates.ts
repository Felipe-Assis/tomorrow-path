import type { components } from "../../../api/types";

type Category = components["schemas"]["CategoryOut"];

/** Modelos de conta que não vence todo mês. O app não sabe a data oficial: ela muda a cada ano
 *  e, no IPVA, pelo final da placa. A pessoa informa o dia e o valor. */
export const billTemplates = {
  ipva: { name: "IPVA", category: "Transporte", installments: 3 },
  iptu: { name: "IPTU", category: "Moradia", installments: 10 },
} as const;

export type TemplateId = keyof typeof billTemplates;

/** Só sugere a categoria que já existe com o nome exato; o modelo nunca cria categoria. */
export function templateCategory(id: TemplateId, categories: Category[]): Category | undefined {
  return categories.find((item) => item.name === billTemplates[id].category && item.type === "despesa" && !item.archived_at);
}

/** Campos do POST: sem modelo a conta repete todo mês; cota única é um mês só. */
export function scheduleFor(id: TemplateId | null, installments: boolean, firstMonth: string): { first_month?: string; months_count?: number } {
  return id ? { first_month: firstMonth, months_count: installments ? billTemplates[id].installments : 1 } : {};
}

/** Do mês aberto, 11 para trás e 12 para a frente: cabe a parcela já paga e o imposto do ano que vem. */
export function firstMonthOptions(open: string): string[] {
  return Array.from({ length: 24 }, (_, index) => fromSerial(serial(open) - 11 + index))
    .filter((month) => month >= "0002-01" && month <= "9998-12");
}

const serial = (month: string) => Number(month.slice(0, 4)) * 12 + Number(month.slice(5)) - 1;
const fromSerial = (value: number) => `${String(Math.floor(value / 12)).padStart(4, "0")}-${String(value % 12 + 1).padStart(2, "0")}`;

/** Conta recém-criada que não vence no mês aberto: o mês do próximo vencimento, para o aviso.
 *  `null` quando ela já aparece na tela. Segue a regra do servidor (`bill_occurs`). */
export function firstDueElsewhere(open: string, today: string, schedule: { first_month?: string; months_count?: number }): string | null {
  if (!schedule.first_month || !schedule.months_count) return open >= today ? null : today;
  const offset = serial(open) - serial(schedule.first_month);
  if (offset < 0) return schedule.first_month;
  if (offset % 12 < schedule.months_count) return null;
  return fromSerial(serial(schedule.first_month) + 12 * (Math.floor(offset / 12) + 1));
}
