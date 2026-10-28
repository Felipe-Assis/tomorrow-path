import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiError, putJson, request } from "../../api/client";
import type { components } from "../../api/types";
import Button from "../../components/Button";
import { useGoals } from "../Metas/api";
import Sheet from "../Metas/Sheet";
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

export function allocationPart(fraction: string): string {
  return `Parte desta meta (%): ${allocationPercent(fraction).replace(".", ",")}%`;
}

export function allocationSource(option: Option, fraction = "1"): string {
  return `${option.asset_name} · ${option.account_name}${fraction !== "1" ? ` · ${allocationPercent(fraction).replace(".", ",")}%` : ""}`;
}

// Percentual digitado vira milionésimos inteiros da fração, sem ponto flutuante.
function fractionUnits(text: string): number | null {
  if (!/^\d{1,3}([.,]\d{1,4})?$/.test(text)) return null;
  const [whole, part = ""] = text.replace(",", ".").split(".");
  const units = Number(whole) * 10000 + Number(part.padEnd(4, "0"));
  return units > 0 && units <= 1000000 ? units : null;
}

export function AllocationEditor({ option, goalId, close }: { option: Option; goalId?: number; close: (saved?: boolean) => void }) {
  const client = useQueryClient();
  const goals = useGoals();
  const [initial] = useState(() => option.allocations ?? []);
  const [values, setValues] = useState<Record<number, string>>(() => {
    const values = Object.fromEntries(initial.map(a => [a.goal_id, allocationPercent(a.fraction)]));
    if (goalId && values[goalId] === undefined && !option.archived) values[goalId] = "";
    return values;
  });
  const [invalid, setInvalid] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    const frame = requestAnimationFrame(() => form.current?.querySelector("legend")?.focus());
    return () => cancelAnimationFrame(frame);
  }, []);
  const entries = Object.entries(values).map(([id, value]) => ({ goal_id: Number(id), units: fractionUnits(value) }));
  const sum = entries.reduce((sum, a) => sum + (a.units ?? 0), 0);
  const sumPercent = (sum / 10000).toLocaleString("pt-BR", { maximumFractionDigits: 4 });
  const valid = entries.length === 0 || (entries.every(a => a.units !== null) && sum === 1000000);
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
  const available = (goals.data?.filter(g => g.unit === "BRL"
    && (initial.some(a => a.goal_id === g.id) || (!option.archived && (g.state === "ativa" || g.state === "pausada")))) ?? [])
    .sort((a, b) => Number(b.id === goalId) - Number(a.id === goalId));
  async function finish() {
    if (conflict) await Promise.all([client.invalidateQueries({ queryKey: ["goal-portfolio"] }), client.invalidateQueries({ queryKey: ["goals"] })]);
    close();
  }
  return <form ref={form} className="investments__selection" noValidate onSubmit={event => {
    event.preventDefault();
    if (!valid) { setInvalid(true); form.current?.querySelector<HTMLInputElement>('input[type="text"]')?.focus(); return; }
    if (!save.isPending && !conflict) save.mutate();
  }}>
    <fieldset disabled={save.isPending || goals.isPending || goals.isError || conflict}>
      <legend tabIndex={-1}>Dividir entre metas</legend>
      <p>{allocationSource(option)}</p>
      {option.archived && <p>Investimento arquivado. Desmarque as metas para retirar a divisão.</p>}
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
          <span>Parte desta meta (%)<span className="visually-hidden"> · {g.title}</span></span>
          <input type="text" inputMode="decimal" maxLength={8} readOnly={option.archived} value={values[g.id]} aria-invalid={invalid || undefined} aria-describedby={invalid ? "allocation-error" : undefined} onChange={event => { setValues(current => ({ ...current, [g.id]: event.target.value })); setInvalid(false); }} />
        </label>}
      </div>)}
    </fieldset>
    <p aria-live="polite">Soma: {sumPercent}% de 100%</p>
    {invalid && <p id="allocation-error" role="alert">A soma precisa dar 100%.</p>}
    {save.isError && <p role="alert">{conflict ? "A meta ou os investimentos mudaram. Feche a seleção para recarregar a divisão e conferir os percentuais." : "Não foi possível salvar. Tente de novo."}</p>}
    <div className="investments__selection-actions">
      <Button type="submit" disabled={save.isPending || goals.isPending || goals.isError || conflict || (option.archived && entries.length > 0)}>Salvar a divisão</Button>
      <Button disabled={save.isPending} onClick={() => void finish()}>Fechar seleção</Button>
    </div>
  </form>;
}

export default function GoalAllocations({ goalId, canLink }: { goalId: number; canLink: boolean }) {
  const query = useQuery({ queryKey: ["goal-portfolio", goalId], queryFn: () => request<Portfolio>(`/api/goals/${goalId}/portfolio`), retry: false });
  const [editing, setEditing] = useState<Option | null>(null);
  const [saved, setSaved] = useState(false);
  const [choosing, setChoosing] = useState(false);
  const opener = useRef<HTMLButtonElement | null>(null);
  const linked = query.data?.options.filter(option => query.data.pairs.some(p => p.account_id === option.account_id && p.asset_id === option.asset_id)) ?? [];
  const unlinked = query.data?.options.filter(option => !linked.includes(option)) ?? [];
  const isLinked = editing && linked.some(option => option.account_id === editing.account_id && option.asset_id === editing.asset_id);
  function editor(option: Option) {
    return <AllocationEditor option={option} goalId={goalId} close={didSave => {
      setEditing(null); setSaved(!!didSave);
      requestAnimationFrame(() => {
        const target = opener.current?.isConnected ? opener.current : document.getElementById(`link-investment-${goalId}`) ?? document.getElementById("vem");
        target?.focus();
      });
    }} />;
  }
  return <div className="investments__selection">
    {query.isPending && <p role="status">Carregando…</p>}
    {query.isError && <p role="alert">Não foi possível atualizar. {query.data ? "Mostrando a última leitura." : "Tente de novo."}</p>}
    {linked.map(option => <div key={`${option.account_id}-${option.asset_id}`}>
      <p>{allocationSource(option, query.data?.pairs.find(p => p.account_id === option.account_id && p.asset_id === option.asset_id)?.fraction)}</p>
      <p>{allocationPart(query.data?.pairs.find(p => p.account_id === option.account_id && p.asset_id === option.asset_id)?.fraction ?? "1")}</p>
      <Button variant="ghost" disabled={editing !== null} onClick={event => { opener.current = event.currentTarget; setSaved(false); setEditing(option); }}>Mudar a divisão<span className="visually-hidden"> · {option.account_name} · {option.asset_name}</span></Button>
      {editing?.account_id === option.account_id && editing.asset_id === option.asset_id && editor(editing)}
    </div>)}
    {query.data && canLink && <Button id={`link-investment-${goalId}`} disabled={editing !== null} onClick={event => { opener.current = event.currentTarget; setSaved(false); setChoosing(true); }}>Ligar a um investimento</Button>}
    {editing && !isLinked && editor(editing)}
    <Sheet open={choosing} title="Ligar a um investimento" onClose={() => setChoosing(false)}>
      {choosing && <>
      <ul className="choice-list investments__choices">{unlinked.map(option => <li key={`${option.account_id}-${option.asset_id}`}>
        <Button variant="ghost" onClick={() => { setChoosing(false); setEditing(option); }}>{allocationSource(option)}</Button>
      </li>)}</ul>
      {!unlinked.length && <p>Importe um arquivo ou informe um saldo para escolher os investimentos.</p>}
      <Button onClick={() => setChoosing(false)}>Fechar seleção</Button>
      </>}
    </Sheet>
    <p role="status">{saved ? "Divisão salva." : ""}</p>
  </div>;
}
