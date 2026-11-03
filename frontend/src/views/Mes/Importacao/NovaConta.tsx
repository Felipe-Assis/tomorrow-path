// Nova conta pela importação (I-2, item 10): quem chega pela primeira vez cria a conta sem sair da
// tela, pela rota de contas que já existe (POST /api/money/accounts). Investimento fica em Dinheiro.
import { useRef, useState, type FormEvent } from "react";
import { ApiError, postJson } from "../../../api/client";
import { Icon } from "../../../app/Icons";
import Button from "../../../components/Button";
import { centsInput, type Account } from "../../Dinheiro/model";
import { FieldError, Sheet, SheetActions } from "../../Dinheiro/shared";

const kinds = [["corrente", "Conta corrente"], ["cartao", "Cartão de crédito"], ["carteira", "Carteira"]] as const;

/** "1.200,50" ou "−1.200,50": cartão começa devendo, então o sinal é aceito. */
export function signedCents(value: string): number | null {
  const text = value.trim().replace(/^[−-]\s*/, "");
  const cents = centsInput(text || "0");
  return cents === null ? null : /^[−-]/.test(value.trim()) ? -cents : cents;
}

// Ao fechar, o foco vai para o seletor de conta, que já mostra a conta nova.
const toAccount = { current: () => document.getElementById("bank-account") };

export default function NovaConta({ today, onClose, onCreated }: { today: string; onClose: () => void; onCreated: (account: Account) => void }) {
  const [name, setName] = useState("");
  const [kind, setKind] = useState<(typeof kinds)[number][0]>("corrente");
  const [balance, setBalance] = useState("");
  const [opening, setOpening] = useState(today);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const form = useRef<HTMLFormElement>(null);

  async function submit(event: FormEvent, close: () => void) {
    event.preventDefault();
    if (busy) return;
    const cents = signedCents(balance);
    const problems: Record<string, string> = {};
    if (!name.trim()) problems.name = "Dê um nome à conta.";
    if (cents === null) problems.balance = "Use só números, como 1.600 ou 1.600,00.";
    if (!/^\d{4}-\d{2}-\d{2}$/.test(opening)) problems.opening = "Escolha a data do saldo inicial.";
    setErrors(problems);
    if (Object.keys(problems).length) { form.current?.querySelector<HTMLElement>(`[name="${Object.keys(problems)[0]}"]`)?.focus(); return; }
    setBusy(true); setError("");
    try {
      const account = await postJson<Account>("/api/money/accounts", { name: name.trim(), kind, opening_balance_cents: cents, opening_date: opening });
      onCreated(account);
      close();
    } catch (failure) {
      setError(failure instanceof ApiError ? failure.message : "Não foi possível salvar a conta. Tente de novo.");
    } finally { setBusy(false); }
  }

  const describe = (key: string, hint = false) => ({ id: `new-account-${key}`, name: key, "aria-invalid": Boolean(errors[key]) || undefined,
    "aria-describedby": [errors[key] ? `new-account-${key}-error` : "", hint ? `new-account-${key}-hint` : ""].filter(Boolean).join(" ") || undefined });
  return <Sheet title="Nova conta" onClose={onClose} busy={busy} returnFocus={toAccount}>
    {(close) => <form ref={form} onSubmit={(event) => void submit(event, close)} noValidate aria-busy={busy}>
      <div className="field"><label className="field__label" htmlFor="new-account-name">Nome</label>
        <input {...describe("name")} className="field__control" autoComplete="off" maxLength={120} value={name} onChange={(event) => setName(event.target.value)} />
        <FieldError id="new-account-name-error" message={errors.name} /></div>
      <div className="field"><label className="field__label" htmlFor="new-account-kind">Tipo</label>
        <select {...describe("kind")} className="field__control" value={kind} onChange={(event) => setKind(event.target.value as typeof kind)}>
          {kinds.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select></div>
      <div className="field"><label className="field__label" htmlFor="new-account-balance">Saldo inicial</label>
        <input {...describe("balance", true)} className="field__control field__control--money" inputMode="decimal" autoComplete="off" placeholder="0,00" value={balance} onChange={(event) => setBalance(event.target.value)} />
        <p id="new-account-balance-hint" className="field__hint">{kind === "cartao" ? "Fatura em aberto entra com o sinal de menos, como −1.200,50. O saldo inicial não conta como entrada." : "O saldo inicial não conta como entrada."}</p>
        <FieldError id="new-account-balance-error" message={errors.balance} /></div>
      <div className="field"><label className="field__label" htmlFor="new-account-opening">Data de abertura</label>
        <input {...describe("opening", true)} className="field__control" type="date" value={opening} onChange={(event) => setOpening(event.target.value)} />
        <p id="new-account-opening-hint" className="field__hint">Dia do saldo inicial. Para importar um histórico, use uma data antes da primeira linha da planilha.</p>
        <FieldError id="new-account-opening-error" message={errors.opening} /></div>
      {error && <p className="notice notice--attention" role="alert"><Icon name="i-atencao" />{error}</p>}
      <SheetActions close={close} busy={busy}>
        <Button type="submit" variant="primary" aria-disabled={busy || undefined}>{busy ? "Salvando…" : "Salvar conta"}</Button>
      </SheetActions>
    </form>}
  </Sheet>;
}
