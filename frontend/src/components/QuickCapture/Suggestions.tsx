import Button from "../Button";
import { Icon } from "../../app/Icons";
import { formatMinutes } from "../../views/Tempo/Tarefas/format";
import { dayShort, type Offer, type View } from "./draft";
import type { MinutesPiece } from "./phrase";

/** O que a frase sugere, logo abaixo do campo: um toque aplica, outro desfaz, e o texto não muda. */
export default function Suggestions({ view, today, line, onOffer, onMinutes }: {
  view: View;
  today: string;
  /** Na lista colada, o número da tarefa distingue botões de mesmo nome para quem ouve a tela. */
  line?: number;
  onOffer: (offer: Offer) => void;
  /** Só no campo único: na lista, o tempo é comum a todas. */
  onMinutes?: (piece: MinutesPiece) => void;
}) {
  const { offers, minutes, minutesUsed, repeats, late, due_on, lost } = view;
  return <div className="quick-capture__read" aria-live="polite">
    {offers.length > 0 && <div className="quick-capture__offers">
      {offers.map((offer) => <Button key={`${offer.kind} ${offer.date}`} className="quick-capture__offer" aria-pressed={offer.used} onClick={() => onOffer(offer)}>
        <Icon name={offer.used ? "i-concluido" : offer.kind === "due" ? "i-cal-vencimento" : "i-mes"} />
        {offer.kind === "due" ? "Prazo" : "Planejar para"} {dayShort(offer.date, today)}{line !== undefined && <span className="visually-hidden">na tarefa {line}</span>}
      </Button>)}
    </div>}
    {lost && <p className="quick-capture__note"><Icon name="i-cal-vencimento" />No celular o prazo não é gravado: “{lost}” fica só no título.</p>}
    {late && due_on && <p className="quick-capture__note"><Icon name="i-atencao" />O dia fica depois do prazo, {dayShort(due_on, today)}.</p>}
    {repeats && <p className="quick-capture__note"><Icon name="i-atencao" />“{repeats}” guarda uma tarefa só, sem repetir.</p>}
    {minutes && onMinutes && <Button className="quick-capture__offer" aria-pressed={minutesUsed} onClick={() => onMinutes(minutes)}>
      <Icon name={minutesUsed ? "i-concluido" : "i-tempo"} />Usar “{minutes.text}” como tempo{minutes.text.includes(formatMinutes(minutes.minutes)) ? "" : ` (${formatMinutes(minutes.minutes)})`}</Button>}
  </div>;
}
