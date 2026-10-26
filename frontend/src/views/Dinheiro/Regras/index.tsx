// Dinheiro › Regras (F-16; 03 §4.1 e §6). Primeira regra aplicável vence; ao salvar, a prévia do
// alcance mostra só lançamentos para revisar, e aplicar exige a prévia aprovada (preview → apply).
import { useEffect, useRef, useState, type FormEvent } from "react";
import { ApiError, patchJson, postJson } from "../../../api/client";
import { currentMonth, monthLabel, parseMonth } from "../../../app/month";
import { Icon } from "../../../app/Icons";
import Button from "../../../components/Button";
import EmptyState from "../../../components/EmptyState";
import PageHeader from "../../../components/PageHeader";
import { applyRule, previewRule, useAccounts, useCategories, useCoverage, useRefreshMoney, useRules, type RulePreview } from "../api";
import { plural, reach, ruleSentence, type Account, type Category, type Rule } from "../model";
import { FieldError, LoadState, MoneyNav, Pill, Sheet, SheetActions } from "../shared";

type Focus = { current: (() => HTMLElement | null) | null };

function RuleSheet({ rule, categories, accounts, onClose, saved, returnFocus }: {
  rule?: Rule; categories: Category[]; accounts: Account[]; onClose: () => void; saved: (text: string) => void; returnFocus: Focus;
}) {
  const [description, setDescription] = useState(rule?.description ?? "");
  const [mode, setMode] = useState<Rule["match_mode"]>(rule?.match_mode ?? "contains");
  const [category, setCategory] = useState(rule ? String(rule.category_id) : "");
  const [account, setAccount] = useState(rule?.account_id ? String(rule.account_id) : "");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<RulePreview | null>(null);
  const [persisted, setPersisted] = useState<Rule | null>(null);
  const form = useRef<HTMLFormElement>(null);
  const closeRef = useRef<() => void>(() => undefined);
  const reachText = useRef<HTMLParagraphElement>(null);
  const usable = categories.filter((item) => !item.archived_at || item.id === rule?.category_id);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    const problems: Record<string, string> = {};
    if (!description.trim()) problems.description = "Escreva o texto que a descrição tem, como UBER.";
    if (!category) problems.category = "Escolha a categoria que a regra põe.";
    setErrors(problems);
    if (Object.keys(problems).length) { form.current?.querySelector<HTMLElement>(`[name="${Object.keys(problems)[0]}"]`)?.focus(); return; }
    setBusy(true); setError("");
    const body = { description: description.trim(), match_mode: mode, category_id: Number(category), account_id: account ? Number(account) : null };
    try {
      const result = rule
        ? await patchJson<Rule>(`/api/money/category-rules/${rule.id}`, { expected_revision: rule.revision, ...body })
        : await postJson<Rule>("/api/money/category-rules", { ...body, origin: "manual" });
      setPersisted(result);
      saved("Regra salva.");
      await readPreview(result);
    } catch (failure) {
      setError(failure instanceof ApiError ? failure.message : "Não foi possível salvar a regra. Tente de novo.");
    } finally { setBusy(false); }
  }
  async function readPreview(rule: Rule) {
    const result = rule.active ? await previewRule(rule.id) : null;
    if (result && result.total > 0) { setPreview(result); requestAnimationFrame(() => reachText.current?.focus()); }
    else done("Regra salva.");
  }
  async function retryPreview() {
    if (!persisted || busy) return;
    setBusy(true); setError("");
    try { await readPreview(persisted); }
    catch (failure) { setError(failure instanceof ApiError ? failure.message : "Não foi possível ler a prévia. Tente de novo."); }
    finally { setBusy(false); }
  }
  function done(text: string) { saved(text); closeRef.current(); }
  async function apply() {
    if (!preview || busy) return;
    setBusy(true); setError("");
    try { const count = await applyRule(preview); done(`Regra salva e aplicada a ${plural(count, "lançamento", "lançamentos")}.`); }
    catch (failure) {
      setError(failure instanceof ApiError ? failure.message : "Não foi possível aplicar a regra. Tente de novo.");
      if (failure instanceof ApiError && failure.status === 409) setPreview(null);
    }
    finally { setBusy(false); }
  }
  const describe = (key: string) => ({ id: `rule-${key}`, name: key, "aria-invalid": Boolean(errors[key]) || undefined, "aria-describedby": errors[key] ? `rule-${key}-error` : undefined });

  return <Sheet title={rule ? `Editar a regra de “${rule.description}”` : "Nova regra"} onClose={onClose} busy={busy} returnFocus={returnFocus}>
    {(close) => { closeRef.current = close; return preview ? <div className="sheet__body">
      <p ref={reachText} tabIndex={-1}>{reach(preview.total)}</p>
      <p className="money-note">Só recebem a categoria os lançamentos para revisar. Os já revisados ficam como estão.</p>
      {error && <p className="notice notice--attention" role="alert"><Icon name="i-atencao" />{error}</p>}
      <SheetActions close={() => done("Regra salva.")} busy={busy}>
        <Button variant="primary" aria-disabled={busy || undefined} onClick={() => void apply()}>{`Aplicar a ${plural(preview.total, "lançamento", "lançamentos")}`}</Button>
      </SheetActions>
    </div> : persisted ? <div className="sheet__body">
      <p>Regra salva. Falta conferir os lançamentos antes de aplicar.</p>
      {error && <p className="notice notice--attention" role="alert"><Icon name="i-atencao" />{error}</p>}
      <SheetActions close={() => done("Regra salva.")} busy={busy}>
        <Button variant="primary" disabled={busy} onClick={() => void retryPreview()}>{busy ? "Conferindo…" : "Tentar prévia de novo"}</Button>
      </SheetActions>
    </div> : <form ref={form} onSubmit={submit} noValidate aria-busy={busy}>
      <div className="field"><label className="field__label" htmlFor="rule-description">A descrição tem</label>
        <input {...describe("description")} className="field__control" autoComplete="off" value={description} onChange={(event) => setDescription(event.target.value)} />
        <FieldError id="rule-description-error" message={errors.description} /></div>
      <div className="field"><label className="field__label" htmlFor="rule-mode">Como comparar</label>
        <select id="rule-mode" className="field__control" value={mode} onChange={(event) => setMode(event.target.value as Rule["match_mode"])}>
          <option value="contains">Contém o texto</option><option value="exact">É exatamente o texto</option>
        </select></div>
      <div className="field"><label className="field__label" htmlFor="rule-category">Categoria</label>
        <select {...describe("category")} className="field__control" value={category} onChange={(event) => setCategory(event.target.value)}>
          <option value="">Escolha a categoria</option>
          {usable.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
        <FieldError id="rule-category-error" message={errors.category} /></div>
      <div className="field"><label className="field__label" htmlFor="rule-account">Conta</label>
        <select id="rule-account" className="field__control" value={account} onChange={(event) => setAccount(event.target.value)}>
          <option value="">Qualquer conta</option>
          {accounts.filter((item) => !item.archived_at && item.kind !== "investimento").map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select></div>
      {error && <p className="notice notice--attention" role="alert"><Icon name="i-atencao" />{error}</p>}
      <SheetActions close={close} busy={busy}><Button type="submit" variant="primary" aria-disabled={busy || undefined}>{busy ? "Salvando…" : "Salvar regra"}</Button></SheetActions>
    </form>; }}
  </Sheet>;
}

export default function Regras() {
  const month = currentMonth(new Date());
  const rules = useRules();
  const categories = useCategories();
  const accounts = useAccounts();
  const coverage = useCoverage(month);
  const refresh = useRefreshMoney();
  const [editing, setEditing] = useState<{ rule?: Rule } | null>(null);
  const [status, setStatus] = useState("");
  const [busyId, setBusyId] = useState<number | null>(null);
  const returnFocus = useRef<(() => HTMLElement | null) | null>(null);
  const list = [...(rules.data ?? [])].sort((a, b) => a.priority - b.priority || a.id - b.id);
  const names = new Map((categories.data ?? []).map((item) => [item.id, item.name]));
  const accountNames = new Map((accounts.data ?? []).map((item) => [item.id, item.name]));
  const monthName = monthLabel(parseMonth(month)!).name;
  const active = list.filter((rule) => rule.active).length;
  const cover = coverage.data;
  const title = !rules.data || !list.length ? "Regras"
    : cover && cover.total_count > 0 ? cover.automatic_count === 0 ? `Nenhum lançamento de ${monthName} ganhou categoria por regra.`
      : `${plural(cover.automatic_count, "lançamento", "lançamentos")} de ${monthName} ${cover.automatic_count === 1 ? "ganhou" : "ganharam"} categoria por regra.`
      : `${plural(active, "regra ligada", "regras ligadas")}${list.length - active ? ` e ${plural(list.length - active, "desligada", "desligadas")}` : ""}.`;
  useEffect(() => { document.title = `${title} · TomorrowPath`; }, [title]);

  async function toggle(rule: Rule) {
    if (busyId) return;
    setBusyId(rule.id); setStatus("");
    try {
      await patchJson(`/api/money/category-rules/${rule.id}`, { expected_revision: rule.revision, active: !rule.active });
      setStatus(rule.active ? `Regra de “${rule.description}” desligada.` : `Regra de “${rule.description}” ligada.`);
      await refresh();
    } catch (failure) {
      setStatus(failure instanceof ApiError ? failure.message : "Não foi possível mudar a regra. Tente de novo.");
    } finally { setBusyId(null); }
  }
  const open = (rule?: Rule) => { returnFocus.current = null; setEditing({ rule }); };

  return <>
    <PageHeader kicker="Dinheiro" title={title} long={title !== "Regras"} />
    <div className="money">
      <MoneyNav />
      <LoadState queries={[rules, categories, accounts]} what="as regras" staleTitle="Regras desatualizadas" />
      {rules.data && categories.data && !list.length && <EmptyState art="02-dinheiro-sem-importacao" title="Nenhuma regra ainda" action={{ label: "Nova regra", onClick: () => open() }}>
        Uma regra põe a categoria certa nos lançamentos que se repetem. Ela também nasce na revisão dos lançamentos, quando você corrige uma categoria.
      </EmptyState>}
      {rules.data && categories.data && accounts.data && list.length > 0 && <>
        <section className="next-step" aria-labelledby="rules-next">
          <div className="next-step__body"><h2 id="rules-next" className="next-step__title">Criar uma regra para os lançamentos que se repetem</h2>
            <p className="next-step__meta">A primeira regra que combina põe a categoria. A escolha feita à mão fica como está.</p>
            <p className="money-status" role="status">{status}</p></div>
          <div className="next-step__actions"><Button variant="primary" onClick={() => open()}>Nova regra</Button></div>
        </section>
        <ul className="money-list" aria-label="Regras">{list.map((rule) => <li key={rule.id}>
          <div className="money-list__main">
            <span className="money-list__name">{ruleSentence(rule, names.get(rule.category_id) ?? "uma categoria arquivada", rule.account_id ? accountNames.get(rule.account_id) ?? null : null)}</span>
            <span className="money-note">{rule.origin === "correcao" ? "Nasceu de uma correção" : "Criada à mão"}</span>
          </div>
          <div className="money-list__side">
            {rule.active ? <Pill tone="progress" icon="i-revisado">Ligada</Pill> : <Pill tone="neutral" icon="i-arquivo">Desligada</Pill>}
            <Button aria-label={`${rule.active ? "Desligar" : "Ligar"} a regra de “${rule.description}”`} aria-disabled={busyId === rule.id || undefined} onClick={() => void toggle(rule)}>{rule.active ? "Desligar" : "Ligar"}</Button>
            <Button variant="ghost" aria-label={`Editar a regra de “${rule.description}”`} onClick={() => open(rule)}>Editar</Button>
          </div>
        </li>)}</ul>
      </>}
    </div>
    {editing && categories.data && accounts.data && <RuleSheet rule={editing.rule} categories={categories.data} accounts={accounts.data} returnFocus={returnFocus} onClose={() => setEditing(null)} saved={(text) => { setStatus(text); void refresh(); }} />}
  </>;
}

