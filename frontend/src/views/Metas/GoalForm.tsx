// "Nova meta" e "Mudar a meta" numa folha. Área → meta, sem tipo definido pelo usuário (F-30); custo
// em horas por semana e reais por mês, zero vale e vazio é desconhecido (03 §4.3, F-31).
import { useEffect, useId, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ApiError, patchJson, postJson } from "../../api/client";
import { Icon } from "../../app/Icons";
import Button from "../../components/Button";
import FormInput from "../../components/FormInput";
import { inputError, parseDateInput } from "../../components/FormInput/parse";
import { goalKeys } from "./api";
import Sheet, { closeSheet } from "./Sheet";
import { civilToday, type Area, type Goal, type Unit } from "./model";

const UNIT_OPTIONS: [Unit, string][] = [
  ["item", "Itens (aulas, músicas…)"], ["livro", "Livros"], ["jogo", "Jogos"], ["filme", "Filmes"],
  ["pagina", "Páginas"], ["minuto", "Minutos"], ["BRL", "Reais"],
];
const NEW_AREA = "nova";
// Limites da API (core/goals/model.py): 24 dígitos com até 6 casas; contagens e centavos até 2^53 − 1.
const MAX_INTEGER = 9007199254740991n;
const MAX_WHOLE_DIGITS = 18;
const MAX_FRACTION_DIGITS = 6;

/** "1,5" → "1.5"; "60.000" → "60000"; vazio → null; fora do formato → undefined. */
function plainNumber(text: string): string | null | undefined {
  const value = text.trim().replaceAll(" ", "");
  if (!value) return null;
  const plain = /^\d{1,3}(\.\d{3})+(,\d+)?$/.test(value) ? value.replaceAll(".", "") : value;
  if (!/^\d+([.,]\d+)?$/.test(plain)) return undefined;
  return plain.replace(",", ".");
}

/** "1,5" → "1.5"; reais "60.000,00" → centavos "6000000"; vazio → null; inválido ou além do limite → undefined. */
export function parseNumber(text: string, unit: Unit | "hours" | "BRL"): string | null | undefined {
  const number = plainNumber(text);
  if (number == null) return number;
  const [whole, fraction = ""] = number.split(".");
  if (unit === "BRL") {
    if (fraction.length > 2) return undefined;
    const cents = BigInt(whole) * 100n + BigInt(fraction.padEnd(2, "0"));
    return cents > MAX_INTEGER ? undefined : String(cents);
  }
  if (fraction.length > MAX_FRACTION_DIGITS || whole.replace(/^0+(?=\d)/, "").length > MAX_WHOLE_DIGITS) return undefined;
  if (unit === "hours" && Number(number) * 60 > Number(MAX_INTEGER)) return undefined;
  return number;
}

/** Por que um número bem escrito não serve: passa das casas ou do tamanho que a API guarda. */
export function numberLimit(text: string, unit: Unit | "hours" | "BRL"): string | null {
  const number = plainNumber(text);
  if (!number || parseNumber(text, unit) !== undefined) return null;
  const fraction = number.split(".")[1] ?? "";
  if (unit === "BRL") return fraction.length > 2 ? "Use até 2 casas nos centavos, como 1.400,50." : "Use um valor menor.";
  if (fraction.length > MAX_FRACTION_DIGITS) return "Use até 6 casas depois da vírgula.";
  return "Use um número menor.";
}

function show(value: string | number | null | undefined, unit: Unit | "hours"): string {
  if (value === null || value === undefined) return "";
  if (unit === "BRL") {
    const cents = BigInt(String(value).split(".")[0]);
    const rest = cents % 100n;
    return `${(cents / 100n).toLocaleString("pt-BR")}${rest ? `,${String(rest).padStart(2, "0")}` : ""}`;
  }
  // O decimal da API vai como texto: Number() perderia dígitos de um valor grande e mudaria a meta ao salvar.
  if (typeof value === "string" && /^\d+(\.\d+)?$/.test(value)) {
    const [whole, fraction = ""] = value.split(".");
    const kept = fraction.replace(/0+$/, "");
    return `${whole.replace(/^0+(?=\d)/, "")}${kept ? `,${kept}` : ""}`;
  }
  return String(Number(value)).replace(".", ",");
}

const brDate = (iso: string) => iso.split("-").reverse().join("/");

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
  // A área criada antes de a meta falhar: a nova tentativa usa esta, sem criar outra igual.
  const [created, setCreated] = useState<Area | null>(null);
  const errorSummary = useRef<HTMLParagraphElement>(null);
  // Cada abertura é uma sessão; a resposta de uma sessão anterior não fecha a folha de agora.
  const session = useRef(0);
  // A revisão que o rascunho viu: salvar com a mais recente apagaria o que outra aba mudou.
  const baseRevision = useRef(goal?.revision);
  useEffect(() => {
    if (open) { session.current += 1; baseRevision.current = goal?.revision; setDraft(draftFrom(goal, areas)); setErrors({}); if (!save.isPending) save.reset(); }
    // Recomeça ao abrir ou ao trocar de meta. Meta ou áreas que recarregam com a folha aberta
    // (mesmo id) não apagam o que já foi digitado.
  }, [open, goal?.id]);

  const save = useMutation({
    mutationFn: async ({ body, session: started }: { body: Record<string, unknown>; session: number }) => {
      let areaId = Number(draft.area);
      if (draft.area === NEW_AREA) {
        const area = await postJson<Area>("/api/goals/areas", { name: draft.newArea.trim(), position: areas.length });
        areaId = area.id;
        setCreated(area);
        // Outro rascunho aberto no meio do caminho não recebe a área desta tentativa.
        if (started === session.current) setDraft((current) => ({ ...current, area: String(area.id), newArea: "" }));
        void client.invalidateQueries({ queryKey: goalKeys.areas });
      }
      const payload = { ...body, area_id: areaId };
      return goal
        ? patchJson<Goal>(`/api/goals/${goal.id}`, { expected_revision: baseRevision.current, ...payload })
        : postJson<Goal>("/api/goals", { ...payload, start_date: civilToday(), progress_source: "manual" });
    },
    onSuccess: (saved, variables) => {
      if (variables.session === session.current) {
        // A lista pode remontar a folha antes de o evento nativo close chegar.
        onClose();
        (document.getElementById(`${id}-form-end`) as HTMLElement | null)?.closest("dialog")?.close();
      }
      void client.invalidateQueries({ queryKey: goalKeys.all });
      onSaved?.(saved);
    },
  });
  const busy = save.isPending;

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
    // O prazo é digitado em dia/mês/ano (ou ISO) e vai como ISO para a API.
    const due = draft.due.trim() ? parseDateInput(draft.due) : null;
    const limit = (key: keyof Draft, kind: Unit | "hours" | "BRL" = unit) => numberLimit(draft[key], kind);
    if (!draft.title.trim()) next.title = "Escreva o nome da meta, como “Ler 24 livros em 2026”.";
    if (draft.area === NEW_AREA && !draft.newArea.trim()) next.newArea = "Escreva o nome da área, como “Hobbies”.";
    if (!target || Number(target) <= 0) next.target = limit("target") ?? "Escreva quanto quer chegar, um número maior que zero.";
    if (initial === undefined || (target && initial && Number(initial) > Number(target))) next.initial = limit("initial") ?? "Escreva quanto já fez, até o valor da meta.";
    if (tolerance === undefined) next.tolerance = limit("tolerance") ?? "Escreva um número, como 1.";
    if (weekly === undefined) next.hours = limit("hours", "hours") ?? "Escreva as horas como 4 ou 1,5.";
    if (pace === undefined) next.pace = limit("pace") ?? "Escreva um número, como 0,5.";
    if (money === undefined) next.money = limit("money", "BRL") ?? "Escreva o valor em reais, como 1.400,00.";
    if (draft.due.trim() && !due) next.due = inputError("date");
    if (due && !goal && due < civilToday()) next.due = "Escolha um prazo de hoje em diante.";
    // Na edição a API recusa prazo antes do início; o erro fica no campo, não na frase genérica do servidor.
    if (due && goal && due < goal.start_date) next.due = `O prazo não pode ser antes do início da meta (${brDate(goal.start_date)}).`;
    if (weekly === null && money === null && (!goal || goal.state === "ativa")) {
      next.cost = "Diga quantas horas por semana ou quanto por mês ela pede. Zero vale.";
    }
    if (weekly && Number(weekly) > 0 && !pace && !draft.due.trim()) {
      next.pace = "Com horas por semana e sem prazo, diga quanto avança por semana.";
    }
    setErrors(next);
    if (Object.values(next).some(Boolean)) {
      requestAnimationFrame(() => errorSummary.current?.focus());
      return;
    }
    const minutes = weekly === null ? null : Math.round(Number(weekly) * 60);
    let paceValue: string | null = pace ?? null;
    if (minutes !== null && !paceValue && due) {
      // Sem ritmo escrito, o prazo dá o ritmo por semana: o que falta dividido pelas semanas restantes.
      const days = Math.max(1, (Date.parse(due) - Date.parse(civilToday())) / 86_400_000 + 1);
      const step = ((Number(target) - Number(initial ?? 0)) * 7) / days;
      paceValue = unit === "BRL" ? String(Math.max(1, Math.round(step))) : String(Math.round(step * 1e6) / 1e6);
    }
    save.mutate({
      session: session.current,
      body: {
        title: draft.title.trim(), unit, target, initial_value: initial ?? "0", tolerance: tolerance ?? "0",
        due_date: due, effort_minutes: minutes, contribution_cents: money === null ? null : Number(money),
        pace: paceValue, period_days: paceValue ? 7 : null,
      },
    });
  }

  const serverError = save.error instanceof ApiError
    ? save.error.status === 409 ? "A meta mudou em outra aba. Feche e abra de novo para ver a versão atual." : save.error.message
    : save.error ? "Não foi possível salvar a meta. Tente de novo." : null;
  const field = (key: keyof Draft, label: string, hint?: string, props: Record<string, unknown> = {}) => (
    <div className="field">
      <label className="field__label" htmlFor={`${id}-${key}`}>{label}</label>
      {/* Só leitura enquanto grava: o que for digitado depois não se perde quando a folha fecha. */}
      <input id={`${id}-${key}`} className="field__control" value={draft[key]} onChange={set(key)} autoComplete="off" readOnly={busy}
        aria-invalid={errors[key] ? true : undefined}
        aria-describedby={[hint && `${id}-${key}-hint`, errors[key] && `${id}-${key}-erro`].filter(Boolean).join(" ") || undefined}
        {...props} />
      {hint && <p className="field__hint" id={`${id}-${key}-hint`}>{hint}</p>}
      {errors[key] && <p className="field__error" id={`${id}-${key}-erro`}><Icon name="i-erro" />{errors[key]}</p>}
    </div>
  );
  const money = draft.unit === "BRL";
  const areaOptions = areas.filter((area) => !area.archived || area.id === goal?.area_id);
  if (created && !areas.some((area) => area.id === created.id)) areaOptions.push(created);

  return (
    <Sheet open={open} title={goal ? "Mudar a meta" : "Nova meta"} onClose={onClose} onSubmit={submit} busy={busy}>
      {Object.values(errors).some(Boolean) && <p ref={errorSummary} tabIndex={-1} className="notice notice--attention" role="alert">Confira os campos indicados antes de salvar a meta.</p>}
      <div className="field">
        <label className="field__label" htmlFor={`${id}-area`}>Área da vida</label>
        <select id={`${id}-area`} className="field__control" value={draft.area} onChange={set("area")} disabled={busy}>
          {/* A área arquivada só aparece na meta que já está nela, como na tarefa (C-1). */}
          {areaOptions.map((area) =>
            <option key={area.id} value={area.id}>{area.archived ? `${area.name} (arquivada)` : area.name}</option>)}
          <option value={NEW_AREA}>Nova área…</option>
        </select>
      </div>
      {draft.area === NEW_AREA && field("newArea", "Nome da área", undefined, { maxLength: 120 })}
      {field("title", "Meta", undefined, { maxLength: 500 })}
      <div className="field">
        <label className="field__label" htmlFor={`${id}-unit`}>Conta em</label>
        <select id={`${id}-unit`} className="field__control" value={draft.unit} onChange={set("unit")} disabled={busy}>
          {UNIT_OPTIONS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </div>
      <div className="goal-sheet__pair">
        {field("target", money ? "Chegar a (R$)" : "Chegar a", undefined, { inputMode: "decimal" })}
        {field("initial", money ? "Já tem (R$)" : "Já fez", undefined, { inputMode: "decimal" })}
      </div>
      {/* Dia/mês/ano como nos outros campos de data digitados (FormInput); o seletor nativo segue a
          língua do navegador e mostrava mm/dd/aaaa no meio da tela em português. */}
      <FormInput id={`${id}-due`} label="Prazo (opcional)" kind="date" value={draft.due} readOnly={busy} optional
        onChange={(value) => set("due")({ target: { value } })} error={errors.due} />
      <fieldset className="goal-sheet__cost" aria-describedby={errors.cost ? `${id}-cost-erro` : undefined}>
        <legend className="field__label">Quanto pede</legend>
        <div className="goal-sheet__pair">
          {field("hours", "Horas por semana", undefined, { inputMode: "decimal" })}
          {field("money", "Reais por mês", undefined, { inputMode: "decimal" })}
        </div>
        {errors.cost && <p className="field__error" id={`${id}-cost-erro`} role="alert"><Icon name="i-erro" />{errors.cost}</p>}
      </fieldset>
      {field("pace", money ? "Avança por semana (R$)" : "Avança por semana", "Opcional com prazo: o prazo já dá o ritmo. Sem prazo e sem ritmo, a meta nunca fica atrás.", { inputMode: "decimal" })}
      {field("tolerance", "Ainda conta como no ritmo até", "Quanto pode ficar para cada lado.", { inputMode: "decimal" })}
      {serverError && <p className="notice notice--attention" role="alert">{serverError}</p>}
      <div className="sheet__actions" id={`${id}-form-end`}>
        <Button variant="primary" type="submit" aria-disabled={busy || undefined}>{busy ? "Salvando a meta…" : goal ? "Salvar a meta" : "Criar a meta"}</Button>
        <Button variant="ghost" aria-disabled={busy || undefined} onClick={closeSheet}>Cancelar</Button>
      </div>
    </Sheet>
  );
}
