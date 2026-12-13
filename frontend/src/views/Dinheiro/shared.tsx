// Peças comuns às telas de Dinheiro: navegação entre elas, estados de carga e a folha de edição.
import { useEffect, useId, useRef, type ReactNode } from "react";
import { NavLink } from "react-router-dom";
import type { UseQueryResult } from "@tanstack/react-query";
import { Icon, type IconName } from "../../app/Icons";
import Button from "../../components/Button";
import ErrorState from "../../components/ErrorState";
import "./Dinheiro.css";

const pages = [
  ["contas", "Contas"], ["lancamentos", "Lançamentos"], ["recorrentes", "O que se repete"], ["categorias", "Categorias"], ["regras", "Regras"],
  ["limites", "Limites"], ["transferencias", "Transferências"], ["investimentos", "Investimentos"],
] as const;

export function MoneyNav() {
  return <nav className="money-nav" aria-label="Telas de dinheiro">
    <ul>{pages.map(([path, label]) => <li key={path}><NavLink className="money-nav__link" to={`/dinheiro/${path}`}>{label}</NavLink></li>)}</ul>
  </nav>;
}

/** Carregando, erro sem dado e leitura desatualizada num só aviso, mesmo com várias consultas.
 *  Consulta desligada (dependente de outra que ainda não chegou ou falhou) fica pendente sem buscar
 *  nada: não conta como carregando, senão o erro da consulta principal nunca aparece. */
export function LoadState({ queries, what, staleTitle }: { queries: UseQueryResult<unknown>[]; what: string; staleTitle: string }) {
  const failed = queries.filter((query) => query.isError);
  if (queries.some((query) => query.isPending && query.fetchStatus !== "idle")) {
    return <div className="money-loading" aria-busy="true"><p role="status">Carregando {what}…</p><div className="skeleton" aria-hidden="true"><span className="skeleton__line" /><span className="skeleton__line" /><span className="skeleton__line" /></div></div>;
  }
  if (!failed.length) return null;
  const retry = () => { for (const query of failed) void query.refetch(); };
  const stale = failed.every((query) => query.data !== undefined);
  return <ErrorState title={stale ? staleTitle : `Não foi possível carregar ${what}`} onRetry={retry}>
    {stale ? "Mostrando a última consulta. Tente de novo para atualizar." : "Confira se o TomorrowPath está aberto no PC e tente de novo."}
  </ErrorState>;
}

export function Pill({ tone, icon, children }: { tone: "progress" | "attention" | "neutral"; icon: IconName; children: ReactNode }) {
  return <span className={`status-pill status-pill--${tone}`}><Icon name={icon} />{children}</span>;
}

/** Folha nativa (MASTER inv. 16 e 17): foco no título ao abrir, Esc fecha, foco volta a quem abriu
 *  ou, se quem abriu saiu da tela, ao destino que a tela indicar. */
export function Sheet({ title, onClose, busy, returnFocus, children }: {
  title: string;
  onClose: () => void;
  busy?: boolean;
  returnFocus?: { current: (() => HTMLElement | null) | null };
  children: (close: () => void) => ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const id = useId();
  useEffect(() => {
    opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    dialog.current?.showModal();
    heading.current?.focus();
    const target = returnFocus;
    return () => {
      const chosen = target?.current?.();
      // O destino pode ser um elemento que ainda vai aparecer depois da nova consulta.
      if (chosen) chosen.focus();
      else if (opener.current?.isConnected) opener.current.focus();
    };
  }, [returnFocus]);
  const close = () => dialog.current?.close();
  // closedby="none" segura também o segundo Esc, que o Chromium entrega sem poder cancelar.
  return <dialog ref={dialog} className="sheet-dialog money-sheet" aria-labelledby={id} onClose={onClose}
    closedby={busy ? "none" : undefined} onCancel={(event) => { if (busy) event.preventDefault(); }}>
    <div className="sheet">
      <span className="sheet__handle" aria-hidden="true" />
      <h2 id={id} ref={heading} tabIndex={-1} className="sheet__title">{title}</h2>
      {children(close)}
    </div>
  </dialog>;
}

export function FieldError({ id, message }: { id: string; message?: string }) {
  return message ? <p id={id} className="field__error"><Icon name="i-erro" />{message}</p> : null;
}

export function SheetActions({ children, close, busy }: { children: ReactNode; close: () => void; busy?: boolean }) {
  return <div className="sheet__actions">{children}<Button variant="ghost" aria-disabled={busy || undefined} onClick={() => { if (!busy) close(); }}>Fechar</Button></div>;
}
