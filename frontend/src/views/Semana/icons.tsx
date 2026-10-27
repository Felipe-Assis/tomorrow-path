// Ícones da Semana copiados do draft semana.html (símbolos do ui-kit e de assets/icons/), 26/10/2026,
// sem mudança de traço. Os de classe vêm do Glyph do Hoje.
const PATHS = {
  concluido: '<circle cx="12" cy="12" r="8.5"/><path d="m8 12.5 2.8 2.8L16 9.5"/>',
  andamento: '<circle cx="12" cy="12" r="8.5"/><path d="M12 3.5a8.5 8.5 0 0 1 0 17z" fill="currentColor" stroke="none"/>',
  circulo: '<circle cx="12" cy="12" r="8.5"/>',
  atencao: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5v5.5M12 16.4v.1"/>',
  pausa: '<circle cx="12" cy="12" r="9"/><path d="M9 8v8M15 8v8"/>',
  forca: '<path d="M4 20V10M12 20V6M20 20V3M2 20h20"/>',
  feito: '<path d="m4 12 5 5L20 6"/>',
  gasto: '<circle cx="12" cy="12" r="9"/><path d="M8 12h8"/>',
  vencimento: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v3M7 7h5"/><circle cx="16" cy="16" r="6"/><path d="M16 13v3l2 1"/>',
  "fatura-fecha": '<rect x="2" y="5" width="15" height="14" rx="2"/><path d="M2 10h15M6 15h4M22 3v18"/>',
  tempo: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({ name }: { name: IconName }) {
  return <svg className="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false" dangerouslySetInnerHTML={{ __html: PATHS[name] }} />;
}
