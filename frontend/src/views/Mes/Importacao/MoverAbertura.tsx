// Compartilhado por Contas e Importação: a prévia preserva o saldo ao mover a abertura nas duas
// direções. Data e saldo vão juntos no PATCH; o dono pode corrigir a sugestão pelo extrato.
import { useEffect, useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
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
export const accountMoney = (account: Account, cents: number) => money(cents, account.currency);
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
  const client = useQueryClient();
  const preview = useQuery({
    queryKey: ["opening-preview", account.id, account.revision, date],
    queryFn: () => request<OpeningPreview>(`/api/money/accounts/${account.id}/opening-preview?${new URLSearchParams({ opening_date: date })}`),
    gcTime: 0,
    refetchOnMount: "always",
    // A base conferida fica estável durante a edição; o PATCH confere o intervalo de novo.
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    retry: false,
  });
  const [balance, setBalance] = useState<string | null>(null);
  const [fieldError, setFieldError] = useState("");
  const [error, setError] = useState("");
  const [needsPreview, setNeedsPreview] = useState(false);
  const [busy, setBusy] = useState(false);
  const data = preview.isFetchedAfterMount && !preview.isFetching && !preview.isError ? preview.data : undefined;
  const suggested = data?.opening_balance_cents;
  useEffect(() => { if (suggested !== undefined) setBalance(inputText(suggested)); }, [suggested, preview.dataUpdatedAt]);

  async function submit(event: FormEvent, close: () => void) {
    event.preventDefault();
    if (busy || balance === null || !data || needsPreview) return;
    const cents = signedCents(balance);
    if (cents === null) { setFieldError("Use só números, como 1.600 ou 1.600,00."); document.getElementById("move-opening-balance")?.focus(); return; }
    setFieldError(""); setBusy(true); setError("");
    try {
      const saved = await patchJson<Account>(`/api/money/accounts/${account.id}`, { expected_revision: account.revision, ...extra, opening_date: date, opening_balance_cents: cents,
        transactions_sum_cents: data.transactions_sum_cents, transactions_count: data.transactions_count });
      await client.cancelQueries({ queryKey: ["money", "accounts"] });
      client.setQueryData<Account[]>(["money", "accounts"], (current) => current?.map((item) => item.id === saved.id ? saved : item));
      onMoved(saved, saved.opening_balance_cents);
      close();
      void Promise.all([
        client.invalidateQueries({ queryKey: ["money", "accounts"] }),
        client.invalidateQueries({ queryKey: ["opening-preview"], refetchType: "none" }),
        client.invalidateQueries({ queryKey: ["month"] }),
      ]);
    } catch (failure) {
      if (failure instanceof ApiError && failure.code === "opening_preview_changed") {
        setNeedsPreview(true);
        setBalance(null);
      }
      setError(failure instanceof ApiError ? failure.message : "Não foi possível mover a abertura. Tente de novo.");
    } finally { setBusy(false); }
  }

  const earlier = date < account.opening_date;
  const range = `de ${fullDate(earlier ? date : account.opening_date)} a ${fullDate(dayBefore(earlier ? account.opening_date : date))}`;
  let summary = "";
  if (data) {
    const count = data.transactions_count;
    const one = count === 1;
    const total = signedMoney(data.transactions_sum_cents, data.transactions_sum_cents < 0 ? "despesa" : "receita", account.currency);
    // Recuar tira os lançamentos do saldo de abertura; avançar põe dentro dele, e eles ficam só no histórico.
    const effect = earlier ? ` e ${one ? "sai" : "saem"} do saldo de abertura.`
      : `. ${one ? "Ele passa" : "Eles passam"} a contar dentro do saldo de ${fullDate(date)} e ${one ? "fica" : "ficam"} só no histórico.`;
    summary = count === 0 ? `Não há lançamentos ${range}. O saldo de abertura continua o mesmo.`
      : `${one ? "O lançamento" : `Os ${count} lançamentos`} ${range} ${one ? "soma" : "somam"} ${total}${effect}`;
  }
  // Com outro saldo, a conta muda: mostra quanto ela passa a valer. A soma é feita em BigInt; fora do
  // inteiro seguro, o número seria mostrado arredondado, então o texto avisa em vez de exibir.
  const typed = balance === null ? null : signedCents(balance);
  let result = "";
  if (data && typed !== null) {
    if (typed === data.opening_balance_cents) result = " Com o saldo sugerido, o saldo da conta não muda.";
    else {
      const next = BigInt(account.balance_cents) + BigInt(typed) - BigInt(data.opening_balance_cents);
      result = next > BigInt(Number.MAX_SAFE_INTEGER) || next < BigInt(Number.MIN_SAFE_INTEGER)
        ? " Esse saldo deixaria o saldo da conta grande demais para o TomorrowPath. Confira o valor no extrato."
        : ` O saldo da conta passa a ${accountMoney(account, Number(next))}.`;
    }
  }
  return <Sheet title={`Mover a abertura para ${fullDate(date)}`} onClose={onClose} busy={busy} returnFocus={returnFocus}>
    {(close) => <form onSubmit={(event) => void submit(event, close)} noValidate aria-busy={busy || preview.isFetching}>
      {preview.isFetching && <p role="status">Calculando o saldo desse dia…</p>}
      {preview.isError && <p className="notice notice--attention" role="alert"><Icon name="i-atencao" />
        {preview.error instanceof ApiError ? preview.error.message : "Não foi possível calcular o saldo desse dia."} <Button variant="ghost" onClick={() => void preview.refetch()}>Tentar de novo</Button></p>}
      {data && balance !== null && <>
        <p>{summary}{result}</p>
        <div className="field"><label className="field__label" htmlFor="move-opening-balance">{`Saldo em ${fullDate(date)}${account.currency === "USD" ? " (USD)" : ""}`}</label>
          <input id="move-opening-balance" className="field__control field__control--money" inputMode="decimal" autoComplete="off" value={balance} disabled={busy}
            aria-invalid={Boolean(fieldError) || undefined} aria-describedby={fieldError ? "move-opening-balance-error move-opening-balance-hint" : "move-opening-balance-hint"}
            onChange={(event) => setBalance(event.target.value)} />
          <p id="move-opening-balance-hint" className="field__hint">{`Calculado pelo saldo de abertura atual ${earlier ? "menos" : "mais"} esses lançamentos. Mude se o extrato do banco mostrar outro saldo nesse dia.`}</p>
          <FieldError id="move-opening-balance-error" message={fieldError} /></div>
      </>}
      {error && <p className="notice notice--attention" role="alert"><Icon name="i-atencao" />{error}</p>}
      <SheetActions close={close} busy={busy}>
        {needsPreview ? <Button variant="primary" disabled={preview.isFetching} onClick={() => {
          if (preview.isFetching) return;
          setFieldError("");
          void preview.refetch().then((result) => { if (result.isSuccess) { setNeedsPreview(false); setError(""); } });
        }}>Calcular nova prévia</Button> : data && balance !== null && <Button type="submit" variant="primary" aria-disabled={busy || undefined}>{busy ? "Movendo…" : "Mover a abertura"}</Button>}
      </SheetActions>
    </form>}
  </Sheet>;
}
