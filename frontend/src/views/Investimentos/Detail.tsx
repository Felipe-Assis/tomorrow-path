import { useEffect, useRef, type ReactNode } from "react";
import Button from "../../components/Button";

/** Uma nova leitura pode tirar da tela o botão que abriu a folha; Atualizar investimentos continua lá. */
export function returnFocus(opener: HTMLElement | null) {
  (opener?.isConnected ? opener : document.getElementById("investments-refresh"))?.focus();
}

export default function Detail({ title, status, children, close }: { title: string; status: string; children: ReactNode; close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  useEffect(() => {
    opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    dialog.current?.showModal();
    heading.current?.focus();
    return () => returnFocus(opener.current);
  }, []);
  return <dialog className="sheet-dialog investments__dialog" ref={dialog} aria-labelledby="investment-detail-title" onClose={close}>
    <section className="sheet">
      <span className="sheet__handle" aria-hidden="true" />
      <h2 id="investment-detail-title" ref={heading} tabIndex={-1}>{title}</h2>
      <p role="status" className="investments__dialog-status">{status}</p>
      {children}
      <div className="sheet__actions"><Button variant="ghost" onClick={() => dialog.current?.close()}>Fechar</Button></div>
    </section>
  </dialog>;
}
