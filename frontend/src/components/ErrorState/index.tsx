// Origem: gaming-room@07eab5c, frontend/src/components/ErrorState/index.tsx, 26/10/2026; título
// com o ícone de erro do kit (ui-kit.html, "Estados de tela") e texto livre embaixo.
import type { ReactNode } from "react";
import { Icon } from "../../app/Icons";
import Button from "../Button";
import "./ErrorState.css";

export interface ErrorStateProps {
  /** O que houve, sem pedir desculpa ("Não deu para ler esta fatura"). */
  title: string;
  /** O que já foi salvo e o que tentar. */
  children: ReactNode;
  onRetry?: () => void;
  /** Outra saída no lugar de repetir (um link para outra tela). */
  action?: ReactNode;
}

export default function ErrorState({ title, children, onRetry, action }: ErrorStateProps) {
  return (
    <div className="error-state" role="alert">
      <h2 className="error-state__title">
        <Icon name="i-erro" />
        {title}
      </h2>
      <p>{children}</p>
      {onRetry && <Button onClick={onRetry}>Tentar de novo</Button>}
      {action}
    </div>
  );
}
