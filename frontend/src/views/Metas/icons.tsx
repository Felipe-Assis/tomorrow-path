// Ícones das telas de Metas e Salas, copiados de assets/icons/ e dos <symbol> dos drafts metas.html,
// metas-detalhe.html e salas.html em 26/10/2026, sem mudança de traço. Sempre decorativos: o texto
// ao lado diz a coisa (MASTER invariantes 5 e 20).
const PATHS = {
  andamento: '<circle cx="12" cy="12" r="8.5"/><path d="M12 3.5a8.5 8.5 0 0 1 0 17z" fill="currentColor" stroke="none"/>',
  atencao: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5v5.5M12 16.4v.1"/>',
  circulo: '<circle cx="12" cy="12" r="8.5"/>',
  pausa: '<circle cx="12" cy="12" r="9"/><path d="M9 8v8M15 8v8"/>',
  concluido: '<circle cx="12" cy="12" r="8.5"/><path d="m8 12.5 2.8 2.8L16 9.5"/>',
  encerrado: '<circle cx="12" cy="12" r="8.5"/><path d="m9 9 6 6"/>',
  desistir: '<path d="M3 21c4-1 8-4 12-8M19 8v9"/>',
  limite: '<path d="M3 8v8M21 5v14M3 12h13M16 9v6"/>',
  metas: '<path d="M3 21c5-1 9-3 13-8M16 13V3h5l-1.5 2.5L21 8h-5"/>',
  mais: '<path d="M12 5v14M5 12h14"/>',
  salas: '<path d="M6 20V9a6 6 0 0 1 12 0v11M3 20h18"/>',
  seta: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  externo: '<path d="M14 4.5h5.5V10M19.5 4.5 11 13"/><path d="M18 14v4.5a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 4 18.5v-11A1.5 1.5 0 0 1 5.5 6H10"/>',
  recarregar: '<path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3"/><path d="M19.5 4.5v4h-4"/>',
  "sala-aberta": '<path d="M6 20V9a6 6 0 0 1 12 0M3 20h18M18 7v15l-6-2V9l6-2Z"/>',
  "sala-fechada": '<path d="M6 20V9a6 6 0 0 1 12 0v11M3 20h18M14 13h.01"/>',
  "reading-room": '<path d="M12 6C9 4 6 4 3 5v14c3-1 6-1 9 1 3-2 6-2 9-1V5c-3-1-6-1-9 1ZM12 6v14"/>',
  "gaming-room": '<path d="M7 6h10c2 0 3 2 3.5 4l1 6a3 3 0 0 1-5 3l-2.5-3h-4l-2.5 3a3 3 0 0 1-5-3l1-6C4 8 5 6 7 6Z"/><path d="M8 10v4M6 12h4M16 10h.01M19 13h.01"/>',
  filme: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="m10 8 5 4-5 4Z"/>',
  serie: '<rect x="3" y="6.5" width="18" height="12.5" rx="2"/><path d="m8.5 2.5 3.5 3.5 3.5-3.5"/>',
  curso: '<path d="M2.5 9.5 12 5l9.5 4.5L12 14z"/><path d="M6.5 11.5V16c3 2.5 8 2.5 11 0v-4.5"/>',
  feito: '<path d="m4 12 5 5L20 6"/>',
  "vida-casa": '<path d="M7 3h10l4 11H3ZM12 14v7M7 21h10"/>',
  "vida-dinheiro": '<path d="M20 8V4H6a3 3 0 0 0 0 6h15v11H6a3 3 0 0 1-3-3V7M21 14h-6v3h6"/>',
  "vida-estudo": '<path d="m3 21 1-6L16 3a2 2 0 0 1 3 0l2 2a2 2 0 0 1 0 3L9 20ZM13 6l5 5M4 15l5 5"/>',
  "vida-familia": '<circle cx="8" cy="7" r="3"/><circle cx="18" cy="9" r="2"/><path d="M2 21v-3a6 6 0 0 1 12 0v3M17 15a5 5 0 0 1 5 5v1"/>',
  "vida-hobbies": '<path d="M13 13 21 3c-5 0-9 3-11 7ZM13 13c1 6-5 8-10 8 2-2 0-5 3-7 2-1 3-1 4 0"/>',
  "vida-pessoal": '<circle cx="12" cy="7" r="4"/><path d="M4 21v-2a8 6 0 0 1 16 0v2"/>',
  "vida-saude": '<path d="M12 21 4 13C-2 6 7-1 12 6c5-7 14 0 8 7Z"/>',
  "vida-trabalho": '<rect x="3" y="7" width="18" height="14" rx="2"/><path d="M8 7V3h8v4M3 12c5 4 13 4 18 0M12 13v3"/>',
} as const;

export type GoalIconName = keyof typeof PATHS;

export function GoalIcon({ name }: { name: GoalIconName }) {
  return <svg className="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false" dangerouslySetInnerHTML={{ __html: PATHS[name] }} />;
}

/** Ícone da área da vida; área de nome livre usa o ícone de Metas. */
export function areaIcon(slug: string | null): GoalIconName {
  return slug && slug in PATHS ? (slug as GoalIconName) : "metas";
}
