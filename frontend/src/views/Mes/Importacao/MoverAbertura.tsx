// Compartilhado por Contas e Importação: a prévia preserva o saldo ao mover a abertura nas duas
// direções. Data e saldo vão juntos no PATCH; o dono pode corrigir a sugestão pelo extrato.
import { useEffect, useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { ApiError, patchJson, request } from "../../../api/client";
import type { components } from "../../../api/types";
import { Icon } from "../../../app/Icons";
import Button from "../../../components/Button";
import { money, signedMoney, type Account } from "../../Dinheiro/model";
import { FieldError, Sheet, SheetActions } from "../../Dinheiro/shared";
import { fullDate } from "./Mapeamento/model";
import { signedCents } from "./NovaConta";

type OpeningPreview = components["schemas"]["OpeningPreviewOut"];

const dayBefore = (iso: string) => {
  const value = new Date(`${iso}T00:00:00Z`);
  value.setUTCDate(value.getUTCDate() - 1);
  return value.toISOString().slice(0, 10);
};
/** −R$ 1.950,00 → "−1.950,00", o formato que o campo aceita de volta. */
const inputText = (cents: number) => money(cents).replace(/R\$\s/, "");
// Depois de mover, o foco vai para a frase que diz o que mudou; sem mover, volta para o botão.
const toStatus = { current: () => document.getElementById("import-done-status") };

export default function MoverAbertura({ account, date, onClose, onMoved, extra, returnFocus = toStatus }: {
  account: Account;
  date: string;
  onClose: () => void;
  onMoved: (account: Account, cents: number) => void;
  /** Outros campos da conta que seguem no mesmo PATCH (Dinheiro › Contas). */
  extra?: object;
  returnFocus?: { current: (() => HTMLElement | null) | null };
}) {
  const preview = useQuery({
    // Fora de ["money", "accounts"]: mover invalida as contas, e a prévia não deve ser lida de novo
    // depois que a abertura já mudou.
    queryKey: ["opening-preview", account.id, date],
    queryFn: () => request<OpeningPreview>(`/api/money/accounts/${account.id}/opening-preview?${new URLSearchParams({ opening_date: date })}`),
    retry: false,
  });
  const [balance, setBalance] = useState<string | null>(null);
  const [fieldError, setFieldError] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const suggested = preview.data?.opening_balance_cents;
  useEffect(() => { if (suggested !== undefined) setBalance((current) => current ?? inputText(suggested)); }, [suggested]);

  async function submit(event: FormEvent, close: () => void) {
    event.preventDefault();
    if (busy || balance === null) return;
    const cents = signedCents(balance);
    if (cents === null) { setFieldError("Use só números, como 1.600 ou 1.600,00."); document.getElementById("move-opening-balance")?.focus(); return; }
    setFieldError(""); setBusy(true); setError("");
    try {
      const saved = await patchJson<Account>(`/api/money/accounts/${account.id}`, { expected_revision: account.revision, ...extra, opening_date: date, opening_balance_cents: cents });
      onMoved(saved, cents);
      close();
    } catch (failure) {
      setError(failure instanceof ApiError ? failure.message : "Não foi possível mover a abertura. Tente de novo.");
    } finally { setBusy(false); }
  }

  const data = preview.data;
  const earlier = date < account.opening_date;
  const range = `de ${fullDate(earlier ? date : account.opening_date)} até ${fullDate(dayBefore(earlier ? account.opening_date : date))}`;
  const destination = earlier ? "saem do saldo de abertura" : "entram no saldo de abertura e ficam fora do saldo a partir da nova data";
  const summary = !data ? "" : data.transactions_count === 0 ? `Não há lançamentos ${range}. O saldo de abertura continua o mesmo.`
    : data.transactions_count === 1 ? `O lançamento ${range} soma ${signedMoney(data.transactions_sum_cents, data.transactions_sum_cents < 0 ? "despesa" : "receita")} e ${earlier ? "sai do saldo de abertura" : "entra no saldo de abertura e fica fora do saldo a partir da nova data"}.`
    : `Os ${data.transactions_count} lançamentos ${range} somam ${signedMoney(data.transactions_sum_cents, data.transactions_sum_cents < 0 ? "despesa" : "receita")} e ${destination}.`;
  return <Sheet title={`Mover a abertura para ${fullDate(date)}`} onClose={onClose} busy={busy} returnFocus={returnFocus}>
    {(close) => <form onSubmit={(event) => void submit(event, close)} noValidate aria-busy={busy || preview.isPending}>
      {preview.isPending && <p role="status">Calculando o saldo desse dia…</p>}
      {preview.isError && <p className="notice notice--attention" role="alert"><Icon name="i-atencao" />
        {preview.error instanceof ApiError ? preview.error.message : "Não foi possível calcular o saldo desse dia."} <Button variant="ghost" onClick={() => void preview.refetch()}>Tentar de novo</Button></p>}
      {data && balance !== null && <>
        <p>{summary} Com o saldo sugerido, o saldo da conta não muda.</p>
        <div className="field"><label className="field__label" htmlFor="move-opening-balance">{`Saldo em ${fullDate(date)}`}</label>
          <input id="move-opening-balance" className="field__control field__control--money" inputMode="decimal" autoComplete="off" value={balance} disabled={busy}
            aria-invalid={Boolean(fieldError) || undefined} aria-describedby={fieldError ? "move-opening-balance-error move-opening-balance-hint" : "move-opening-balance-hint"}
            onChange={(event) => setBalance(event.target.value)} />
          <p id="move-opening-balance-hint" className="field__hint">{`Calculado pelo saldo de abertura atual ${earlier ? "menos" : "mais"} esses lançamentos. Mude se o extrato do banco mostrar outro saldo nesse dia.`}</p>
          <FieldError id="move-opening-balance-error" message={fieldError} /></div>
      </>}
      {error && <p className="notice notice--attention" role="alert"><Icon name="i-atencao" />{error}</p>}
      <SheetActions close={close} busy={busy}>
        {data && <Button type="submit" variant="primary" aria-disabled={busy || undefined}>{busy ? "Movendo…" : "Mover a abertura"}</Button>}
      </SheetActions>
    </form>}
  </Sheet>;
}
