// "Nova meta" e "Mudar a meta" numa folha. Área → meta, sem tipo definido pelo usuário (F-30); custo
// em horas por semana e reais por mês, zero vale e vazio é desconhecido (03 §4.3, F-31).
import { useEffect, useId, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ApiError, patchJson, postJson } from "../../api/client";
import { Icon } from "../../app/Icons";
import Button from "../../components/Button";
import { goalKeys } from "./api";
import Sheet, { closeSheet } from "./Sheet";
import { civilToday, type Area, type Goal, type Unit } from "./model";

const UNIT_OPTIONS: [Unit, string][] = [
  ["item", "Itens (aulas, músicas…)"], ["livro", "Livros"], ["jogo", "Jogos"], ["filme", "Filmes"],
  ["pagina", "Páginas"], ["minuto", "Minutos"], ["BRL", "Reais"],
];
const NEW_AREA = "nova";

/** "1,5" → "1.5"; reais "60.000,00" → centavos "6000000"; vazio → null; inválido → undefined. */
export function parseNumber(text: string, unit: Unit | "hours" | "BRL"): string | null | undefined {
  const value = text.trim().replaceAll(" ", "");
  if (!value) return null;
  const plain = /^\d{1,3}(\.\d{3})+(,\d+)?$/.test(value) ? value.replaceAll(".", "") : value;
  if (!/^\d+([.,]\d+)?$/.test(plain)) return undefined;
  const number = plain.replace(",", ".");
  if (unit === "BRL") {
    const [whole, fraction = ""] = number.split(".");
    if (fraction.length > 2) return undefined;
    return String(BigInt(whole) * 100n + BigInt(fraction.padEnd(2, "0")));
  }
  return number;
}

function show(value: string | number | null | undefined, unit: Unit | "hours"): string {
  if (value === null || value === undefined) return "";
  if (unit === "BRL") {
    const cents = BigInt(String(value).split(".")[0]);
    const rest = cents % 100n;
    return `${(cents / 100n).toLocaleString("pt-BR")}${rest ? `,${String(rest).padStart(2, "0")}` : ""}`;
  }
  return String(Number(value)).replace(".", ",");
}

interface Draft {
  area: string; newArea: string; title: string; unit: Unit; target: string; initial: string; due: string;
  hours: string; pace: string; money: string; tolerance: string;
}

export function draftFrom(goal: Goal | undefined, areas: Area[]): Draft {
  const firstActive = areas.find((area) => !area.archived);
  const weekly = goal?.effort_minutes != null && goal.period_days ? (goal.effort_minutes * 7) / goal.period_days / 60 : null;
  const pace = goal?.pace != null && goal.period_days ? (Number(goal.pace) * 7) / goal.period_days : null;
  return {
    area: goal ? String(goal.area_id) : firstActive ? String(firstActive.id) : NEW_AREA,
    newArea: "", title: goal?.title ?? "", unit: goal?.unit ?? "item",
    target: show(goal?.target, goal?.unit ?? "item"), initial: show(goal?.initial_value ?? "0", goal?.unit ?? "item"),
    due: goal?.due_date ?? "", hours: show(weekly === null ? null : Math.round(weekly * 100) / 100, "hours"),
    pace: show(pace === null ? null : goal?.unit === "BRL" ? Math.round(pace) : Math.round(pace * 1e6) / 1e6, goal?.unit ?? "item"),
    money: show(goal?.contribution_cents, "BRL"), tolerance: show(goal?.tolerance ?? "0", goal?.unit ?? "item"),
  };
}

type Errors = Partial<Record<keyof Draft | "cost", string>>;

export interface GoalFormProps {
  open: boolean;
  areas: Area[];
  goal?: Goal;
  onClose: () => void;
  onSaved?: (goal: Goal) => void;
}

export default function GoalForm({ open, areas, goal, onClose, onSaved }: GoalFormProps) {
  const id = useId();
  const client = useQueryClient();
  const [draft, setDraft] = useState<Draft>(() => draftFrom(goal, areas));
  const [errors, setErrors] = useState<Errors>({});
  const errorSummary = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (open) { setDraft(draftFrom(goal, areas)); setErrors({}); save.reset(); }
    // Recomeça só ao abrir; as áreas carregadas depois não apagam o que já foi digitado.
  }, [open, goal]);

  const save = useMutation({
    mutationFn: async (body: Record<string, unknown>) => {
      let areaId = Number(draft.area);
      if (draft.area === NEW_AREA) {
        const area = await postJson<Area>("/api/goals/areas", { name: draft.newArea.trim(), position: areas.length });
        areaId = area.id;
      }
      const payload = { ...body, area_id: areaId };
      return goal
        ? patchJson<Goal>(`/api/goals/${goal.id}`, { expected_revision: goal.revision, ...payload })
        : postJson<Goal>("/api/goals", { ...payload, start_date: civilToday(), progress_source: "manual" });
    },
    onSuccess: (saved) => {
      // A lista pode remontar a folha antes de o evento nativo close chegar.
      onClose();
      void client.invalidateQueries({ queryKey: goalKeys.all });
      onSaved?.(saved);
      (document.getElementById(`${id}-form-end`) as HTMLElement | null)?.closest("dialog")?.close();
    },
  });

  const set = (key: keyof Draft) => (event: { target: { value: string } }) => {
    setDraft((current) => ({ ...current, [key]: event.target.value }));
    setErrors((current) => ({ ...current, [key]: undefined, cost: undefined }));
  };

  function submit() {
    const unit = draft.unit;
    const next: Errors = {};
    const target = parseNumber(draft.target, unit);
    const initial = parseNumber(draft.initial || "0", unit);
    const tolerance = parseNumber(draft.tolerance || "0", unit);
    const weekly = parseNumber(draft.hours, "hours");
    const pace = parseNumber(draft.pace, unit);
    const money = parseNumber(draft.money, "BRL");
    if (!draft.title.trim()) next.title = "Escreva o nome da meta, como “Ler 24 livros em 2026”.";
    if (draft.area === NEW_AREA && !draft.newArea.trim()) next.newArea = "Escreva o nome da área, como “Hobbies”.";
    if (!target || Number(target) <= 0) next.target = "Escreva quanto quer chegar, um número maior que zero.";
    if (initial === undefined || (target && initial && Number(initial) > Number(target))) next.initial = "Escreva quanto já fez, até o valor da meta.";
    if (tolerance === undefined) next.tolerance = "Escreva um número, como 1.";
    if (weekly === undefined) next.hours = "Escreva as horas como 4 ou 1,5.";
    if (pace === undefined) next.pace = "Escreva um número, como 0,5.";
    if (money === undefined) next.money = "Escreva o valor em reais, como 1.400,00.";
    if (draft.due && draft.due < civilToday() && !goal) next.due = "Escolha um prazo de hoje em diante.";
    if (weekly === null && money === null && (!goal || goal.state === "ativa")) {
      next.cost = "Diga quantas horas por semana ou quanto por mês ela pede. Zero vale.";
    }
    if (weekly && Number(weekly) > 0 && !pace && !draft.due) {
      next.pace = "Com horas por semana e sem prazo, diga quanto avança por semana.";
    }
    setErrors(next);
    if (Object.values(next).some(Boolean)) {
      requestAnimationFrame(() => errorSummary.current?.focus());
      return;
    }
    const minutes = weekly === null ? null : Math.round(Number(weekly) * 60);
    let paceValue: string | null = pace ?? null;
    if (minutes !== null && !paceValue && draft.due) {
      // Sem ritmo escrito, o prazo dá o ritmo por semana: o que falta dividido pelas semanas restantes.
      const days = Math.max(1, (Date.parse(draft.due) - Date.parse(civilToday())) / 86_400_000 + 1);
      const step = ((Number(target) - Number(initial ?? 0)) * 7) / days;
      paceValue = unit === "BRL" ? String(Math.max(1, Math.round(step))) : String(Math.round(step * 1e6) / 1e6);
    }
    save.mutate({
      title: draft.title.trim(), unit, target, initial_value: initial ?? "0", tolerance: tolerance ?? "0",
      due_date: draft.due || null, effort_minutes: minutes, contribution_cents: money === null ? null : Number(money),
      pace: paceValue, period_days: paceValue ? 7 : null,
    });
  }

  const serverError = save.error instanceof ApiError
    ? save.error.status === 409 ? "A meta mudou em outra aba. Feche e abra de novo para ver a versão atual." : save.error.message
    : save.error ? "Não foi possível salvar a meta. Tente de novo." : null;
  const field = (key: keyof Draft, label: string, hint?: string, props: Record<string, unknown> = {}) => (
    <div className="field">
      <label className="field__label" htmlFor={`${id}-${key}`}>{label}</label>
      <input id={`${id}-${key}`} className="field__control" value={draft[key]} onChange={set(key)} autoComplete="off"
        aria-invalid={errors[key] ? true : undefined}
        aria-describedby={[hint && `${id}-${key}-hint`, errors[key] && `${id}-${key}-erro`].filter(Boolean).join(" ") || undefined}
        {...props} />
      {hint && <p className="field__hint" id={`${id}-${key}-hint`}>{hint}</p>}
      {errors[key] && <p className="field__error" id={`${id}-${key}-erro`}><Icon name="i-erro" />{errors[key]}</p>}
    </div>
  );
  const money = draft.unit === "BRL";

  return (
    <Sheet open={open} title={goal ? "Mudar a meta" : "Nova meta"} onClose={onClose} onSubmit={submit}>
      {Object.values(errors).some(Boolean) && <p ref={errorSummary} tabIndex={-1} className="notice notice--attention" role="alert">Confira os campos indicados antes de salvar a meta.</p>}
      <div className="field">
        <label className="field__label" htmlFor={`${id}-area`}>Área da vida</label>
        <select id={`${id}-area`} className="field__control" value={draft.area} onChange={set("area")}>
          {/* A área arquivada só aparece na meta que já está nela, como na tarefa (C-1). */}
          {areas.filter((area) => !area.archived || area.id === goal?.area_id).map((area) =>
            <option key={area.id} value={area.id}>{area.archived ? `${area.name} (arquivada)` : area.name}</option>)}
          <option value={NEW_AREA}>Nova área…</option>
        </select>
      </div>
      {draft.area === NEW_AREA && field("newArea", "Nome da área", undefined, { maxLength: 120 })}
      {field("title", "Meta", undefined, { maxLength: 500 })}
      <div className="field">
        <label className="field__label" htmlFor={`${id}-unit`}>Conta em</label>
        <select id={`${id}-unit`} className="field__control" value={draft.unit} onChange={set("unit")}>
          {UNIT_OPTIONS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </div>
      <div className="goal-sheet__pair">
        {field("target", money ? "Chegar a (R$)" : "Chegar a", undefined, { inputMode: "decimal" })}
        {field("initial", money ? "Já tem (R$)" : "Já fez", undefined, { inputMode: "decimal" })}
      </div>
      {field("due", "Prazo", "Opcional. Sem prazo e sem ritmo, a meta nunca fica atrás.", { type: "date" })}
      <fieldset className="goal-sheet__cost" aria-describedby={errors.cost ? `${id}-cost-erro` : undefined}>
        <legend className="field__label">Quanto pede</legend>
        <div className="goal-sheet__pair">
          {field("hours", "Horas por semana", undefined, { inputMode: "decimal" })}
          {field("money", "Reais por mês", undefined, { inputMode: "decimal" })}
        </div>
        {errors.cost && <p className="field__error" id={`${id}-cost-erro`} role="alert"><Icon name="i-erro" />{errors.cost}</p>}
      </fieldset>
      {field("pace", money ? "Avança por semana (R$)" : "Avança por semana", "Opcional com prazo: o prazo já dá o ritmo.", { inputMode: "decimal" })}
      {field("tolerance", "Ainda conta como no ritmo até", "Quanto pode ficar para cada lado.", { inputMode: "decimal" })}
      {serverError && <p className="notice notice--attention" role="alert">{serverError}</p>}
      <div className="sheet__actions" id={`${id}-form-end`}>
        <Button variant="primary" type="submit" disabled={save.isPending}>{goal ? "Salvar a meta" : "Criar a meta"}</Button>
        <Button variant="ghost" onClick={closeSheet}>Cancelar</Button>
      </div>
    </Sheet>
  );
}
