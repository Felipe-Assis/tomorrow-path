import { useEffect, useRef, useState } from "react";
import { Icon } from "../../../app/Icons";
import type { components } from "../../../api/types";
import { ApiError, postJson } from "../../../api/client";
import Button, { ButtonLink } from "../../../components/Button";
import { useRefreshMoney, useRules } from "../api";
import { money, plural, type Account, type Category, type Transaction } from "../model";
import { groupsFor, quickEligible } from "./quickModel";
import { fullDate } from "../../Mes/Importacao/Mapeamento/model";
import "./ResolverRapido.css";

export default function ResolverRapido({ items, total, categories, accounts, fetching, openInitially = false }: {
  items: Transaction[]; total: number; categories: Category[]; accounts: Account[]; fetching: boolean; openInitially?: boolean;
}) {
  const rules = useRules();
  const refresh = useRefreshMoney();
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [choices, setChoices] = useState<Record<string, string>>({});
  const [itemChoices, setItemChoices] = useState<Record<number, string>>({});
  const [bulkCategory, setBulkCategory] = useState("");
  const [saveRules, setSaveRules] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const locked = useRef(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const feedback = useRef<HTMLParagraphElement>(null);
  const focusFeedback = useRef(false);
  useEffect(() => {
    if (status && focusFeedback.current) { focusFeedback.current = false; feedback.current?.focus(); }
  }, [status]);
  const groups = groupsFor(items);
  const validCategories = categories.filter(category => !category.archived_at);
  const categoryFor = (item: Transaction, key: string) => Number(itemChoices[item.id] ?? choices[key] ?? item.category_id ?? 0);
  const categoryValid = (item: Transaction, id: number) => validCategories.some(category => category.id === id && category.type === (item.kind === "receita" ? "receita" : "despesa"));
  const picked = groups.flatMap(group => group.items.filter(item => selected.has(item.id)).map(item => ({ item, group, category: categoryFor(item, group.key) })));
  const invalid = picked.some(({ item, category }) => !quickEligible(item) || !categoryValid(item, category));
  const invalidRule = groups.some(group => {
    const selectedGroup = picked.filter(pick => pick.group.key === group.key);
    return saveRules.has(group.key) && selectedGroup.some(pick => !pick.category || pick.category !== selectedGroup[0].category);
  });
  const missing = selected.size - picked.length;
  const blocked = busy || fetching || !picked.length || selected.size > 500 || invalid || invalidRule || missing > 0;
  function toggle(ids: number[], checked: boolean) {
    setSelected(previous => { const next = new Set(previous); for (const id of ids) { if (checked) next.add(id); else next.delete(id); } return next; });
  }
  async function resolve() {
    if (locked.current || blocked) return;
    locked.current = true; setBusy(true); setError(""); setStatus("");
    const futureRules: components["schemas"]["RuleIn"][] = [];
    for (const group of groups) {
      const selectedGroup = picked.filter(pick => pick.group.key === group.key);
      if (!saveRules.has(group.key) || !selectedGroup.length) continue;
      const category = selectedGroup[0].category;
      if (!category || selectedGroup.some(pick => pick.category !== category)) continue;
      futureRules.push({ account_id: group.items[0].account_id, description: group.description, category_id: category,
        priority: 100, active: true, match_mode: "contains", origin: "manual" });
    }
    try {
      const body: components["schemas"]["QuickResolveIn"] = {
        items: picked.map(({ item, category }) => ({ transaction_id: item.id, expected_revision: item.revision, category_id: category })), rules: futureRules,
      };
      const result = await postJson<components["schemas"]["QuickResolveOut"]>("/api/money/transactions/resolve-quick", body);
      setSelected(new Set()); setSaveRules(new Set());
      focusFeedback.current = true;
      setStatus(`${plural(result.resolved_count, "lançamento categorizado e revisado", "lançamentos categorizados e revisados")}. ${plural(result.saved_rule_count, "regra salva", "regras salvas")} para próximas importações.`);
      await refresh();
    } catch (failure) {
      setError(`${failure instanceof ApiError ? failure.message : "Não foi possível salvar o lote."} Suas escolhas foram mantidas. Confira os dados atualizados antes de tentar de novo.`);
      await refresh();
    } finally { locked.current = false; setBusy(false); }
  }
  return <details className="fold quick-resolver" open={openInitially || undefined}>
    <summary><Icon name="i-chevron" />Resolver rápido</summary>
    <div className="quick-resolver__body" aria-busy={busy || fetching}>
      <p>Escolha os lançamentos e a categoria de cada grupo. A ação também marca os selecionados como revisados.</p>
      <p className="money-note">{items.length} de {total} pendentes carregados com os filtros atuais. Máximo de 500 por ação. Nada fica selecionado por padrão.</p>
      {total > items.length && <p className="notice notice--attention">Há mais lançamentos neste filtro. Só os {items.length} carregados aparecem aqui; depois de resolver, os próximos serão carregados.</p>}
      <p><ButtonLink variant="ghost" to="/dinheiro/regras">Dinheiro › Regras</ButtonLink> · {rules.data ? plural(rules.data.filter(rule => rule.active).length, "regra ativa", "regras ativas") : rules.isError ? "Não foi possível carregar a contagem de regras." : "Carregando regras…"}</p>
      <div className="review__actions">
        <Button disabled={busy || fetching} onClick={() => toggle(groups.flatMap(group => group.items.filter(item => quickEligible(item) && categoryValid(item, categoryFor(item, group.key))).map(item => item.id)), true)}>Selecionar os que já têm categoria</Button>
        <Button variant="ghost" disabled={busy || !selected.size} onClick={() => setSelected(new Set())}>Limpar seleção</Button>
      </div>
      <div className="field"><label className="field__label" htmlFor="quick-bulk-category">Categoria para os selecionados</label>
        <select id="quick-bulk-category" className="field__control" value={bulkCategory} disabled={busy || !picked.length} onChange={event => setBulkCategory(event.target.value)}>
          <option value="">Escolha uma categoria</option>{validCategories.filter(category => picked.every(({ item }) => categoryValid(item, category.id))).map(category => <option key={category.id} value={category.id}>{category.name}</option>)}
        </select></div>
      <div><Button disabled={busy || fetching || !picked.length || !bulkCategory || picked.some(({ item }) => !categoryValid(item, Number(bulkCategory)))} onClick={() => {
        setItemChoices(previous => { const next = { ...previous }; for (const { item } of picked) next[item.id] = bulkCategory; return next; });
        setStatus(`Categoria aplicada aos ${picked.length} selecionados. Confira e clique em Categorizar e revisar para salvar.`);
      }}>Aplicar categoria aos {selected.size} selecionados</Button></div>
      {!items.length && <p>Nenhum lançamento pendente com estes filtros.</p>}
      {groups.map((group, index) => {
        const account = accounts.find((entry) => entry.id === group.items[0].account_id);
        const totalCents = group.items.reduce((sum, item) => sum + BigInt(item.amount_cents), 0n);
        const eligible = group.items.filter(quickEligible);
        const options = validCategories.filter(category => category.type === (group.items[0].kind === "receita" ? "receita" : "despesa"));
        const count = group.items.filter(item => selected.has(item.id)).length;
        const selectedGroup = group.items.filter(item => selected.has(item.id));
        const ruleCategory = selectedGroup.length ? categoryFor(selectedGroup[0], group.key) : 0;
        const canSaveRule = ruleCategory > 0 && selectedGroup.every(item => categoryFor(item, group.key) === ruleCategory && categoryValid(item, ruleCategory));
        const summarized = selectedGroup.length ? selectedGroup : group.items;
        const uncategorized = summarized.filter(item => !categoryValid(item, categoryFor(item, group.key))).length;
        const categoryIds = new Set(summarized.map(item => categoryFor(item, group.key)));
        const categorySummary = uncategorized ? `${uncategorized} sem categoria válida` : categoryIds.size === 1
          ? categories.find(category => category.id === [...categoryIds][0])?.name : "Categorias diferentes";
        return <fieldset className="quick-resolver__group" key={group.key} disabled={busy}>
          <legend>{group.description}</legend>
          <p className="money-note">{account?.name} · {group.items[0].kind} · {plural(group.items.length, "lançamento", "lançamentos")} · {money(totalCents, account?.currency)}</p>
          <p className="money-note">{count} selecionados · {categorySummary}</p>
          <label className="quick-resolver__check"><input type="checkbox" disabled={!eligible.length} checked={eligible.length > 0 && eligible.every(item => selected.has(item.id))}
            onChange={event => toggle(eligible.map(item => item.id), event.target.checked)} />Selecionar grupo ({count}/{group.items.length})</label>
          <div className="field"><label className="field__label" htmlFor={`quick-category-${index}`}>Categoria de {group.description}</label>
            <select id={`quick-category-${index}`} className="field__control" value={choices[group.key] ?? ""} onChange={event => {
              setChoices(previous => ({ ...previous, [group.key]: event.target.value }));
              setItemChoices(previous => { const next = { ...previous }; for (const item of group.items) delete next[item.id]; return next; });
            }}>
              <option value="">Manter categoria de cada item</option>{options.map(category => <option value={category.id} key={category.id}>{category.name}</option>)}
            </select></div>
          <label className="quick-resolver__check"><input type="checkbox" checked={saveRules.has(group.key)} disabled={!canSaveRule && !saveRules.has(group.key)}
            onChange={event => setSaveRules(previous => { const next = new Set(previous); if (event.target.checked) next.add(group.key); else next.delete(group.key); return next; })} />Salvar regra para próximas importações</label>
          {saveRules.has(group.key) && canSaveRule && <p className="money-note">Nesta conta, descrições que contêm “{group.description}” receberão {categories.find(category => category.id === ruleCategory)?.name} (prioridade 100). Só nas próximas importações.</p>}
          <details><summary>Ver {group.items.length} itens e escolher separadamente</summary>
            <ul className="quick-resolver__items">{group.items.map(item => <li key={item.id}><label className="quick-resolver__check">
              <input type="checkbox" checked={selected.has(item.id)} disabled={!quickEligible(item)} onChange={event => toggle([item.id], event.target.checked)} />
              <span>{item.description_original}<br />{fullDate(item.posted_on)} · {money(item.amount_cents, account?.currency)}<br />{categories.find(category => category.id === categoryFor(item, group.key))?.name ?? "Sem categoria"}{item.category_source === "regra" ? " · por regra" : ""}
                {!quickEligible(item) && <span> · Exige revisão individual de transferência ou vínculo</span>}</span></label></li>)}</ul>
          </details>
        </fieldset>;
      })}
      {invalid && <p className="money-note">Escolha uma categoria ativa e compatível para todos os selecionados.</p>}
      {invalidRule && <p role="alert">Para salvar uma regra, os selecionados do grupo precisam ter a mesma categoria. Ajuste as categorias ou desmarque a regra.</p>}
      {missing > 0 && <p role="alert">{missing} selecionados saíram deste filtro ou foram revisados. Limpe a seleção e confira antes de continuar.</p>}
      {selected.size > 500 && <p role="alert">Selecione no máximo 500 lançamentos.</p>}
      {error && <p className="notice notice--attention" role="alert">{error}</p>}
      <p role="status" tabIndex={-1} ref={feedback}>{status}</p>
      <Button variant="primary" disabled={blocked} onClick={() => void resolve()}>{busy ? "Salvando…" : `${error ? "Tentar de novo: categorizar" : "Categorizar"} e revisar ${selected.size}`}</Button>
    </div>
  </details>;
}
