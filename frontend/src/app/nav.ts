// Navegação da casca (MASTER §5.1). Ordem fixa: períodos, áreas e Ajustes (05 §7). Cada WP
// acrescenta o seu item; a barra inferior do celular só muda com decisão do orquestrador.
import type { IconName } from "./Icons";

export interface NavItem {
  label: string;
  to: string;
  icon: IconName;
  /** Prefixos de rota que marcam o item como atual (subtela marca o pai). */
  match: string[];
  /** Tecla de uma só letra (decisão 9): 1 Hoje, 2 Semana, 3 Mês; o 4 chega com o Ano (V-3). */
  shortcut?: string;
}

export const periods: NavItem[] = [
  { label: "Hoje", to: "/hoje", icon: "i-hoje", match: ["/hoje"], shortcut: "1" },
  { label: "Semana", to: "/semana", icon: "i-semana", match: ["/semana"], shortcut: "2" },
  { label: "Mês", to: "/mes", icon: "i-mes", match: ["/mes"], shortcut: "3" },
];

export const areas: NavItem[] = [
  { label: "Dinheiro", to: "/dinheiro/contas", icon: "i-dinheiro", match: ["/dinheiro"] },
  { label: "Tempo", to: "/tempo/agenda", icon: "i-tempo", match: ["/tempo"] },
  { label: "Metas", to: "/metas", icon: "i-metas", match: ["/metas", "/listas"] },
  { label: "Salas", to: "/salas", icon: "i-salas", match: ["/salas"] },
];

export const settings: NavItem = { label: "Ajustes", to: "/ajustes", icon: "i-ajustes", match: ["/ajustes"] };

export function isCurrent(item: NavItem, pathname: string): boolean {
  return item.match.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

export interface KeyPress {
  key: string;
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
  repeat: boolean;
  inField: boolean;
  dialogOpen: boolean;
}

/** Destino do atalho de período, ou null quando a tecla não deve agir (MASTER §5.1). */
export function shortcutPath(press: KeyPress, pathname: string): string | null {
  if (press.ctrlKey || press.metaKey || press.altKey || press.repeat || press.inField || press.dialogOpen) return null;
  const item = periods.find((period) => period.shortcut === press.key);
  if (!item || isCurrent(item, pathname)) return null;
  return item.to;
}
