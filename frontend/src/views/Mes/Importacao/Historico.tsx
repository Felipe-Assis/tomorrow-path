// Datas e histórico na prévia de planilha (I-2, item 9; rotas da I-1b). Em qualquer modo: a
// sobreposição com o que a conta já tem, com a data de corte, e as linhas antes da abertura da conta.
// Só no histórico: a correspondência das categorias da planilha. Mudar o corte ou a correspondência
// gera outra prévia do mesmo arquivo. A abertura só muda depois de importar (MoverAbertura).
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { request } from "../../../api/client";
import type { components } from "../../../api/types";
import { Icon } from "../../../app/Icons";
import Button from "../../../components/Button";
import { useCategories } from "../../Dinheiro/api";
import { plural, type Account } from "../../Dinheiro/model";
import { FieldError } from "../../Dinheiro/shared";
import { fold, fullDate, newCategories, suggestedCutoff, type Choice, type NewCategory } from "./Mapeamento/model";

type Batch = components["schemas"]["BatchPreview"]["batch"];
type Hint = components["schemas"]["CategoryHintOut"];
export type { Choice, NewCategory };

const MONTHS = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const monthShort = (month: string) => `${MONTHS[Number(month.slice(5, 7)) - 1]}/${month.slice(0, 4)}`;

function choiceValue(choice: Choice): string {
  return choice.kind === "categoria" ? String(choice.id) : choice.kind;
}

export default function Historico({ batch, historical, account, canRedo, busy, onCutoff, onCategories }: {
  batch: Batch;
  historical: boolean;
  account?: Account;
  /** Sem o arquivo na memória (prévia aberta por "Continuar"), não dá para gerar outra prévia. */
  canRedo: boolean;
  busy: boolean;
  onCutoff: (cutoff: string | null) => void;
  /** `created` marca as categorias já criadas, para repetir depois de uma falha não criar de novo. */
  onCategories: (choices: Record<string, Choice>, create: NewCategory[], created: (keys: string[], id: number) => void) => void;
}) {
  const hints = useQuery({ queryKey: ["imports", "hints", batch.id], queryFn: () => request<Hint[]>(`/api/imports/batches/${batch.id}/category-hints`), retry: false, enabled: historical });
  const categories = useCategories();
  const overlap = batch.overlap_by_month ?? [];
  const beforeOpening = batch.before_opening_count ?? 0;
  const suggestion = suggestedCutoff(overlap);
  const [cutoff, setCutoff] = useState(batch.cutoff_on ?? suggestion ?? "");
  const [cutoffError, setCutoffError] = useState("");
  const [choices, setChoices] = useState<Record<string, Choice>>({});
  const [problems, setProblems] = useState<Record<string, string>>({});
  const active = (categories.data ?? []).filter((item) => !item.archived_at);
  const occupied = overlap.filter((item) => item.active_count > 0);
  const showOverlap = historical || occupied.length > 0 || batch.cutoff_on !== null;
  const showOpening = beforeOpening > 0 && account;

  const fieldOf = (hint: Hint) => `history-category-${hint.normalized_text.replace(/[^a-z0-9]+/g, "-")}`;
  const initial = (hint: Hint): Choice => {
    if (hint.mapped) return hint.category_id === null ? { kind: "nenhuma" } : { kind: "categoria", id: hint.category_id };
    const same = active.find((item) => fold(item.name) === hint.normalized_text);
    return same ? { kind: "categoria", id: same.id } : { kind: "regras" };
  };
  const choiceOf = (hint: Hint) => choices[hint.normalized_text] ?? initial(hint);
  function choose(hint: Hint, value: string) {
    const next: Choice = value === "nova" ? { kind: "nova", name: hint.text, type: "despesa" } : value === "nenhuma" ? { kind: "nenhuma" } : value === "regras" ? { kind: "regras" } : { kind: "categoria", id: Number(value) };
    setChoices((previous) => ({ ...previous, [hint.normalized_text]: next }));
    setProblems((previous) => ({ ...previous, [hint.normalized_text]: "" }));
  }
  function saveCategories(list: Hint[]) {
    const all = Object.fromEntries(list.map((hint) => [hint.normalized_text, choiceOf(hint)]));
    const plan = newCategories(all, active);
    setProblems(plan.problems);
    const first = list.find((hint) => plan.problems[hint.normalized_text]);
    if (first) { document.getElementById(`${fieldOf(first)}-name`)?.focus(); return; }
    onCategories(all, plan.create, (keys, id) => setChoices((previous) => ({ ...previous, ...Object.fromEntries(keys.map((key) => [key, { kind: "categoria", id } as Choice])) })));
  }
  function applyCutoff() {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(cutoff)) { setCutoffError("Escolha a data de corte."); document.getElementById("history-cutoff")?.focus(); return; }
    setCutoffError("");
    onCutoff(cutoff);
  }
  if (!historical && !showOverlap && !showOpening) return null;
  const lockedNote = !canRedo && <p className="money-note">Para mudar o corte ou as categorias, escolha o arquivo de novo.</p>;

  return <section className="history" aria-labelledby="history-title">
    <h2 id="history-title">{historical ? "Histórico da planilha" : "Datas da planilha"}</h2>
    {historical && <p className="money-note">Comece pelos últimos 12 meses. O resto pode entrar depois, em outra importação.</p>}
    {(historical || showOverlap) && lockedNote}

    {historical && <div className="history__part">
      <h3>Categorias da planilha</h3>
      {hints.isPending && <p role="status">Carregando as categorias da planilha…</p>}
      {hints.isError && <p className="notice notice--attention" role="alert"><Icon name="i-atencao" />Não foi possível carregar as categorias da planilha. <Button variant="ghost" onClick={() => void hints.refetch()}>Tentar de novo</Button></p>}
      {hints.data && !hints.data.length && <p className="money-note">A planilha não tem coluna de categoria, ou ela está vazia. Os lançamentos seguem as regras de categoria.</p>}
      {hints.data && hints.data.length > 0 && <>
        <p className="money-note">Cada texto vale para todas as linhas iguais, sem diferença de maiúsculas e acentos. A escolha fica guardada no perfil.</p>
        <div className="import-table" role="region" aria-labelledby="history-categories" tabIndex={0}><table>
          <caption id="history-categories">Correspondência das categorias</caption>
          <thead><tr><th scope="col">Na planilha</th><th scope="col" className="num">Linhas</th><th scope="col">No TomorrowPath</th></tr></thead>
          <tbody>{hints.data.map((hint) => {
            const choice = choiceOf(hint);
            const field = fieldOf(hint);
            const problem = problems[hint.normalized_text];
            return <tr key={hint.normalized_text}>
              <td>{hint.text}</td><td className="num">{hint.count}</td>
              <td className="history__choice">
                <select id={field} className="field__control" aria-label={`Categoria para “${hint.text}”`} value={choiceValue(choice)} disabled={busy || !canRedo} onChange={(event) => choose(hint, event.target.value)}>
                  <optgroup label="Saídas">{active.filter((item) => item.type === "despesa").map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</optgroup>
                  <optgroup label="Entradas">{active.filter((item) => item.type === "receita").map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</optgroup>
                  <optgroup label="Outras escolhas">
                    <option value="nova">Criar categoria nova</option>
                    <option value="nenhuma">Deixar sem categoria</option>
                    <option value="regras">Seguir as regras de categoria</option>
                  </optgroup>
                </select>
                {choice.kind === "nova" && <div className="history__new">
                  <label className="field__label" htmlFor={`${field}-name`}>Nome da categoria nova</label>
                  <input id={`${field}-name`} className="field__control" maxLength={120} value={choice.name} disabled={busy}
                    aria-invalid={Boolean(problem) || undefined} aria-describedby={problem ? `${field}-name-error` : undefined}
                    onChange={(event) => { setChoices((previous) => ({ ...previous, [hint.normalized_text]: { ...choice, name: event.target.value } })); setProblems((previous) => ({ ...previous, [hint.normalized_text]: "" })); }} />
                  <FieldError id={`${field}-name-error`} message={problem || undefined} />
                  <label className="field__label" htmlFor={`${field}-type`}>Tipo</label>
                  <select id={`${field}-type`} className="field__control" value={choice.type} disabled={busy} onChange={(event) => setChoices((previous) => ({ ...previous, [hint.normalized_text]: { ...choice, type: event.target.value as "despesa" | "receita" } }))}>
                    <option value="despesa">Saída</option><option value="receita">Entrada</option>
                  </select>
                </div>}
              </td>
            </tr>;
          })}</tbody>
        </table></div>
        {canRedo && <div className="review__actions"><Button aria-disabled={busy || undefined} onClick={() => { if (!busy) saveCategories(hints.data); }}>Salvar correspondência e refazer a prévia</Button></div>}
      </>}
    </div>}

    {showOverlap && <div className="history__part">
      <h3>O que a conta já tem</h3>
      {batch.first_row_on && batch.last_row_on && <p>{`A planilha vai de ${fullDate(batch.first_row_on)} a ${fullDate(batch.last_row_on)}.`}</p>}
      {overlap.length > 0 && <div className="import-table" role="region" aria-labelledby="history-overlap" tabIndex={0}><table>
        <caption id="history-overlap">Lançamentos que a conta já tem em cada mês da planilha</caption>
        <thead><tr><th scope="col">Mês</th><th scope="col" className="num">Já na conta</th><th scope="col">Situação</th></tr></thead>
        <tbody>{overlap.map((item) => <tr key={item.month}>
          <td>{monthShort(item.month)}</td><td className="num">{item.active_count}</td>
          <td>{item.active_count > 0 ? <span className="history__state"><Icon name="i-atencao" />Já tem lançamentos</span> : <span className="history__state"><Icon name="i-concluido" />Vazio</span>}</td>
        </tr>)}</tbody>
      </table></div>}
      {occupied.length > 0 && suggestion && <p>{`Sugestão: importar até ${fullDate(suggestion)}, o dia antes de ${monthShort(occupied.map((item) => item.month).sort()[0])}, que a conta já tem.`}</p>}
      {batch.cutoff_on && <p className="money-note">{`Data de corte: ${fullDate(batch.cutoff_on)}. ${plural(batch.cutoff_excluded_count ?? 0, "linha depois dela fica", "linhas depois dela ficam")} de fora.`}</p>}
      {canRedo && <div className="history__cutoff">
        <div className="field"><label className="field__label" htmlFor="history-cutoff">Importar até</label>
          <input id="history-cutoff" className="field__control" type="date" value={cutoff} disabled={busy} aria-invalid={Boolean(cutoffError) || undefined} aria-describedby={cutoffError ? "history-cutoff-error" : "history-cutoff-hint"} onChange={(event) => setCutoff(event.target.value)} />
          <p id="history-cutoff-hint" className="field__hint">As linhas depois desta data ficam de fora desta importação.</p>
          <FieldError id="history-cutoff-error" message={cutoffError} /></div>
        <div className="review__actions">
          <Button aria-disabled={busy || undefined} onClick={() => { if (!busy) applyCutoff(); }}>Aplicar a data de corte</Button>
          {batch.cutoff_on && <Button variant="ghost" aria-disabled={busy || undefined} onClick={() => { if (!busy) onCutoff(null); }}>Importar sem data de corte</Button>}
        </div>
      </div>}
    </div>}

    {showOpening && <div className="history__part">
      <h3>Antes da abertura da conta</h3>
      <p className="notice notice--attention"><Icon name="i-atencao" />{`${plural(beforeOpening, "linha é", "linhas são")} de antes da abertura de ${account.name}, em ${fullDate(account.opening_date)}. ${beforeOpening === 1 ? "Ela fica" : "Elas ficam"} no histórico, sem mudar o saldo da conta.`}</p>
      {batch.first_row_on && <p className="money-note">{`Se quiser incluir esses lançamentos no cálculo do saldo, depois de importar você pode mover a abertura para ${fullDate(batch.first_row_on)}. O saldo de abertura será ajustado para manter o saldo atual.`}</p>}
    </div>}
  </section>;
}
