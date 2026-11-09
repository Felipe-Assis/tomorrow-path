// Navegação da casca (MASTER §5.1). Ordem fixa: períodos, áreas e Ajustes (05 §7). Cada WP
// acrescenta o seu item; a barra inferior do celular só muda com decisão do orquestrador.
import type { IconName } from "./Icons";

export interface NavItem {
  label: string;
  to: string;
  icon: IconName;
  /** Prefixos de rota que marcam o item como atual (subtela marca o pai); o mais longo vence. */
  match: string[];
  /** Tecla de uma só letra (decisão 9): 1 Hoje, 2 Semana, 3 Mês, 4 Ano, 5 Diário. */
  shortcut?: string;
}

export const periods: NavItem[] = [
  { label: "Hoje", to: "/hoje", icon: "i-hoje", match: ["/hoje"], shortcut: "1" },
  { label: "Semana", to: "/semana", icon: "i-semana", match: ["/semana"], shortcut: "2" },
  // Importação → Mês (MASTER §5.1): o prefixo mais longo vence o "/dinheiro" do Dinheiro.
  { label: "Mês", to: "/mes", icon: "i-mes", match: ["/mes", "/dinheiro/importar"], shortcut: "3" },
  // A barra inferior do celular ganhou o Ano por decisão do orquestrador (V-3, draft ano-390.png).
  { label: "Ano", to: "/ano", icon: "i-ano", match: ["/ano"], shortcut: "4" },
  // O Diário fecha os cinco itens que a barra inferior comporta (spec 09/11, W-1).
  { label: "Diário", to: "/diario", icon: "i-diario", match: ["/diario"], shortcut: "5" },
];

export const areas: NavItem[] = [
  { label: "Dinheiro", to: "/dinheiro/contas", icon: "i-dinheiro", match: ["/dinheiro"] },
  { label: "Tempo", to: "/tempo/agenda", icon: "i-tempo", match: ["/tempo"] },
  { label: "Metas", to: "/metas", icon: "i-metas", match: ["/metas"] },
  { label: "Salas", to: "/salas", icon: "i-salas", match: ["/salas", "/listas"] },
];

export const settings: NavItem = { label: "Ajustes", to: "/ajustes", icon: "i-ajustes", match: ["/ajustes"] };

function matchLength(item: NavItem, pathname: string): number {
  const hits = item.match.filter((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
  return Math.max(0, ...hits.map((prefix) => prefix.length));
}

export function isCurrent(item: NavItem, pathname: string): boolean {
  const length = matchLength(item, pathname);
  return length > 0 && [...periods, ...areas, settings].every((other) => matchLength(other, pathname) <= length);
}

export interface KeyPress {
  key: string;
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
  repeat: boolean;
  inField: boolean;
  dialogOpen: boolean;
  /** "Atalho de uma tecla" desligado em Ajustes (:root[data-keys="off"]). */
  keysOff: boolean;
}

/** Destino do atalho de período, ou null quando a tecla não deve agir (MASTER §5.1). */
export function shortcutPath(press: KeyPress, pathname: string): string | null {
  if (press.ctrlKey || press.metaKey || press.altKey || press.repeat || press.inField || press.dialogOpen || press.keysOff) {
    return null;
  }
  const item = periods.find((period) => period.shortcut === press.key);
  if (!item || isCurrent(item, pathname)) return null;
  return item.to;
}
