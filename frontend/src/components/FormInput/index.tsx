import { useEffect, useRef, useState } from "react";
import { displayInput, inputError, parseDateInput, parseMonthInput } from "./parse";
import "./FormInput.css";

export default function FormInput({ id, label, kind, value, onChange, disabled, error, describedBy, optional = false }: {
  id: string; label: string; kind: "month" | "date"; value: string; onChange: (value: string) => void;
  disabled?: boolean; error?: string; describedBy?: string;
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
      placeholder={kind === "month" ? "10/2026" : "24/10/2026"} value={text} disabled={disabled}
      aria-invalid={Boolean(message) || undefined} aria-describedby={[describedBy, `${id}-hint`, message ? `${id}-error` : null].filter(Boolean).join(" ")}
      onChange={event => change(event.target.value)} onBlur={() => { setTouched(true); if (valid) change(displayInput(text, kind)); }} />
    <span id={`${id}-hint`} className="field__hint">{kind === "month" ? "Mês/ano, por exemplo 10/2026." : "Dia/mês/ano, por exemplo 24/10/2026."}</span>
    <div className="form-input-feedback">{message && <span id={`${id}-error`} className="field__error" role="alert">{message}</span>}</div>
  </div>;
}
