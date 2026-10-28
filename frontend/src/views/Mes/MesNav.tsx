// Segmentado de links entre as visões do Mês (ui-kit, ".segmented--nav"): cada visão é outra página.
import { NavLink } from "react-router-dom";
import { Icon, type IconName } from "../../app/Icons";
import "./Mes.css";

const views: [string, string, IconName][] = [["", "Calendário", "i-mes"], ["/fechamento", "Fechamento", "i-revisado"], ["/importacao", "Importação", "i-importado"]];

export default function MesNav({ month }: { month: string }) {
  return <nav className="segmented segmented--nav month-nav" aria-label="Visões do mês">
    {views.map(([path, label, icon]) => <NavLink key={label} end className="segmented__option" to={`/mes/${month}${path}`}><Icon name={icon} />{label}</NavLink>)}
  </nav>;
}
