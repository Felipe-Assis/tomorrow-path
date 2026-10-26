// Origem: gaming-room@07eab5c, frontend/src/components/Button/index.tsx, 26/10/2026; sem os
// tamanhos sm/lg, que o kit do TomorrowPath não tem (ui-kit.css, ".button").
import type { ComponentProps } from "react";
import { Link, type LinkProps } from "react-router-dom";
import "./Button.css";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";

interface Look {
  /** Um primário por tela; `danger` só para confirmar uma ação destrutiva. */
  variant?: ButtonVariant;
}

export type ButtonProps = Look & ComponentProps<"button">;

function classes(variant: ButtonVariant = "secondary", extra?: string): string {
  return ["button", `button--${variant}`, extra].filter(Boolean).join(" ");
}

/** `type="button"` por padrão, para nunca enviar um formulário sem querer. O texto começa com
 *  verbo e diz o objeto ("Fechar outubro"), como manda a voz (02-voz-e-tom §4). */
export default function Button({ variant, className, type = "button", ...props }: ButtonProps) {
  return <button type={type} className={classes(variant, className)} {...props} />;
}

/** Link de navegação com a aparência de botão. */
export function ButtonLink({ variant, className, ...props }: Look & LinkProps) {
  return <Link className={classes(variant, className)} {...props} />;
}
