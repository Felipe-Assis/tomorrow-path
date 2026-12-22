import { useRef, useState, type CSSProperties } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiError, putJson, request } from "../../api/client";
import type { components } from "../../api/types";
import type { Settings } from "../../api/settings";
import Button, { ButtonLink } from "../../components/Button";
import { day, money, readStatus } from "./model";
import { AllocationEditor, allocationPart, allocationSource } from "./GoalAllocation";

type Portfolio = components["schemas"]["PortfolioOut"];
type Pair = Pick<Portfolio["options"][number], "account_id" | "asset_id">;
const key = (pair: Pair) => `${pair.account_id}-${pair.asset_id}`;

function Selection({ data, close }: { data: Portfolio; close: (saved?: boolean) => void }) {
  const client = useQueryClient();
  const [selected, setSelected] = useState(() => new Set(data.pairs.map(key)));
  const [revision, setRevision] = useState(data.revision);
  const [splitting, setSplitting] = useState<Portfolio["options"][number] | null>(null);
  const [divisionSaved, setDivisionSaved] = useState(false);
  const save = useMutation({
    mutationFn: () => putJson<Portfolio>(`/api/goals/${data.goal_id}/portfolio`, {
      expected_revision: revision,
      pairs: data.options.filter(p => selected.has(key(p))).map(({ account_id, asset_id }) => {
        const fraction = data.pairs.find(p => p.account_id === account_id && p.asset_id === asset_id)?.fraction;
        return { account_id, asset_id, ...(fraction !== undefined && Number(fraction) !== 1 ? { fraction } : {}) };
      }),
    }),
    onSuccess: async result => {
      // Uma leitura pedida antes de salvar traria a seleção antiga de volta.
      await client.cancelQueries({ queryKey: ["goal-portfolio", data.goal_id] });
      client.setQueryData(["goal-portfolio", data.goal_id], result);
      void client.invalidateQueries({ queryKey: ["goals"] });
      close(true);
    },
  });
  const conflict = save.error instanceof ApiError && save.error.status === 409;
  if (splitting) return <AllocationEditor option={splitting} close={saved => {
    const fresh = client.getQueryData<Portfolio>(["goal-portfolio", data.goal_id]);
    if (fresh) {
      setRevision(fresh.revision);
      setSelected(current => {
        const next = new Set(current);
        if (fresh.pairs.some(pair => key(pair) === key(splitting))) next.add(key(splitting));
        else next.delete(key(splitting));
        return next;
      });
    }
    const openerId = `allocation-${data.goal_id}-${key(splitting)}`;
    setSplitting(null);
    setDivisionSaved(!!saved);
    requestAnimationFrame(() => (document.getElementById(openerId) ?? document.getElementById(`reserve-selection-${data.goal_id}`))?.focus());
  }} />;
  return <form className="investments__selection" noValidate onSubmit={event => { event.preventDefault(); if (!save.isPending && !conflict) save.mutate(); }}>
    <fieldset disabled={save.isPending}><legend id={`reserve-selection-${data.goal_id}`} tabIndex={-1}>Investimentos da reserva</legend>
      {data.options.map(option => <div key={key(option)}>
        <label className="investments__choice">
          <input type="checkbox" checked={selected.has(key(option))} disabled={(option.allocations?.length ?? 0) > 1 || (option.primary_goal_id !== null && option.primary_goal_id !== data.goal_id)} onChange={event => setSelected(current => { const next = new Set(current); if (event.target.checked) next.add(key(option)); else next.delete(key(option)); return next; })} />
          <span>{option.account_name} · {option.asset_name}{option.archived && " · arquivado"}{(option.allocations?.length ?? 0) > 1 ? ` · dividido entre ${option.allocations?.length} metas, mude pela divisão` : option.primary_goal_id !== null && option.primary_goal_id !== data.goal_id && " · já ligado a outra meta"}</span>
        </label>
        {data.pairs.find(p => key(p) === key(option))?.fraction !== undefined && <p>{allocationPart(data.pairs.find(p => key(p) === key(option))!.fraction)}</p>}
        <Button id={`allocation-${data.goal_id}-${key(option)}`} variant="ghost" onClick={() => { setDivisionSaved(false); setSplitting(option); }}>Dividir entre metas<span className="visually-hidden"> · {option.account_name} · {option.asset_name}</span></Button>
      </div>)}
      {!data.options.length && <p>Importe um arquivo ou informe um saldo para escolher os investimentos.</p>}
    </fieldset>
    <p role="status">{divisionSaved ? "Divisão salva." : ""}</p>
    {save.isError && <p role="alert">{conflict ? "A meta ou os investimentos mudaram. Feche a seleção e atualize a reserva antes de tentar de novo." : "Não foi possível salvar os investimentos da reserva. Tente de novo."}</p>}
    <div className="investments__selection-actions"><Button type="submit" disabled={save.isPending || conflict}>Salvar investimentos da reserva</Button><Button disabled={save.isPending} onClick={() => close()}>Fechar seleção</Button></div>
  </form>;
}

/** Sem `today`, a carteira está sendo lida de novo: a edição continua, e os valores anteriores saem da tela. */
export default function PortfolioGoal({ settings, settingsError, today, onEdit }: { settings?: Settings; settingsError: boolean; today?: string; onEdit: () => void }) {
  const goalId = settings?.reserve_goal_id;
  const query = useQuery({ queryKey: ["goal-portfolio", goalId], queryFn: () => request<Portfolio>(`/api/goals/${goalId}/portfolio`), enabled: !!goalId, retry: false });
  const [editing, setEditing] = useState(false);
  const [saved, setSaved] = useState(false);
  const opener = useRef<HTMLButtonElement>(null);
  const data = query.data;
  const shown = today ? data : undefined;
  const percent = data?.guardado_cents != null ? Math.max(0, Math.min(100, data.guardado_cents / data.target_cents * 100)) : null;
  // Crítica de design da 3.7: os números vêm antes das ações (manchete → dado → ação, N1 P8) e as
  // ações ficam numa linha só; o ritmo usa a pílula com ícone (MASTER invariante 5).
  return <section aria-labelledby="reserve-title" className="investments__reserve">
    <h2 id="reserve-title">Reserva de emergência</h2>
    {!goalId && <>
      <p>{settings?.reserve_target_cents == null ? "Valor alvo ainda não definido." : `Valor alvo ${money(settings.reserve_target_cents)}.`}</p>
      <p>Ainda não está ligada aos investimentos.</p>
      <ButtonLink to="/ajustes/aparencia">Ajustar o valor alvo</ButtonLink>
    </>}
    {(settingsError || query.isError) && <p role="alert">Não foi possível atualizar a reserva. {shown ? "Mostrando a última leitura." : "Tente atualizar de novo."}</p>}
    {goalId && query.fetchStatus !== "idle" && <p role="status">{readStatus({ data: shown, fetchStatus: query.fetchStatus, isError: query.isError }, "Carregando a reserva…")}</p>}
    {data && today && <>
      {data.guardado_cents === null ? <p>O guardado ainda está sem dado.</p> : <>
        <p><b className="investments__money">{money(data.guardado_cents)}</b> guardados de {money(data.target_cents)}{data.contribution_cents !== null && `, com ${money(data.contribution_cents)} por mês`}.</p>
        <div className="investments__bar" aria-hidden="true"><span style={{ "--share": `${percent}%` } as CSSProperties} /></div>
      </>}
      {data.pairs.length ? <>
        <p>{data.vale_hoje_cents === null ? "O valor de hoje está sem dado." : `Hoje vale ${money(data.vale_hoje_cents)}.`} A meta conta o que você guardou.</p>
        <p className="investments__source">{data.options.filter(option => data.pairs.some(pair => key(pair) === key(option))).map(option => allocationSource(option, data.pairs.find(pair => key(pair) === key(option))?.fraction)).join("; ")}</p>
        {data.month_saved_cents !== null && <p className="investments__month">{money(data.month_saved_cents)} guardados neste mês
          {data.month_status === "no_ritmo" && <span className="status-pill status-pill--progress"><svg className="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="8.5" /><path d="M12 3.5a8.5 8.5 0 0 1 0 17z" fill="currentColor" stroke="none" /></svg>No ritmo</span>}
        </p>}
      </> : <p>Ainda não está ligada aos investimentos.</p>}
      {data.stale && <p>Sem atualização. Falta dado de um investimento ligado à reserva.</p>}
      {data.observed_at && <p className="investments__source">Última observação de {day(data.observed_at, today)}{data.quality === "estimated" ? " · estimado" : ""}.</p>}
      {data.has_crypto && <p>A parte em cripto vale mais ou menos conforme o preço.</p>}
    </>}
    {goalId && <div className="investments__reserve-actions">
      <ButtonLink to={`/metas/${goalId}`}>Ver a meta</ButtonLink>
      {data && <Button ref={opener} aria-expanded={editing} aria-disabled={editing} onClick={() => { if (!editing) { setSaved(false); setEditing(true); onEdit(); } }}>Escolher os investimentos da reserva</Button>}
      <Button variant="ghost" disabled={query.isFetching || editing} onClick={() => void query.refetch()}>Atualizar reserva</Button>
    </div>}
    {data && editing && <Selection data={data} close={didSave => { setEditing(false); setSaved(!!didSave); opener.current?.focus(); }} />}
    {data && <p role="status">{saved ? "Investimentos da reserva salvos." : ""}</p>}
  </section>;
}
