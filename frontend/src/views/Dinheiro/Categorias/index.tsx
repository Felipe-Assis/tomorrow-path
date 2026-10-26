// Dinheiro › Categorias (F-10, F-16; 03 §4.1): dois níveis no máximo, mãe e filha do mesmo tipo,
// arquivar em vez de apagar. O tipo da API (receita/despesa) aparece como Entradas/Saídas (voz §3).
import { useEffect, useRef, useState, type FormEvent } from "react";
import { ApiError, patchJson, postJson } from "../../../api/client";
import { Icon } from "../../../app/Icons";
import Button from "../../../components/Button";
import EmptyState from "../../../components/EmptyState";
import PageHeader from "../../../components/PageHeader";
import { useCategories, useRefreshMoney } from "../api";
import { categoryTree, plural, type Category, type CategoryNode } from "../model";
import { FieldError, LoadState, MoneyNav, Sheet, SheetActions } from "../shared";

type Focus = { current: (() => HTMLElement | null) | null };

function CategorySheet({ category, all, onClose, saved, returnFocus }: { category?: Category; all: Category[]; onClose: () => void; saved: (text: string, moved?: boolean) => void; returnFocus: Focus }) {
  const [name, setName] = useState(category?.name ?? "");
  const [type, setType] = useState<Category["type"]>(category?.type ?? "despesa");
  const [parent, setParent] = useState(category?.parent_id ? String(category.parent_id) : "");
  const [nameError, setNameError] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const hasChildren = Boolean(category && all.some((item) => item.parent_id === category.id && !item.archived_at));
  const parents = all.filter((item) => !item.archived_at && item.parent_id === null && item.type === type && item.id !== category?.id);

  async function send(close: () => void, body: object, text: string, moved?: boolean) {
    setBusy(true); setError("");
    try {
      if (category) await patchJson(`/api/money/categories/${category.id}`, { expected_revision: category.revision, ...body });
      else await postJson("/api/money/categories", body);
      saved(text, moved); close();
    } catch (failure) {
      setError(failure instanceof ApiError ? failure.message : "Não foi possível salvar a categoria. Tente de novo.");
    } finally { setBusy(false); }
  }
  function submit(event: FormEvent, close: () => void) {
    event.preventDefault();
    if (busy) return;
    if (!name.trim()) { setNameError("Dê um nome à categoria."); input.current?.focus(); return; }
    setNameError("");
    const parent_id = parent ? Number(parent) : null;
    void send(close, category ? { name: name.trim(), parent_id } : { name: name.trim(), type, parent_id }, category ? "Categoria salva." : "Categoria adicionada.");
  }

  return <Sheet title={category ? `Editar ${category.name}` : "Adicionar categoria"} onClose={onClose} busy={busy} returnFocus={returnFocus}>
    {(close) => <form onSubmit={(event) => submit(event, close)} noValidate aria-busy={busy}>
      <div className="field"><label className="field__label" htmlFor="category-name">Nome</label>
        <input ref={input} id="category-name" className="field__control" autoComplete="off" value={name} aria-invalid={Boolean(nameError) || undefined} aria-describedby={nameError ? "category-name-error" : undefined} onChange={(event) => setName(event.target.value)} />
        <FieldError id="category-name-error" message={nameError} /></div>
      {!category && <div className="field"><label className="field__label" htmlFor="category-type">Tipo</label>
        <select id="category-type" className="field__control" value={type} onChange={(event) => { setType(event.target.value as Category["type"]); setParent(""); }}>
          <option value="despesa">Saída</option><option value="receita">Entrada</option>
        </select></div>}
      {!hasChildren && <div className="field"><label className="field__label" htmlFor="category-parent">Dentro de</label>
        <select id="category-parent" className="field__control" value={parent} onChange={(event) => setParent(event.target.value)}>
          <option value="">Nenhuma, é uma categoria principal</option>
          {parents.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
        <p className="field__hint">Categorias têm no máximo dois níveis.</p></div>}
      {error && <p className="notice notice--attention" role="alert"><Icon name="i-atencao" />{error}</p>}
      <SheetActions close={close} busy={busy}>
        <Button type="submit" variant="primary" aria-disabled={busy || undefined}>{busy ? "Salvando…" : "Salvar categoria"}</Button>
        {category && <Button aria-disabled={busy || undefined} onClick={() => { if (!busy) void send(close, { archived: !category.archived_at }, category.archived_at ? "Categoria reativada." : "Categoria arquivada. Os lançamentos continuam com ela.", true); }}>
          {category.archived_at ? "Reativar categoria" : "Arquivar categoria"}
        </Button>}
      </SheetActions>
    </form>}
  </Sheet>;
}

function Tree({ nodes, edit }: { nodes: CategoryNode[]; edit: (category: Category) => void }) {
  const button = (category: Category) => <button type="button" className="button button--ghost" aria-label={`Editar ${category.name}`} onClick={() => edit(category)}>Editar</button>;
  return <ul className="money-list">{nodes.map(({ category, children }) => <li key={category.id}>
    <div className="money-list__main"><span className="money-list__name">{category.name}</span>
      {children.length > 0 && <ul aria-label={`Dentro de ${category.name}`}>{children.map((child) => <li key={child.id}><span>{child.name}</span>{button(child)}</li>)}</ul>}
    </div>
    {button(category)}
  </li>)}</ul>;
}

export default function Categorias() {
  const query = useCategories();
  const refresh = useRefreshMoney();
  const [editing, setEditing] = useState<{ category?: Category } | null>(null);
  const [status, setStatus] = useState("");
  const addButton = useRef<HTMLButtonElement>(null);
  const returnFocus = useRef<(() => HTMLElement | null) | null>(null);
  const all = query.data ?? [];
  const tree = categoryTree(all);
  const activeCount = all.filter((item) => !item.archived_at).length;
  const title = query.data && activeCount ? `${plural(activeCount, "categoria", "categorias")} em uso.` : "Categorias";
  useEffect(() => { document.title = `${title} · TomorrowPath`; }, [title]);
  const open = (category?: Category) => { returnFocus.current = null; setEditing({ category }); };
  const group = (type: Category["type"]) => tree.active.filter((node) => node.category.type === type);

  return <>
    <PageHeader kicker="Dinheiro" title={title} />
    <div className="money">
      <MoneyNav />
      <LoadState queries={[query]} what="as categorias" staleTitle="Categorias desatualizadas" />
      {query.data && !all.length && <EmptyState art="02-dinheiro-sem-importacao" title="Nenhuma categoria ainda" action={{ label: "Adicionar categoria", onClick: () => open() }}>
        Uma categoria agrupa as saídas ou as entradas do mês, como Mercado ou Salário.
      </EmptyState>}
      {query.data && all.length > 0 && <>
        <section className="next-step" aria-labelledby="categories-next">
          <div className="next-step__body"><h2 id="categories-next" className="next-step__title">Adicionar uma categoria</h2>
            <p className="next-step__meta">Categoria nova vale para os próximos lançamentos. Arquivar preserva os anteriores.</p>
            <p className="money-status" role="status">{status}</p></div>
          <div className="next-step__actions"><Button ref={addButton} variant="primary" onClick={() => open()}>Adicionar categoria</Button></div>
        </section>
        <div className="money-two">
          <section aria-labelledby="categories-out"><h2 id="categories-out">Saídas</h2>
            {group("despesa").length ? <Tree nodes={group("despesa")} edit={open} /> : <p>Nenhuma categoria de saída em uso.</p>}</section>
          <section aria-labelledby="categories-in"><h2 id="categories-in">Entradas</h2>
            {group("receita").length ? <Tree nodes={group("receita")} edit={open} /> : <p>Nenhuma categoria de entrada em uso.</p>}</section>
        </div>
        {tree.archived.length > 0 && <details className="money-fold">
          <summary><Icon name="i-chevron" />{plural(tree.archived.length, "categoria arquivada", "categorias arquivadas")}</summary>
          <Tree nodes={tree.archived.map((category) => ({ category, children: [] }))} edit={open} />
        </details>}
      </>}
    </div>
    {editing && <CategorySheet category={editing.category} all={all} returnFocus={returnFocus} onClose={() => setEditing(null)} saved={(text, moved) => {
      setStatus(text);
      if (moved) returnFocus.current = () => addButton.current;
      void refresh();
    }} />}
  </>;
}
