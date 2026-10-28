import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiError, putJson, request } from "../../api/client";
import type { components } from "../../api/types";
import Button from "../../components/Button";
import { useGoals } from "../Metas/api";
import "./Investimentos.css";

type Option = components["schemas"]["PortfolioOption"];
type Portfolio = components["schemas"]["PortfolioOut"];

export function allocationPercent(fraction: string): string {
  const [whole, part = ""] = fraction.split(".");
  const digits = `${whole}${part.padEnd(6, "0")}`;
  const integer = String(Number(digits.slice(0, -4)));
  const decimal = digits.slice(-4).replace(/0+$/, "");
  return decimal ? `${integer}.${decimal}` : integer;
}

// Percentual digitado vira milionésimos inteiros da fração, sem ponto flutuante.
function fractionUnits(text: string): number | null {
  if (!/^\d{1,3}([.,]\d{1,4})?$/.test(text)) return null;
  const [whole, part = ""] = text.replace(",", ".").split(".");
  const units = Number(whole) * 10000 + Number(part.padEnd(4, "0"));
  return units > 0 && units <= 1000000 ? units : null;
}

export function AllocationEditor({ option, close }: { option: Option; close: (saved?: boolean) => void }) {
  const client = useQueryClient();
  const goals = useGoals();
  const [initial] = useState(() => option.allocations ?? []);
  const [values, setValues] = useState<Record<number, string>>(() => Object.fromEntries(initial.map(a => [a.goal_id, allocationPercent(a.fraction)])));
  const [invalid, setInvalid] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => { form.current?.querySelector("legend")?.focus(); }, []);
  const entries = Object.entries(values).map(([id, value]) => ({ goal_id: Number(id), units: fractionUnits(value) }));
  const valid = entries.length > 0 && entries.every(a => a.units !== null) && entries.reduce((sum, a) => sum + (a.units ?? 0), 0) === 1000000;
  const save = useMutation({
    mutationFn: () => putJson<Portfolio[]>("/api/goals/portfolio/allocation", {
      account_id: option.account_id,
      asset_id: option.asset_id,
      allocations: entries.map(({ goal_id, units }) => ({
        goal_id,
        expected_revision: initial.find(a => a.goal_id === goal_id)?.expected_revision ?? goals.data?.find(g => g.id === goal_id)?.revision,
        fraction: units === 1000000 ? "1" : `0.${String(units).padStart(6, "0")}`,
      })),
      removed: initial.filter(a => values[a.goal_id] === undefined).map(({ goal_id, expected_revision }) => ({ goal_id, expected_revision })),
    }),
    onSuccess: async () => {
      await Promise.all([client.invalidateQueries({ queryKey: ["goal-portfolio"] }), client.invalidateQueries({ queryKey: ["goals"] })]);
      close(true);
    },
  });
  const conflict = save.error instanceof ApiError && save.error.status === 409;
  const available = goals.data?.filter(g => g.unit === "BRL") ?? [];
  return <form ref={form} className="investments__selection" noValidate onSubmit={event => {
    event.preventDefault();
    if (!valid) { setInvalid(true); form.current?.querySelector<HTMLInputElement>('input[type="text"]')?.focus(); return; }
    if (!save.isPending && !conflict) save.mutate();
  }}>
    <fieldset disabled={save.isPending || goals.isFetching || goals.isError || conflict}>
      <legend tabIndex={-1}>Dividir entre metas · {option.account_name} · {option.asset_name}</legend>
      {goals.isPending && <p role="status">Carregando…</p>}
      {goals.isError && <p role="alert">Não foi possível atualizar. Tente de novo.</p>}
      {available.map(g => <div className="investments__allocation-row" key={g.id}>
        <label className="investments__choice">
          <input type="checkbox" checked={values[g.id] !== undefined} onChange={event => {
            setInvalid(false);
            setValues(current => { const next = { ...current }; if (event.target.checked) next[g.id] = ""; else delete next[g.id]; return next; });
          }} />
          <span>{g.title}</span>
        </label>
        {values[g.id] !== undefined && <label className="investments__allocation-field">
          <span>Percentual (%) · {g.title}</span>
          <input type="text" inputMode="decimal" maxLength={8} value={values[g.id]} aria-invalid={invalid || undefined} aria-describedby={invalid ? "allocation-error" : undefined} onChange={event => { setValues(current => ({ ...current, [g.id]: event.target.value })); setInvalid(false); }} />
        </label>}
      </div>)}
    </fieldset>
    {invalid && <p id="allocation-error" role="alert">A soma precisa dar 100%.</p>}
    {save.isError && <p role="alert">{conflict ? "A meta ou os investimentos mudaram. Feche a seleção e atualize antes de tentar de novo." : "Não foi possível salvar. Tente de novo."}</p>}
    <div className="investments__selection-actions">
      <Button type="submit" disabled={save.isPending || goals.isFetching || goals.isError || conflict}>Salvar</Button>
      <Button disabled={save.isPending} onClick={() => close()}>Fechar seleção</Button>
    </div>
  </form>;
}

export default function GoalAllocations({ goalId }: { goalId: number }) {
  const query = useQuery({ queryKey: ["goal-portfolio", goalId], queryFn: () => request<Portfolio>(`/api/goals/${goalId}/portfolio`), retry: false });
  const [editing, setEditing] = useState<Option | null>(null);
  const [saved, setSaved] = useState(false);
  const opener = useRef<HTMLButtonElement | null>(null);
  return <div className="investments__selection">
    {query.isPending && <p role="status">Carregando…</p>}
    {query.isError && <p role="alert">Não foi possível atualizar. {query.data ? "Mostrando a última leitura." : "Tente de novo."}</p>}
    {query.data?.options.map(option => <div key={`${option.account_id}-${option.asset_id}`}>
      <p>{option.account_name} · {option.asset_name}{query.data.pairs.find(p => p.account_id === option.account_id && p.asset_id === option.asset_id) && ` · ${allocationPercent(query.data.pairs.find(p => p.account_id === option.account_id && p.asset_id === option.asset_id)?.fraction ?? "1")}%`}</p>
      <Button disabled={editing !== null} onClick={event => { opener.current = event.currentTarget; setSaved(false); setEditing(option); }}>Dividir entre metas<span className="visually-hidden"> · {option.account_name} · {option.asset_name}</span></Button>
    </div>)}
    {query.data?.options.length === 0 && <p>Importe um arquivo ou informe um saldo para escolher os investimentos.</p>}
    {editing && <AllocationEditor option={editing} close={didSave => { setEditing(null); setSaved(!!didSave); requestAnimationFrame(() => opener.current?.focus()); }} />}
    <p role="status">{saved ? "Salvo." : ""}</p>
  </div>;
}
