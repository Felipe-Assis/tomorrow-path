// Peças da tela de lançamentos: valor com ícone e nome acessível (MASTER §5, ".ledger"), detalhes
// da linha (parcela, câmbio, estorno), oferta de regra depois de uma correção e a folha de edição.
import { useRef, useState, useSyncExternalStore } from "react";
import { ApiError, patchJson, postJson } from "../../../api/client";
import { Icon, type IconName } from "../../../app/Icons";
import Button, { ButtonLink } from "../../../components/Button";
import { applyRule, previewRule, useRefreshMoney, useSuggestionStatus, type CategorySuggestion, type RulePreview } from "../api";
import { money, plural, ruleSentence, shortDate, signedMoney, type Account, type Category, type Currency, type RuleDraft, type Rule, type Transaction } from "../model";
import { Pill, Sheet, SheetActions } from "../shared";
import { LinkPurchase } from "./Ligar";

const kindText = { despesa: "Saída", receita: "Entrada", estorno: "Estorno", transferencia: "Transferência" } as const;
const kindIcon: Record<Transaction["kind"], IconName> = { despesa: "i-saida", receita: "i-entrada", estorno: "i-estorno", transferencia: "i-banco" };
const currencySymbol: Record<string, string> = { USD: "US$", EUR: "€" };

export function Amount({ item, currency }: { item: Transaction; currency?: Currency }) {
  const visible = signedMoney(item.amount_cents, item.kind, currency);
  const spoken = `${kindText[item.kind]} de ${money(Math.abs(item.amount_cents), currency)}`;
  return <span className="ledger__amount"><Icon name={kindIcon[item.kind]} /><span className="visually-hidden">{spoken}</span><span aria-hidden="true">{visible}</span></span>;
}

export function exchange(item: Transaction, currency: Currency = "BRL"): string | null {
  if (item.original_currency === null || item.original_minor_units === null || item.original_scale === null) return null;
  const units = BigInt(item.original_minor_units);
  const scale = 10n ** BigInt(item.original_scale);
  const abs = units < 0n ? -units : units;
  const fraction = item.original_scale ? `,${String(abs % scale).padStart(item.original_scale, "0")}` : "";
  const original = `${currencySymbol[item.original_currency] ?? item.original_currency} ${(abs / scale).toLocaleString("pt-BR")}${fraction}`;
  if (currency !== "BRL") return `Valor original ${original}`;
  const rate = item.exchange_rate_decimal ? ` (cotação R$ ${item.exchange_rate_decimal.replace(".", ",")})` : "";
  return `${original} → ${money(Math.abs(item.amount_cents))}${rate}`;
}

/** O que a linha precisa dizer além do nome: categoria, conta, tipo especial. */
export function Details({ item, category, account, currency }: { item: Transaction; category?: string; account?: string; currency?: Currency }) {
  const rate = exchange(item, currency);
  return <span className="ledger__meta">
    <span>{item.kind === "transferencia" ? "Transferência" : category ?? "Sem categoria"}{item.category_source === "regra" ? " · por regra" : ""}</span>
    {account && <span>{account}</span>}
    {item.installment_id !== null && <span><Icon name="i-parcela" /> Parcela de compra parcelada</span>}
    {item.kind === "estorno" && <span><Icon name="i-estorno" /> Estorno, reduz as saídas</span>}
    {rate && <span><Icon name="i-cambio" /> {rate}</span>}
    {item.iof_of_id !== null && <span>IOF de compra internacional</span>}
  </span>;
}

export function State({ item }: { item: Transaction }) {
  return item.review_state === "pendente" ? <Pill tone="attention" icon="i-atencao">Para revisar</Pill> : <Pill tone="progress" icon="i-revisado">Revisado</Pill>;
}

/** Categorias que o lançamento aceita: saída e estorno usam as de saída; entrada, as de entrada. */
export function categoryOptions(item: Transaction, categories: Category[]): Category[] {
  if (item.kind === "transferencia" || item.reversal_of_id !== null) return [];
  const type = item.kind === "receita" ? "receita" : "despesa";
  return categories.filter((category) => category.type === type && (!category.archived_at || category.id === item.category_id))
    .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
}

const narrowQuery = "(max-width: 719px)";
const watchNarrow = (notify: () => void) => {
  const media = window.matchMedia(narrowQuery);
  media.addEventListener("change", notify);
  return () => media.removeEventListener("change", notify);
};

/** Sugestão do modelo local (X-7): só aparece com o modelo ligado e só preenche o campo; salvar é com o botão da revisão. */
export function SuggestCategory(props: { item: Transaction; onUse: (categoryId: number) => void }) {
  // A chave descarta a resposta de um lançamento que já saiu da tela: ela não aparece nem é aceita no seguinte.
  return <Suggestion key={`${props.item.id}-${props.item.revision}`} {...props} />;
}

function Suggestion({ item, onUse }: { item: Transaction; onUse: (categoryId: number) => void }) {
  const status = useSuggestionStatus();
  // R09 §5.1: a IA não é disparada pelo celular. O servidor também recusa (403) fora do PC.
  const narrow = useSyncExternalStore(watchNarrow, () => window.matchMedia(narrowQuery).matches);
  const [suggestion, setSuggestion] = useState<CategorySuggestion | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  if (narrow || !status.data?.enabled || item.review_state !== "pendente" || item.category_id !== null || item.kind === "transferencia" || item.reversal_of_id !== null) return null;
  async function ask() {
    if (busy) return;
    setBusy(true); setSuggestion(null); setMessage(""); setError("");
    try {
      const result = await postJson<CategorySuggestion>(`/api/money/transactions/${item.id}/suggest-category`);
      if (result.category_id === null) setMessage("O modelo local não tem sugestão para este lançamento.");
      else setSuggestion(result);
    } catch (failure) {
      setError(failure instanceof ApiError
        ? failure.code === "llm_unavailable" ? "O modelo local não respondeu. Nada foi salvo. Confira se o Ollama está aberto e tente de novo." : failure.message
        : "Não foi possível pedir a sugestão. Nada foi salvo. Tente de novo.");
    } finally { setBusy(false); }
  }
  return <div className="suggest">
    <Button variant="ghost" aria-disabled={busy || undefined} onClick={() => void ask()}>{busy ? "Pedindo sugestão…" : "Sugerir categoria"}</Button>
    <p className="money-note" role="status">
      {suggestion ? `Sugestão do modelo local: ${suggestion.category_name}. Nada foi salvo.` : message}
    </p>
    {suggestion && suggestion.category_id !== null && <Button variant="secondary" onClick={() => onUse(suggestion.category_id!)}>{`Usar ${suggestion.category_name}`}</Button>}
    {error && <p className="notice notice--attention" role="alert"><Icon name="i-atencao" />{error}</p>}
  </div>;
}

export interface Offer { suggestion: RuleDraft; total: number | null; preview: RulePreview | null; key: string }

export function RuleOffer({ offer, names, onDone }: { offer: Offer; names: Map<number, string>; onDone: (status: string | null) => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [savedRule, setSavedRule] = useState<Rule | null>(null);
  const [approved, setApproved] = useState<RulePreview | null>(null);
  const [changed, setChanged] = useState(false);
  const refresh = useRefreshMoney();
  const total = approved?.items.length ?? offer.total ?? 0;
  async function create() {
    if (busy) return;
    setBusy(true); setError("");
    try {
      const rule = savedRule ?? await postJson<Rule>("/api/money/category-rules", offer.suggestion);
      setSavedRule(rule);
      void refresh();
      let applied = 0;
      if (total > 0) {
        const preview = approved ?? await previewRule(rule.id);
        setApproved(preview);
        // IDs e revisões fazem parte da aprovação, mesmo quando a contagem é igual.
        const same = preview.items.length === offer.preview?.items.length && preview.items.every((item) =>
          offer.preview?.items.some((old) => old.transaction_id === item.transaction_id && old.expected_revision === item.expected_revision));
        if (!approved && !same) { setChanged(true); return; }
        if (preview.items.length > 0) applied = await applyRule(preview);
      }
      onDone(applied ? `Regra criada e aplicada a ${plural(applied, "lançamento", "lançamentos")}.` : "Regra criada.");
    } catch (failure) {
      setError(failure instanceof ApiError ? failure.message : "Não foi possível criar a regra. Tente de novo.");
      if (failure instanceof ApiError && failure.status === 409) { setApproved(null); setChanged(false); }
    } finally { setBusy(false); }
  }
  return <section className="rule-offer" aria-labelledby="rule-offer-title">
    <h2 id="rule-offer-title">Criar regra</h2>
    <p>{ruleSentence(offer.suggestion, names.get(offer.suggestion.category_id) ?? "a categoria escolhida", null, "despesa")}</p>
    <p className="money-note">{offer.total === null ? "Conferindo quantos lançamentos para revisar entram nela…"
      : total > 0 ? `${plural(total, "lançamento", "lançamentos")} para revisar também ${total === 1 ? "entra" : "entram"} nela.` : "Nenhum outro lançamento para revisar entra nela agora."}</p>
    {changed && <p className="notice notice--attention"><Icon name="i-atencao" />Os lançamentos mudaram. Confira o alcance e confirme a aplicação.</p>}
    {error && <p className="notice notice--attention" role="alert"><Icon name="i-atencao" />{error}</p>}
    <div className="review__actions">
      <Button variant="secondary" aria-disabled={busy || offer.total === null || undefined} onClick={() => { if (offer.total !== null) void create(); }}>{savedRule ? approved ? changed ? "Confirmar aplicação" : "Tentar aplicação de novo" : "Tentar prévia de novo" : total > 0 ? "Criar regra e aplicar" : "Criar regra"}</Button>
      <Button variant="ghost" aria-disabled={busy || undefined} onClick={() => { if (!busy) onDone(null); }}>Agora não</Button>
    </div>
  </section>;
}

/** Revisa ou corrige um lançamento; devolve a sugestão de regra quando a categoria mudou. */
export async function saveReview(item: Transaction, categoryId: number | null, state: Transaction["review_state"]): Promise<Transaction> {
  const body: Record<string, unknown> = { expected_revision: item.revision, review_state: state };
  if (item.kind !== "transferencia" && item.reversal_of_id === null && categoryId !== item.category_id) body.category_id = categoryId;
  return patchJson<Transaction>(`/api/money/transactions/${item.id}`, body);
}

/** Aviso da F-2: o lançamento aparece numa sugestão de transferência e a confirmação é na outra tela. */
export function MaybeTransfer() {
  return <>
    <p className="notice notice--attention"><Icon name="i-banco" />Este lançamento pode ser uma transferência entre contas suas. Confirme o par em Transferências.</p>
    <div><ButtonLink to="/dinheiro/transferencias">Ver em Transferências</ButtonLink></div>
  </>;
}

export function TransactionSheet({ item, suggested = false, categories, accounts, onClose, saved, returnFocus }: {
  item: Transaction; suggested?: boolean; categories: Category[]; accounts: Account[]; onClose: () => void;
  saved: (result: Transaction, text: string) => void; returnFocus: { current: (() => HTMLElement | null) | null };
}) {
  const options = categoryOptions(item, categories);
  const [category, setCategory] = useState(item.category_id ? String(item.category_id) : "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [linking, setLinking] = useState(false);
  const names = new Map(categories.map((entry) => [entry.id, entry.name]));
  const account = accounts.find((entry) => entry.id === item.account_id);
  const busyRef = useRef(false);
  async function send(close: () => void, state: Transaction["review_state"]) {
    if (busyRef.current) return;
    busyRef.current = true; setBusy(true); setError("");
    try {
      const result = await saveReview(item, category ? Number(category) : null, state);
      saved(result, state === "revisado" ? "Lançamento revisado." : "Lançamento voltou para revisar.");
      close();
    } catch (failure) {
      setError(failure instanceof ApiError ? failure.message : "Não foi possível salvar o lançamento. Tente de novo.");
    } finally { busyRef.current = false; setBusy(false); }
  }
  return <Sheet title={item.description_original} onClose={onClose} busy={busy} returnFocus={returnFocus}>
    {(close) => <div className="sheet__body">
      <p className="review__amount"><Amount item={item} currency={account?.currency} /></p>
      <p className="review__facts"><span>{shortDate(item.posted_on)}</span><Details item={item} category={names.get(item.category_id ?? 0)} account={account?.name} currency={account?.currency} /></p>
      {item.reversal_of_id !== null && <p className="money-note">O estorno segue a categoria da compra.</p>}
      <LinkPurchase item={item} currency={account?.currency} categories={categories} done={(result, text) => { saved(result, text); close(); }} choosing={linking} setChoosing={setLinking} />
      {!linking && options.length > 0 && <div className="field"><label className="field__label" htmlFor="tx-category">Categoria</label>
        <select id="tx-category" className="field__control" value={category} onChange={(event) => setCategory(event.target.value)}>
          <option value="">Sem categoria</option>
          {options.map((entry) => <option key={entry.id} value={entry.id}>{entry.name}</option>)}
        </select></div>}
      {!linking && <SuggestCategory item={item} onUse={(id) => setCategory(String(id))} />}
      {suggested && <MaybeTransfer />}
      {item.kind === "transferencia" && <p className="money-note">Transferência entre contas próprias não entra nas saídas nem nas entradas.</p>}
      {error && <p className="notice notice--attention" role="alert"><Icon name="i-atencao" />{error}</p>}
      <SheetActions close={close} busy={busy}>
        {!linking && (item.review_state === "pendente" || item.reversal_of_id === null) && <Button variant="primary" aria-disabled={busy || undefined} onClick={() => void send(close, "revisado")}>{item.review_state === "pendente" ? "Marcar como revisado" : "Salvar categoria"}</Button>}
        {!linking && item.review_state === "revisado" && <Button aria-disabled={busy || undefined} onClick={() => void send(close, "pendente")}>Voltar para revisar</Button>}
      </SheetActions>
    </div>}
  </Sheet>;
}
