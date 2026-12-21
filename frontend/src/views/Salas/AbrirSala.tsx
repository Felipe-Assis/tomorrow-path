import { GoalIcon } from "../Metas/icons";
import { roomWindowTarget } from "./atalhos";

export default function AbrirSala({ name, href, quiet = false }: { name: string; href: string; quiet?: boolean }) {
  return (
    <a className={`button button--${quiet ? "ghost" : "secondary"} door__go`} href={href} {...roomWindowTarget}>
      Abrir o {name}<GoalIcon name="externo" /><span className="visually-hidden"> (abre em outra janela)</span>
    </a>
  );
}
