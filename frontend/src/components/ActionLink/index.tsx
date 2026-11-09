// Ação isolada numa zona de apoio ("Ver o mês", "Criar um hábito"): botão fantasma com ícone à
// esquerda, no lugar do link sublinhado solto (decisão 71). Link no meio de frase continua <Link>.
import type { LinkProps } from "react-router-dom";
import { Icon, type IconName } from "../../app/Icons";
import { ButtonLink } from "../Button";
import "./ActionLink.css";

export default function ActionLink({ icon, className, children, ...props }: { icon: IconName } & LinkProps) {
  return (
    <ButtonLink variant="ghost" className={className ? `action-link ${className}` : "action-link"} {...props}>
      <Icon name={icon} />
      {children}
    </ButtonLink>
  );
}
