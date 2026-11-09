// Origem: gaming-room@07eab5c, frontend/src/components/PageHeader/index.tsx, 26/10/2026; a
// marcação passou a ser a manchete do kit do TomorrowPath (MASTER §5.2, ".headline").
import type { ReactNode } from "react";
import "./PageHeader.css";

export interface PageHeaderProps {
  /** Rótulo acima do título: período ou área e, se houver, a data. */
  kicker?: ReactNode;
  /** O único h1 da tela. */
  title: ReactNode;
  /** Uma linha só de números rotulados, já formatados por quem chama. */
  sub?: ReactNode;
  /** Frase com mais de cerca de cinco palavras. */
  long?: boolean;
}

export default function PageHeader({ kicker, title, sub, long }: PageHeaderProps) {
  return (
    <header className="headline" data-enter="1">
      {kicker && <p className="headline__kicker">{kicker}</p>}
      <h1 className={long ? "headline__title headline__title--long" : "headline__title"}>{title}</h1>
      {sub && <p className="headline__sub tabular-nums">{sub}</p>}
    </header>
  );
}
