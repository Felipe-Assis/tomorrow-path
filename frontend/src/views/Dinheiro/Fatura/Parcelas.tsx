// Compras parceladas da fatura: as parcelas do mês da fatura (GET /installments) das compras deste
// cartão, com a edição do que o PATCH /installment-purchases/{id} permite. Ligar parcela a
// lançamento fica de fora: a identidade nasce na importação (03 §4.1).
import { useState, type FormEvent, type ReactNode } from "react";
import { ApiError, patchJson } from "../../../api/client";
import { Icon } from "../../../app/Icons";
import { monthLabel, parseMonth } from "../../../app/month";
import Button from "../../../components/Button";
import FormInput from "../../../components/FormInput";
import { parseMonthInput } from "../../../components/FormInput/parse";
import { useRefreshMonth } from "../../Mes/api";
import { money, type Currency } from "../model";
import { FieldError, Sheet, SheetActions } from "../shared";
import { purchaseChanges, purchaseForm, type Installment, type Purchase, type PurchaseForm } from "./model";

const states = { prevista: "prevista", lancada: "lançada", cancelada: "cancelada" } as const;

/** `state`: só com as duas leituras (parcelas e compras) a seção pode dizer que não há compra parcelada. */
export default function Parcelas({ month, currency, closed, state, installments, purchases, onSaved }: {
  month: string; currency: Currency; closed: boolean; state: "ready" | "loading" | "error"; installments: Installment[]; purchases: Purchase[]; onSaved: (text: string) => void;
}) {
  const [editing, setEditing] = useState<Purchase | null>(null);
  const byId = new Map(purchases.map((purchase) => [purchase.id, purchase]));
  const rows = installments.filter((item) => byId.has(item.purchase_id) && item.expected_month === month);
  return <section aria-labelledby="invoice-installments">
    <h2 id="invoice-installments">Compras parceladas</h2>
    {state === "loading" ? <p>Carregando as compras parceladas…</p>
      : state === "error" ? <p>Não foi possível carregar as compras parceladas.</p>
      : rows.length ? <ul className="money-list">{rows.map((item) => {
      const purchase = byId.get(item.purchase_id)!;
      const total = purchase.total_cents === null ? null : `total ${money(purchase.total_cents, currency)}`;
      return <li key={item.id}>
        <div className="money-list__main">
          <span className="money-list__name">{purchase.description}</span>
          <span className="money-note"><Icon name="i-parcela" /> {[`Parcela ${item.number} de ${purchase.total_count}`, states[item.state],
            item.quality === "estimado" ? "valor estimado" : null, total].filter(Boolean).join(" · ")}</span>
        </div>
        <div className="money-list__side">
          <b className="money-list__value">{money(item.obligation_cents, currency)}</b>
          {!closed && <Button aria-label={`Editar compra ${purchase.description}`} onClick={() => setEditing(purchase)}>Editar compra</Button>}
        </div>
      </li>;
    })}</ul> : <p>Nenhuma compra parcelada nesta fatura.</p>}
    {editing && <PurchaseSheet purchase={editing} currency={currency} onClose={() => setEditing(null)} saved={onSaved} />}
  </section>;
}

function PurchaseSheet({ purchase, currency, onClose, saved }: { purchase: Purchase; currency: Currency; onClose: () => void; saved: (text: string) => void }) {
  const [form, setForm] = useState<PurchaseForm>(purchaseForm(purchase));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const refresh = useRefreshMonth();
  const set = (key: keyof PurchaseForm) => (value: string | boolean) => setForm((previous) => ({ ...previous, [key]: value }));

  async function submit(event: FormEvent, close: () => void) {
    event.preventDefault();
    if (busy) return;
    const { changes, errors: problems } = purchaseChanges(purchase, form);
    setErrors(problems);
    if (Object.keys(problems).length) { document.getElementById(`purchase-${Object.keys(problems)[0]}`)?.focus(); return; }
    if (Object.keys(changes).length === 1) { close(); return; }
    setBusy(true); setError("");
    try {
      await patchJson<Purchase>(`/api/money/installment-purchases/${purchase.id}`, changes);
      saved("Compra parcelada salva.");
      close();
    } catch (failure) {
      setError(failure instanceof ApiError && failure.code === "revision_conflict"
        ? "A compra mudou desde a última leitura. Os dados foram recarregados: feche e abra de novo para conferir."
        : failure instanceof ApiError ? failure.message : "Não foi possível salvar a compra. Tente de novo.");
      if (failure instanceof ApiError && failure.status === 409) void refresh();
    } finally { setBusy(false); }
  }

  const describe = (key: string) => ({ id: `purchase-${key}`, name: key, "aria-invalid": Boolean(errors[key]) || undefined, "aria-describedby": errors[key] ? `purchase-${key}-error` : undefined });
  const field = (key: keyof PurchaseForm, label: string, control: ReactNode, hint?: string) => <div className="field">
    <label className="field__label" htmlFor={`purchase-${key}`}>{label}</label>{control}
    {hint && <p className="field__hint">{hint}</p>}<FieldError id={`purchase-${key}-error`} message={errors[key]} />
  </div>;
  const firstMonth = parseMonth(parseMonthInput(form.firstMonth) ?? "");
  const first = firstMonth ? monthLabel(firstMonth).full : "";
  return <Sheet title={`Editar ${purchase.description}`} onClose={onClose} busy={busy}>
    {(close) => <form onSubmit={(event) => void submit(event, close)} noValidate aria-busy={busy}>
      {field("description", "Descrição", <input {...describe("description")} className="field__control" autoComplete="off" value={form.description} onChange={(event) => set("description")(event.target.value)} />)}
      <FormInput id="purchase-purchasedOn" label="Data da compra" kind="date" value={form.purchasedOn} onChange={set("purchasedOn")} error={errors.purchasedOn} optional />
      {field("count", "Número de parcelas", <input {...describe("count")} className="field__control" inputMode="numeric" autoComplete="off" value={form.count} onChange={(event) => set("count")(event.target.value)} />)}
      {field("total", currency === "USD" ? "Valor total em dólares" : "Valor total", <input {...describe("total")} className="field__control field__control--money" inputMode="decimal" autoComplete="off" placeholder="0,00" value={form.total} onChange={(event) => set("total")(event.target.value)} />,
        "Com o total, as parcelas que faltam são recalculadas.")}
      <FormInput id="purchase-firstMonth" label="Mês da primeira parcela" kind="month" value={form.firstMonth} onChange={set("firstMonth")} error={errors.firstMonth} optional
        note={first ? `As parcelas previstas contam a partir de ${first}.` : undefined} />
      {field("quality", "Valor das parcelas", <select {...describe("quality")} className="field__control" value={form.quality} onChange={(event) => set("quality")(event.target.value)}>
        <option value="informado">Informado na fatura</option><option value="estimado">Estimado</option>
      </select>)}
      <label className="money-check"><input type="checkbox" checked={form.cancelled} onChange={(event) => set("cancelled")(event.target.checked)} />Compra cancelada</label>
      {form.cancelled && <p className="money-note">As parcelas previstas saem das próximas faturas. As já lançadas ficam.</p>}
      {error && <p className="notice notice--attention" role="alert"><Icon name="i-atencao" />{error}</p>}
      <SheetActions close={close} busy={busy}>
        <Button type="submit" variant="primary" aria-disabled={busy || undefined}>{busy ? "Salvando…" : "Salvar compra"}</Button>
      </SheetActions>
    </form>}
  </Sheet>;
}
