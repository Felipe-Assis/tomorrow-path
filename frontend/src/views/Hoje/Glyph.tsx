// Ícones do Hoje copiados de assets/icons/ e do ui-kit.html (i-concluido), 26/10/2026, sem mudança de traço; a casca usa
// app/Icons.tsx, e aqui ficam só os que esta tela usa.
const PATHS = {
  "clima-limpo": '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  "clima-noite": '<path d="M16.5 15.5A6.5 6.5 0 1 1 9 5a5 5 0 0 0 7.5 10.5Z"/><path d="M18 3v4M16 5h4"/>',
  "clima-nublado": '<path d="M7 18h10a4 4 0 0 0 .4-8A6 6 0 0 0 6 11a3.5 3.5 0 0 0 1 7Z"/>',
  "clima-chuva": '<path d="M7 14h10a4 4 0 0 0 .4-8A6 6 0 0 0 6 7a3.5 3.5 0 0 0 1 7ZM8 17l-1 3M12 17l-1 3M16 17l-1 3"/>',
  "clima-neblina": '<path d="M3 9h14M6 13h15M3 17h12M18 17h2"/>',
  acordar: '<circle cx="12" cy="13" r="7"/><path d="M12 9v4l2.5 1.5M5 4 3 6M19 4l2 2"/>',
  lua: '<path d="M19.5 14.5A7.5 7.5 0 1 1 9.5 4.5a6 6 0 0 0 10 10z"/>',
  feito: '<circle cx="12" cy="12" r="8.5"/><path d="m8 12.5 2.8 2.8L16 9.5"/>',
  "sem-registro": '<circle cx="12" cy="12" r="8.5"/>',
  pausa: '<circle cx="12" cy="12" r="9"/><path d="M10 9v6M14 9v6"/>',
  fatura: '<rect x="2" y="5" width="15" height="14" rx="2"/><path d="M2 10h15M6 15h4M22 3v18"/>',
  mais: '<path d="M12 5v14M5 12h14"/>',
  // Sala e meta (WP 3.6): sala-fechada do draft hoje.html; os estados da meta de views/Metas/icons.tsx.
  "sala-fechada": '<path d="M6 20V9a6 6 0 0 1 12 0v11M3 20h18M14 13h.01"/>',
  andamento: '<circle cx="12" cy="12" r="8.5"/><path d="M12 3.5a8.5 8.5 0 0 1 0 17z" fill="currentColor" stroke="none"/>',
  atencao: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5v5.5M12 16.4v.1"/>',
  circulo: '<circle cx="12" cy="12" r="8.5"/>',
  concluido: '<circle cx="12" cy="12" r="8.5"/><path d="m8 12.5 2.8 2.8L16 9.5"/>',
  encerrado: '<circle cx="12" cy="12" r="8.5"/><path d="m9 9 6 6"/>',
  "classe-casa": '<path d="M7 3h10l4 11H3ZM12 14v7M7 21h10"/>',
  "classe-trabalho": '<rect x="3" y="7" width="18" height="14" rx="2"/><path d="M8 7V3h8v4M3 12c5 4 13 4 18 0M12 13v3"/>',
  "classe-pessoal": '<circle cx="12" cy="7" r="4"/><path d="M4 21v-2a8 6 0 0 1 16 0v2"/>',
  "classe-saude": '<path d="M12 21 4 13C-2 6 7-1 12 6c5-7 14 0 8 7Z"/>',
  "classe-estudo": '<path d="m3 21 1-6L16 3a2 2 0 0 1 3 0l2 2a2 2 0 0 1 0 3L9 20ZM13 6l5 5M4 15l5 5"/>',
  "classe-dinheiro": '<path d="M20 8V4H6a3 3 0 0 0 0 6h15v11H6a3 3 0 0 1-3-3V7M21 14h-6v3h6"/>',
  "classe-hobbies": '<path d="M13 13 21 3c-5 0-9 3-11 7ZM13 13c1 6-5 8-10 8 2-2 0-5 3-7 2-1 3-1 4 0"/>',
  "classe-familia": '<circle cx="8" cy="7" r="3"/><circle cx="18" cy="9" r="2"/><path d="M2 21v-3a6 6 0 0 1 12 0v3M17 15a5 5 0 0 1 5 5v1"/>',
} as const;

export type GlyphName = keyof typeof PATHS;

export default function Glyph({ name }: { name: GlyphName }) {
  return <svg className="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false" dangerouslySetInnerHTML={{ __html: PATHS[name] }} />;
}

const AREAS: Record<string, string> = {
  casa: "casa", trabalho: "trabalho", pessoal: "pessoal", saude: "saude", estudo: "estudo",
  dinheiro: "dinheiro", hobbies: "hobbies", familia: "familia",
};

/** Classe da área pelo nome (MASTER: --cat-vida-*); área com outro nome fica sem cor própria. */
export function areaKey(name: string | null | undefined): string | null {
  if (!name) return null;
  const key = name.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().trim();
  return AREAS[key] ?? null;
}

/** Chip na cor e no ícone da área; `label` troca o texto (a volta mostra o nome da tarefa). */
export function AreaChip({ name, label }: { name: string | null; label?: string }) {
  const key = areaKey(name);
  return (
    <span className="cat-chip" data-cat={key ? `vida-${key}` : undefined}>
      {key && <Glyph name={`classe-${key}` as GlyphName} />}{label ?? name}
    </span>
  );
}
