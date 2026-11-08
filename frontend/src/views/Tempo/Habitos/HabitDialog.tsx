// Cadastro e edição de hábito numa folha (MASTER §5.3, invariantes 16 e 17): <dialog> nativo,
// foco no título ao abrir, Esc fecha, o foco volta para quem abriu.
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { ApiError } from "../../../api/client";
import { Icon } from "../../../app/Icons";
import Button from "../../../components/Button";
import { useSaveHabit } from "./api";
import { frequencyText, type Habit } from "./model";

export interface HabitDialogProps {
  open: boolean;
  /** Sem hábito, o formulário cria um novo. */
  habit?: Habit;
  onClose: () => void;
}

const OPCOES: [number, number][] = [[1, 1], [1, 7], [2, 7], [3, 7], [4, 7], [5, 7], [6, 7]];

export default function HabitDialog({ open, habit, onClose }: HabitDialogProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const opener = useRef<Element | null>(null);
  const id = useId();
  const save = useSaveHabit();
  const busy = save.isPending;
  // Cada abertura é uma sessão; a resposta atrasada de outra não fecha a folha de agora.
  const session = useRef(0);
  const [name, setName] = useState("");
  const [trigger, setTrigger] = useState("");
  const [minimum, setMinimum] = useState("");
  const [frequency, setFrequency] = useState("1/1");
  const [nameError, setNameError] = useState(false);

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (open && !element.open) {
      session.current += 1;
      opener.current = document.activeElement;
      setName(habit?.name ?? "");
      setTrigger(habit?.trigger ?? "");
      setMinimum(habit?.minimum ?? "");
      setFrequency(habit ? `${habit.frequency_n}/${habit.frequency_days}` : "1/1");
      setNameError(false);
      // Uma gravação ainda em curso continua valendo: a folha reaberta fica ocupada até ela terminar.
      if (!save.isPending) save.reset();
      element.showModal();
      title.current?.focus();
    } else if (!open && element.open) {
      element.close();
    }
    // Só reage a abrir e fechar; `save.reset` não precisa disparar o efeito.
  }, [open, habit]);

  function handleClose() {
    onClose();
    const back = opener.current;
    if (back instanceof HTMLElement && back.isConnected) back.focus();
  }

  const options = OPCOES.map(([n, d]) => `${n}/${d}`);
  if (habit && !options.includes(`${habit.frequency_n}/${habit.frequency_days}`)) {
    options.push(`${habit.frequency_n}/${habit.frequency_days}`);
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    if (!name.trim()) {
      setNameError(true);
      return;
    }
    const [n, d] = frequency.split("/").map(Number);
    const fields = { name: name.trim(), trigger: trigger.trim() || null, minimum: minimum.trim() || null, frequency_n: n, frequency_days: d };
    const mine = session.current;
    save.mutate(
      habit ? { id: habit.id, body: { expected_revision: habit.revision, ...fields } } : { body: fields },
      { onSuccess: () => { if (mine === session.current) dialog.current?.close(); } },
    );
  }

  function cancel() {
    if (!busy) dialog.current?.close();
  }

  const serverError = save.error instanceof ApiError ? save.error.message : save.error ? "Não deu para salvar o hábito." : null;

  return (
    <dialog ref={dialog} className="sheet-dialog habit-dialog" aria-labelledby={`${id}-t`} onClose={handleClose}
      closedby={busy ? "none" : undefined} onCancel={(event) => { if (busy) event.preventDefault(); }}>
      <form className="sheet" onSubmit={submit} noValidate aria-busy={busy || undefined}>
        <span className="sheet__handle" aria-hidden="true" />
        <h2 className="sheet__title" id={`${id}-t`} ref={title} tabIndex={-1}>
          {habit ? `Editar “${habit.name}”` : "Novo hábito"}
        </h2>
        <div className="field">
          <label className="field__label" htmlFor={`${id}-nome`}>Nome</label>
          <input
            id={`${id}-nome`} className="field__control" value={name} maxLength={120} autoComplete="off" readOnly={busy}
            aria-invalid={nameError || undefined} aria-describedby={nameError ? `${id}-nome-erro` : undefined}
            onChange={(event) => { setName(event.target.value); setNameError(false); }}
          />
          {nameError && (
            <p className="field__error" id={`${id}-nome-erro`}><Icon name="i-erro" />Escreva um nome, como “Caminhada”.</p>
          )}
        </div>
        <div className="field">
          <label className="field__label" htmlFor={`${id}-gatilho`}>Gatilho</label>
          <input id={`${id}-gatilho`} className="field__control" value={trigger} maxLength={120} autoComplete="off" readOnly={busy}
            aria-describedby={`${id}-gatilho-dica`} onChange={(event) => setTrigger(event.target.value)} />
          <p className="field__hint" id={`${id}-gatilho-dica`}>O que vem logo antes, como “depois do café”.</p>
        </div>
        <div className="field">
          <label className="field__label" htmlFor={`${id}-minimo`}>Versão mínima</label>
          <input id={`${id}-minimo`} className="field__control" value={minimum} maxLength={120} autoComplete="off" readOnly={busy}
            aria-describedby={`${id}-minimo-dica`} onChange={(event) => setMinimum(event.target.value)} />
          <p className="field__hint" id={`${id}-minimo-dica`}>O pouco que ainda conta num dia corrido, como “10 min”.</p>
        </div>
        <div className="field">
          <label className="field__label" htmlFor={`${id}-freq`}>Frequência</label>
          <select id={`${id}-freq`} className="field__control" value={frequency} disabled={busy}
            aria-describedby={habit ? `${id}-freq-dica` : undefined} onChange={(event) => setFrequency(event.target.value)}>
            {options.map((value) => {
              const [n, d] = value.split("/").map(Number);
              const text = frequencyText(n, d);
              return <option key={value} value={value}>{text.charAt(0).toUpperCase() + text.slice(1)}</option>;
            })}
          </select>
          {habit && (
            <p className="field__hint" id={`${id}-freq-dica`}>
              A nova frequência preserva o início do hábito e os períodos já encerrados.
            </p>
          )}
        </div>
        {serverError && <p className="notice notice--attention" role="alert">{serverError}</p>}
        <div className="sheet__actions">
          <Button variant="primary" type="submit" aria-disabled={busy || undefined}>
            {busy ? "Salvando o hábito…" : habit ? "Salvar hábito" : "Criar hábito"}
          </Button>
          <Button variant="ghost" aria-disabled={busy || undefined} onClick={cancel}>Cancelar</Button>
        </div>
      </form>
    </dialog>
  );
}
