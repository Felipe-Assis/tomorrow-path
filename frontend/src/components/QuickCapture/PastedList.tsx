import { useEffect, useRef } from "react";
import Button from "../Button";
import { lineError, listCount, type PastedTask } from "./lines";

/** Lista montada ao colar várias linhas no campo Tarefa, igual no PC e no celular. */
export default function PastedList({ items, onChange, onEmpty, id, escBack }: {
  items: PastedTask[];
  onChange: (items: PastedTask[]) => void;
  /** Tirou a última: a captura volta ao campo único. */
  onEmpty: () => void;
  id: string;
  /** O Esc volta ao campo único: só com teclado (PC) e com a lista livre (travada, o Esc fecha a folha). */
  escBack: boolean;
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

  function edit(index: number, title: string) {
    onChange(items.map((item, i) => i === index ? { ...item, title } : item));
  }
  function remove(index: number) {
    if (items.length === 1) return onEmpty();
    focusAt.current = index;
    onChange(items.filter((_, i) => i !== index));
  }

  return (
    <div className="quick-capture__list">
      <p id={`${id}-count`} className="quick-capture__count">{listCount(items)}</p>
      <p className="quick-capture__hint">{escBack ? "Cada linha vira uma tarefa. Esc volta para uma tarefa só." : "Cada linha vira uma tarefa."}</p>
      <ol ref={list} aria-labelledby={`${id}-count`}>
        {items.map((item, index) => {
          const error = lineError(item.title);
          return (
            <li key={item.client_id}>
              <div className="quick-capture__line">
                <input aria-label={`Tarefa ${index + 1}`} value={item.title} onChange={(event) => edit(index, event.target.value)}
                  autoComplete="off" aria-invalid={error ? true : undefined} aria-describedby={error ? `${id}-${item.client_id}` : undefined} />
                <Button variant="ghost" aria-label={`Tirar tarefa ${index + 1} da lista`} onClick={() => remove(index)}>Tirar</Button>
              </div>
              {error && <p id={`${id}-${item.client_id}`} className="quick-capture__line-error">{error}</p>}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
