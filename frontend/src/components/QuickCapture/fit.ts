import type { components } from "../../api/types";
import { formatMinutes } from "../../views/Tempo/Tarefas/format";

/**
 * "Cabe?" antes de guardar (H-02). `saldo` é a Sobra do Hoje (capacity.saldo_min: livre menos a
 * margem e o já planejado); `minutes` é a soma das durações a guardar. Null quando não há conta.
 * O "sobra"/"sobram" segue a manchete do Hoje: "sobra 1 h 05", "sobram 2 h".
 */
export function fitLine(saldo: number | null | undefined, minutes: number): { fits: boolean; text: string } | null {
  if (saldo == null || minutes <= 0) return null;
  const left = saldo - minutes;
  if (left < 0) return { fits: false, text: `Passa ${formatMinutes(-left)}.` };
  if (left === 0) return { fits: true, text: "Cabe: não sobra tempo." };
  const verb = left === 1 || (left >= 60 && left < 120) ? "sobra" : "sobram";
  return { fits: true, text: `Cabe: ${verb} ${formatMinutes(left)}.` };
}

type Capacity = Pick<NonNullable<components["schemas"]["TodayView"]["capacity"]>, "livre_min" | "margem_pct" | "capacidade_min" | "planejado_min" | "saldo_min" | "tarefas_sem_estimativa">;

/** A conta por trás de "Cabe" e "Passa", com os mesmos números do "Como calculamos" do Hoje. */
export function fitReason(capacity: Capacity, minutes: number): string {
  const { livre_min, margem_pct, capacidade_min, planejado_min, saldo_min, tarefas_sem_estimativa: loose } = capacity;
  const left = saldo_min < 0 ? `já passava ${formatMinutes(-saldo_min)}` : formatMinutes(saldo_min);
  const out = !loose ? "" : loose === 1 ? " 1 tarefa sem estimativa ficou fora da conta." : ` ${loose} tarefas sem estimativa ficaram fora da conta.`;
  return `${formatMinutes(livre_min)} sem compromisso hoje, menos a margem de ${margem_pct}% (${formatMinutes(livre_min - capacidade_min)}) e ${formatMinutes(planejado_min)} em tarefas: ${left}. Aqui entram mais ${formatMinutes(minutes)}.${out}`;
}

/** Noutro dia a captura só conta o que já está nele: a sobra com margem é do Hoje. */
export function dayLine(day: { planned_count: number; planned_min: number }, name: string): string {
  if (!day.planned_count) return `Nada planejado em ${name}.`;
  const time = day.planned_min ? ` (${formatMinutes(day.planned_min)})` : "";
  return `Já há ${day.planned_count} ${day.planned_count === 1 ? "tarefa" : "tarefas"} em ${name}${time}.`;
}
