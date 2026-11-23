// Dinheiro › Limites (F-18; 03 §4.1, §5.6 e §6). Só categorias de saída; o consumo vem do servidor
// pelo mês de competência, sem transferências. Passou do limite: ícone, texto e hachura (MASTER inv. 21).
import { useEffect, useRef, useState, type CSSProperties, type FormEvent } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { ApiError, del, putJson } from "../../../api/client";
import { currentMonth, monthLabel, parseMonth } from "../../../app/month";
import { Icon } from "../../../app/Icons";
import Button from "../../../components/Button";
import EmptyState from "../../../components/EmptyState";
import PageHeader from "../../../components/PageHeader";
import { categorySlug } from "../../Mes/model";
import { useCategories, useLimits, useRefreshMoney } from "../api";
import { centsInput, ledgerFilters, limitLine, limitsHeadline, money, shiftMonth, type Category, type Limit } from "../model";
import { FieldError, LoadState, MoneyNav, Sheet, SheetActions } from "../shared";

type Focus = { current: (() => HTMLElement | null) | null };

function LimitSheet({ month, limit, categories, onClose, saved, returnFocus }: {
  month: string; limit?: Limit; categories: Category[]; onClose: () => void; saved: (text: string, removed?: boolean) => void; returnFocus: Focus;
}) {
  const options = categories.filter((item) => item.type === "despesa" && !item.archived_at);
  const [category, setCategory] = useState(limit ? String(limit.category_id) : "");
  const [value, setValue] = useState(limit ? money(limit.limit_cents).replace("R$ ", "") : "");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  const name = categories.find((item) => item.id === limit?.category_id)?.name ?? "a categoria";

  async function submit(event: FormEvent, close: () => void) {
    event.preventDefault();
    if (busy) return;
    const cents = centsInput(value);
    const problems: Record<string, string> = {};
    if (!category) problems.category = "Escolha a categoria de saída.";
    if (cents === null) problems.value = "Use só números, como 1.600 ou 1.600,00.";
    setErrors(problems);
    if (Object.keys(problems).length) { form.current?.querySelector<HTMLElement>(`[name="${Object.keys(problems)[0]}"]`)?.focus(); return; }
    setBusy(true); setError("");
    try {
      await putJson(`/api/money/limits/${month}/${category}`, { limit_cents: cents, expected_revision: limit && String(limit.category_id) === category ? limit.revision : 0 });
      saved("Limite salvo."); close();
    } catch (failure) {
      setError(failure instanceof ApiError ? failure.message : "Não foi possível salvar o limite. Tente de novo.");
    } finally { setBusy(false); }
  }
  async function remove(close: () => void) {
    if (!limit || busy) return;
    setBusy(true); setError("");
    try {
      await del(`/api/money/limits/${month}/${limit.category_id}?expected_revision=${limit.revision}`);
      saved("Limite removido.", true); close();
    } catch (failure) {
      setError(failure instanceof ApiError ? failure.message : "Não foi possível remover o limite. Tente de novo.");
    } finally { setBusy(false); }
  }
  const describe = (key: string) => ({ id: `limit-${key}`, name: key, "aria-invalid": Boolean(errors[key]) || undefined, "aria-describedby": errors[key] ? `limit-${key}-error` : undefined });

  return <Sheet title={limit ? `Limite de ${name}` : "Definir limite"} onClose={onClose} busy={busy} returnFocus={returnFocus}>
    {(close) => <form ref={form} onSubmit={(event) => void submit(event, close)} noValidate aria-busy={busy}>
      {!limit && <div className="field"><label className="field__label" htmlFor="limit-category">Categoria</label>
        <select {...describe("category")} className="field__control" value={category} onChange={(event) => setCategory(event.target.value)}>
          <option value="">Escolha a categoria</option>
          {options.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
        <p className="field__hint">O limite fica na categoria principal ou nas que estão dentro dela, nunca nas duas.</p>
        <FieldError id="limit-category-error" message={errors.category} /></div>}
      <div className="field"><label className="field__label" htmlFor="limit-value">Limite do mês</label>
        <input {...describe("value")} className="field__control field__control--money" inputMode="decimal" autoComplete="off" placeholder="0,00" value={value} onChange={(event) => setValue(event.target.value)} />
        <FieldError id="limit-value-error" message={errors.value} /></div>
      {error && <p className="notice notice--attention" role="alert"><Icon name="i-atencao" />{error}</p>}
      <SheetActions close={close} busy={busy}>
        <Button type="submit" variant="primary" aria-disabled={busy || undefined}>{busy ? "Salvando…" : "Salvar limite"}</Button>
        {limit && <Button aria-disabled={busy || undefined} onClick={() => void remove(close)}>Remover limite</Button>}
      </SheetActions>
    </form>}
  </Sheet>;
}

export default function Limites() {
  const location = useLocation();
  const navigate = useNavigate();
  const month = ledgerFilters(new URLSearchParams(location.search), currentMonth(new Date())).month;
  const label = monthLabel(parseMonth(month)!);
  const limits = useLimits(month);
  const categories = useCategories();
  const refresh = useRefreshMoney();
  const [editing, setEditing] = useState<{ limit?: Limit } | null>(null);
  const [status, setStatus] = useState("");
  const addButton = useRef<HTMLButtonElement>(null);
  const returnFocus = useRef<(() => HTMLElement | null) | null>(null);
  const names = new Map((categories.data ?? []).map((item) => [item.id, item.name]));
  const items = [...(limits.data?.items ?? [])].sort((a, b) => b.exceeded_cents - a.exceeded_cents || (names.get(a.category_id) ?? "").localeCompare(names.get(b.category_id) ?? "", "pt-BR"));
  const ready = limits.data && categories.data;
  const title = ready ? limitsHeadline(items, names, label.name) : "Limites";
  useEffect(() => { document.title = `${title} · TomorrowPath`; }, [title]);
  const open = (limit?: Limit) => { returnFocus.current = null; setEditing({ limit }); };
  const flow = limits.data?.flow;
  const toolbar = <div className="money-month">
    <Button aria-label="Mês anterior" disabled={month === "0002-01"} onClick={() => navigate({ search: `?mes=${shiftMonth(month, -1)}` })}>‹</Button>
    <h2>{label.full}</h2>
    <Button aria-label="Próximo mês" disabled={month === "9998-12"} onClick={() => navigate({ search: `?mes=${shiftMonth(month, 1)}` })}>›</Button>
  </div>;

  return <>
    <PageHeader kicker={`Dinheiro · ${label.full}`} title={title} long={Boolean(ready)}
      sub={ready && flow ? `Saídas revisadas ${money(flow.saidas_cents)}${flow.saidas_pendentes_cents ? ` · ${money(Math.abs(flow.saidas_pendentes_cents))} para revisar` : ""}` : undefined} />
    <div className="money">
      <MoneyNav />
      {toolbar}
      <LoadState queries={[limits, categories]} what="os limites" staleTitle="Limites desatualizados" />
      {ready && !items.length && <EmptyState art="02-dinheiro-sem-importacao" title={`Nenhum limite em ${label.name}`} action={{ label: "Definir limite", onClick: () => open() }}>
        Um limite mostra quanto ainda cabe gastar numa categoria de saída até o fim do mês.
      </EmptyState>}
      {ready && items.length > 0 && <>
        <section className="next-step" aria-labelledby="limits-next">
          <div className="next-step__body"><h2 id="limits-next" className="next-step__title">Definir o limite de outra categoria</h2>
            <p className="next-step__meta">Só saídas do mês, sem transferências. A hachura inclui o que falta revisar.</p>
            <p className="money-status" role="status">{status}</p></div>
          <div className="next-step__actions"><Button ref={addButton} variant="primary" onClick={() => open()}>Definir limite</Button></div>
        </section>
        <ul className="money-list limits" aria-label={`Limites de ${label.name}`}>{items.map((item) => {
          const name = names.get(item.category_id) ?? "Categoria arquivada";
          const pending = Math.max(0, item.pending_cents);
          const total = Math.max(item.limit_cents, Number(BigInt(item.spent_cents) + BigInt(pending))) || 1;
          const inside = Math.min(item.spent_cents, item.limit_cents);
          return <li key={item.category_id}>
            <div className="money-list__main">
              <span className="money-list__name">{name}</span>
              <span className="tabular-nums">{money(item.spent_cents)} revisados de {money(item.limit_cents)}</span>
            </div>
            <Button variant="ghost" aria-label={`Editar o limite de ${name}`} onClick={() => open(item)}>Editar</Button>
            <span className="limit-bar" data-cat={categorySlug(name)} role="img" aria-label={`${name}: ${money(item.spent_cents)} revisados de ${money(item.limit_cents)}, ${money(pending)} para revisar, ${limitLine(item).toLowerCase()}`}>
              {inside > 0 && <span className="limit-bar__in" style={{ width: `${inside / total * 100}%` } as CSSProperties} />}
              {item.exceeded_cents > 0 && <span className="limit-bar__over" style={{ width: `${item.exceeded_cents / total * 100}%` } as CSSProperties} />}
              {pending > 0 && <span className="limit-bar__over" style={{ width: `${pending / total * 100}%` } as CSSProperties} />}
            </span>
            <span className="limits__line">{(item.exceeded_cents > 0 || pending > 0) && <Icon name="i-atencao" />}{limitLine(item)}</span>
            {item.pending_cents !== 0 && <span className="money-note">{money(Math.abs(item.pending_cents))} para revisar</span>}
          </li>;
        })}</ul>
      </>}
    </div>
    {editing && categories.data && <LimitSheet month={month} limit={editing.limit} categories={categories.data} returnFocus={returnFocus} onClose={() => setEditing(null)} saved={(text, removed) => {
      setStatus(text);
      if (removed) returnFocus.current = () => addButton.current;
      void refresh();
    }} />}
  </>;
}
