// Origem: gaming-room@07eab5c, frontend/src/components/EmptyState/index.tsx, 26/10/2026; a
// prateleira de capas virou a ilustração da marca (MASTER invariante 18) e a ação usa o Button.
import type { ReactNode } from "react";
import Button, { ButtonLink } from "../Button";
import "./EmptyState.css";

/** Ilustrações de estado vazio copiadas para frontend/public/ilustracoes/ (05-ilustracoes.md). */
export type EmptyArt =
  | "01-hoje-dia-livre"
  | "02-dinheiro-sem-importacao"
  | "03-metas-sem-meta"
  | "04-salas-fechadas"
  | "06-mes-fechado"
  | "10-diario-vazio";

export type EmptyStateAction = { label: string; to: string } | { label: string; onClick: () => void };

export interface EmptyStateProps {
  /** A que fala do assunto da tela; decorativa (alt vazio), o texto ao lado explica. */
  art: EmptyArt;
  title: string;
  /** Só o que o título e o botão não dizem (02-voz-e-tom §2); pode faltar. */
  children?: ReactNode;
  action?: EmptyStateAction;
  /** Ação discreta depois da principal, como o "Ver como começar" (StartLink, um ActionLink; R-2). */
  more?: ReactNode;
}

export default function EmptyState({ art, title, children, action, more }: EmptyStateProps) {
  return (
    <div className="empty-state">
      <img className="empty-state__art" src={`/ilustracoes/${art}.png`} width="200" height="200" alt="" />
      <h2>{title}</h2>
      {children && <p className="muted">{children}</p>}
      {action &&
        ("to" in action ? (
          <ButtonLink variant="primary" to={action.to}>
            {action.label}
          </ButtonLink>
        ) : (
          <Button variant="primary" onClick={action.onClick}>
            {action.label}
          </Button>
        ))}
      {more}
    </div>
  );
}
