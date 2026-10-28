// Slot dos alertas do fechamento (F-45): cada alerta é uma linha, não um painel. Vazio até a V-5.
import { Icon } from "../../../app/Icons";
import type { MonthView } from "../model";

export default function Alerts({ alerts }: { alerts: MonthView["alerts"] }) {
  if (!alerts?.length) return null;
  return <ul className="month-alerts" aria-label="Alertas do mês">
    {alerts.map((alert, index) => <li key={`${alert.kind}-${index}`}><Icon name="i-atencao" />{alert.message}</li>)}
  </ul>;
}
