import { useEffect, useRef, useState } from "react";
import { Icon } from "../../app/Icons";
import { displayInput, inputError, parseDateInput, parseMonthInput } from "./parse";
import "./FormInput.css";

export default function FormInput({ id, label, kind, value, onChange, disabled, readOnly, error, describedBy, note, optional = false }: {
  id: string; label: string; kind: "month" | "date"; value: string; onChange: (value: string) => void;
  disabled?: boolean; error?: string; describedBy?: string;
  /** Explicação própria do campo, abaixo do exemplo de formato. */
  note?: string;
  /** Só leitura enquanto o formulário grava: o foco fica no campo e nada muda até a resposta. */
  readOnly?: boolean;
  /** Campo que pode ficar vazio (prazo da meta): sair dele vazio não é erro. */
  optional?: boolean;
}) {
  const [text, setText] = useState(() => displayInput(value, kind));
  const [touched, setTouched] = useState(false);
  const emitted = useRef(value);
  useEffect(() => {
    if (value !== emitted.current) { emitted.current = value; setText(displayInput(value, kind)); setTouched(false); }
  }, [value, kind]);
  const valid = kind === "month" ? parseMonthInput(text) : parseDateInput(text);
  const message = error || (touched && !valid && !(optional && !text.trim()) ? inputError(kind) : "");
  function change(next: string) { emitted.current = next; setText(next); onChange(next); }
  return <div className="field">
    <label className="field__label" htmlFor={id}>{label}</label>
    <input id={id} name={id} className="field__control" type="text" inputMode="numeric" autoComplete="off"
      placeholder={kind === "month" ? "10/2026" : "24/10/2026"} value={text} disabled={disabled} readOnly={readOnly}
      aria-invalid={Boolean(message) || undefined} aria-describedby={[describedBy, message ? `${id}-error` : `${id}-hint`, note && `${id}-note`].filter(Boolean).join(" ")}
      onChange={event => change(event.target.value)}
      onBlur={() => { if (readOnly) return; setTouched(true); if (valid) change(displayInput(text, kind)); }} />
    {/* O erro ocupa o lugar da dica, que já traz o mesmo exemplo. O espaço guardado é o do erro do
        próprio campo, para o botão não sair debaixo do ponteiro quando ele aparece no blur. */}
    <div className="form-input-feedback" data-room={inputError(kind)}>
      {message
        // Só o erro do próprio campo é anunciado aqui; o erro vindo do formulário já é anunciado por ele
        // (resumo ou foco no campo), e um segundo alerta repetiria a mensagem.
        ? <span id={`${id}-error`} className="field__error" role={error ? undefined : "alert"}><Icon name="i-erro" />{message}</span>
        : <span id={`${id}-hint`} className="field__hint">{kind === "month" ? "Mês/ano, por exemplo 10/2026." : "Dia/mês/ano, por exemplo 24/10/2026."}</span>}
    </div>
    {note && <p id={`${id}-note`} className="field__hint">{note}</p>}
  </div>;
}
