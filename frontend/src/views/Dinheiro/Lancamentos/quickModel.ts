import type { Transaction } from "../model";

export function quickEligible(item: Transaction): boolean {
  return item.review_state === "pendente" && !item.voided_at && item.kind !== "transferencia"
    && !item.reversal_of_id && !item.iof_of_id;
}

export function groupsFor(items: Transaction[]) {
  const groups = new Map<string, { key: string; description: string; items: Transaction[] }>();
  for (const item of items) {
    let description = item.description_normalized.trim()
      .replace(/\s+\(PARCELA\s+\d{1,3}\s+DE\s+\d{1,3}\)$/i, "")
      .replace(/\s+PARC(?:ELA)?\.?[\s.:]*\d{1,3}\s*\/\s*\d{1,3}$/i, "");
    if (item.installment_id !== null) description = description.replace(/\s+\d{1,3}\s*\/\s*\d{1,3}$/, "");
    description = description.trim() || item.description_normalized;
    const key = JSON.stringify([item.account_id, item.kind, description]);
    if (!groups.has(key)) groups.set(key, { key, description, items: [] });
    groups.get(key)!.items.push(item);
  }
  return [...groups.values()];
}
