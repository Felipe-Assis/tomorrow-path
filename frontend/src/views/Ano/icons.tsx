// Ícones do Ano copiados dos drafts ano*.html (símbolos do ui-kit e de assets/icons/), 28/10/2026,
// sem mudança de traço. Os nomes são de código; o texto da tela diz a coisa pelo nome.
const PATHS = {
  meses: '<path d="M3 8h18M6 21c0-6 10-6 10-13M17 3h.01"/>',
  dias: '<rect x="3" y="3" width="6" height="6" rx="2"/><rect x="15" y="3" width="6" height="6" rx="2"/><rect x="3" y="15" width="6" height="6" rx="2"/><rect x="15" y="15" width="6" height="6" rx="2"/>',
  dinheiro: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h4"/>',
  prateleira: '<rect x="4" y="4" width="5" height="12" rx="2"/><path d="m14 5 5 10M3 21h18"/>',
  pausa: '<circle cx="12" cy="12" r="9"/><path d="M9 8v8M15 8v8"/>',
  filme: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="m10 8 5 4-5 4Z"/>',
  serie: '<rect x="3" y="6.5" width="18" height="12.5" rx="2"/><path d="m8.5 2.5 3.5 3.5 3.5-3.5"/>',
  curso: '<path d="M2.5 9.5 12 5l9.5 4.5L12 14z"/><path d="M6.5 11.5V16c3 2.5 8 2.5 11 0v-4.5"/>',
  bandeira: '<path d="M6 21V3h13l-3 4 3 4H6"/>',
  parcela: '<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M9 6v12M15 6v12"/>',
  livro: '<path d="M10 21H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11v9M4 17h5M8 3v10m5 5 3 3 6-7"/>',
  jogo: '<path d="M7 6h10c2 0 3 2 3.5 4l1 6a3 3 0 0 1-5 3l-2.5-3h-4l-2.5 3a3 3 0 0 1-5-3l1-6C4 8 5 6 7 6Z"/><path d="M8 10v4M6 12h4M16 10h.01M19 13h.01"/>',
  habito: '<path d="M20 8a8 8 0 0 0-14-2L3 9M3 4v5h5M4 16a8 8 0 0 0 14 2l3-3M16 15h5v5"/>',
  forca: '<path d="M4 20V10M12 20V6M20 20V3M2 20h20"/>',
  gasto: '<circle cx="12" cy="12" r="9"/><path d="M8 12h8"/>',
  agenda: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4M17 3v4M3 10h18"/><rect x="8" y="14" width="8" height="3" rx="1"/>',
  feito: '<path d="m4 12 5 5L20 6"/>',
  habitos: '<path d="M3 10a9 9 0 0 1 18 0M4 16v4M12 16v4M20 16v4"/>',
  fechado: '<rect x="4" y="5" width="16" height="16" rx="2"/><path d="M8 3v4M16 3v4m-8 9 3 3 5-6"/>',
  importado: '<path d="M12 3v10l-4-4M12 13l4-4M3 15v4a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-4"/>',
  circulo: '<circle cx="12" cy="12" r="8.5"/>',
  chevron: '<path d="M9 6l6 6-6 6"/>',
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({ name }: { name: IconName }) {
  return <svg className="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false" dangerouslySetInnerHTML={{ __html: PATHS[name] }} />;
}
