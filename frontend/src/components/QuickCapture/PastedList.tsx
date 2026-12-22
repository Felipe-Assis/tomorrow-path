import { useEffect, useRef } from "react";
import Button from "../Button";
import { Icon } from "../../app/Icons";
import { choiceDate, choose, dayShort, pageDays, toChoice, toggleOffer, typeText, type Choice, type Draft } from "./draft";
import { changeLine, lineError, lineView, listCount, suggestedDays, type PastedTask } from "./lines";
import Suggestions from "./Suggestions";

const tomorrow = (today: string) => choiceDate("Amanhã", today)!;
/** Os próximos sete dias e, se for outro, o dia da própria linha. */
function dayOptions(today: string, planned: string | null): string[] {
  const near = [today, tomorrow(today), ...pageDays(today, 0)];
  return planned === null || near.includes(planned) ? near : [...near, planned].sort();
}

/** Lista montada ao colar várias linhas no campo Tarefa, igual no PC e no celular. */
export default function PastedList({ items, onChange, onEmpty, id, escBack, today, shared, keepDue = false, sent }: {
  items: PastedTask[];
  onChange: (items: PastedTask[]) => void;
  /** Tirou a última: a captura volta ao campo único. */
  onEmpty: () => void;
  id: string;
  /** O Esc volta ao campo único: só com teclado (PC) e com a lista livre (travada, o Esc fecha a folha). */
  escBack: boolean;
  today: string;
  /** Dia comum: vale para as linhas sem dia próprio. */
  shared: Choice;
  /** O celular não grava prazo. */
  keepDue?: boolean;
  /** Envio de resultado incerto: a linha mostra o dia que já foi pedido, não um recalculado. */
  sent?: Record<string, { planned_on?: string | null }>;
}) {
  const list = useRef<HTMLOListElement>(null);
  const focusAt = useRef<number | null>(0);

  // Ao colar, o foco vai para o primeiro item; ao tirar um, para o vizinho.
  useEffect(() => {
    if (focusAt.current === null) return;
    const inputs = list.current?.querySelectorAll<HTMLInputElement>("input");
    inputs?.[Math.min(focusAt.current, inputs.length - 1)]?.focus();
    focusAt.current = null;
  }, [items]);

  const mark = (index: number, change: (draft: Draft) => Draft) => onChange(items.map((item, i) => i === index ? changeLine(item, change) : item));
  function remove(index: number) {
    if (items.length === 1) return onEmpty();
    focusAt.current = index;
    onChange(items.filter((_, i) => i !== index));
  }

  const suggested = suggestedDays(items, today, keepDue);
  return (
    <div className="quick-capture__list">
      <p id={`${id}-count`} className="quick-capture__count">{listCount(items)}</p>
      <p className="quick-capture__hint">{escBack ? "Cada linha vira uma tarefa. Esc volta para uma tarefa só." : "Cada linha vira uma tarefa."}</p>
      {/* O botão fica no fim da rolagem: quem chega nele já passou por todas as linhas. */}
      <div className="quick-capture__lines">
      <ol ref={list} aria-labelledby={`${id}-count`}>
        {items.map((item, index) => {
          const error = lineError(item.title);
          const view = lineView(item, today, shared, keepDue);
          const planned = sent?.[item.client_id] ? sent[item.client_id].planned_on ?? null : view.planned_on;
          return (
            <li key={item.client_id}>
              <div className="quick-capture__line">
                <input aria-label={`Tarefa ${index + 1}`} value={item.title} onChange={(event) => mark(index, (draft) => typeText(draft, event.target.value))}
                  autoComplete="off" aria-invalid={error ? true : undefined} aria-describedby={error ? `${id}-${item.client_id}` : undefined} />
                <Button variant="ghost" aria-label={`Tirar tarefa ${index + 1} da lista`} onClick={() => remove(index)}>Tirar</Button>
              </div>
              {!error && <div className="quick-capture__line-day">
                <select aria-label={`Dia da tarefa ${index + 1}`} value={planned ?? ""} onChange={(event) => mark(index, (draft) => choose(draft, event.target.value ? toChoice(event.target.value, today) : "Sem data"))}>
                  {dayOptions(today, planned).map((date) => <option key={date} value={date}>{date === today ? "Hoje" : date === tomorrow(today) ? "Amanhã" : dayShort(date, today)}</option>)}
                  <option value="">Sem data</option>
                </select>
                <Suggestions view={view} today={today} line={index + 1} onOffer={(offer) => mark(index, (draft) => toggleOffer(draft, offer, today))} />
              </div>}
              {error && <p id={`${id}-${item.client_id}`} className="quick-capture__line-error">{error}</p>}
            </li>
          );
        })}
      </ol>
      {suggested && <Button className="quick-capture__offer" aria-pressed={suggested.used} onClick={() => onChange(suggested.toggle())}>
        <Icon name={suggested.used ? "i-concluido" : "i-mes"} />Usar os dias sugeridos</Button>}
      </div>
    </div>
  );
}
