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
