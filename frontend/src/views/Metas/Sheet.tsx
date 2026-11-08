// Folha das telas de Metas e Salas (MASTER §5.3, invariantes 16 e 17): <dialog> nativo, foco no
// título ao abrir, Esc fecha e o foco volta para quem abriu. Mesmo comportamento do HabitDialog.
import { useEffect, useId, useRef, type FormEvent, type ReactNode } from "react";

export interface SheetProps {
  open: boolean;
  title: string;
  onClose: () => void;
  onSubmit?: (event: FormEvent<HTMLFormElement>) => void;
  /** Para quem devolver o foco se quem abriu sumiu da tela. */
  fallbackFocus?: () => HTMLElement | null;
  /** Gravando: Esc não fecha e o envio não repete. `closedby="none"` segura também o segundo Esc,
   *  que o Chromium entrega sem poder cancelar; quem usa a folha ainda confere a sessão na resposta. */
  busy?: boolean;
  children: ReactNode;
}

export default function Sheet({ open, title, onClose, onSubmit, fallbackFocus, busy, children }: SheetProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const opener = useRef<Element | null>(null);
  const id = useId();

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (open && !element.open) {
      opener.current = document.activeElement;
      element.showModal();
      heading.current?.focus();
    } else if (!open && element.open) {
      element.close();
    }
  }, [open]);

  function handleClose() {
    onClose();
    const back = opener.current;
    const target = back instanceof HTMLElement && back.isConnected ? back : fallbackFocus?.();
    // O React pode tirar quem abriu da tela no mesmo ciclo; o foco vai depois da renderização.
    requestAnimationFrame(() => {
      // O navegador já pode ter devolvido o foco, e a pessoa seguido para outro controle.
      const active = document.activeElement;
      if (active && active !== document.body && !dialog.current?.contains(active)) return;
      (target?.isConnected ? target : fallbackFocus?.())?.focus();
    });
  }

  return (
    <dialog ref={dialog} className="sheet-dialog goal-sheet" aria-labelledby={`${id}-t`} onClose={handleClose}
      closedby={busy ? "none" : undefined} onCancel={(event) => { if (busy) event.preventDefault(); }}>
      <form className="sheet" noValidate aria-busy={busy || undefined} onSubmit={(event) => { event.preventDefault(); if (!busy) onSubmit?.(event); }}>
        <span className="sheet__handle" aria-hidden="true" />
        <h2 className="sheet__title" id={`${id}-t`} ref={heading} tabIndex={-1}>{title}</h2>
        {children}
      </form>
    </dialog>
  );
}

/** "Cancelar" com `aria-disabled` continua focável, mas não fecha enquanto grava. */
export function closeSheet(event: { currentTarget: Element }) {
  if (event.currentTarget.getAttribute("aria-disabled") === "true") return;
  event.currentTarget.closest("dialog")?.close();
}
