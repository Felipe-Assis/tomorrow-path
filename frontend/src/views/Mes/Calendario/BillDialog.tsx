import { useEffect, useRef, useState, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ApiError, del, patchJson, postJson, putJson } from "../../../api/client";
import type { components } from "../../../api/types";
import Button from "../../../components/Button";
import { monthLabel, parseMonth } from "../../../app/month";
import { centsInput, money, shortDate } from "../../Dinheiro/model";
import { FieldError } from "../../Dinheiro/shared";
import { useCategories } from "../../Dinheiro/api";
import { suggestionsKey } from "./RecurringBills";
import { billTemplates, firstDueElsewhere, firstMonthOptions, scheduleFor, templateCategory, type TemplateId } from "./templates";

type Calendar = components["schemas"]["CalendarOut"];
type Bill = components["schemas"]["FixedBillOut"];

/** `onCreated` recebe o mês do primeiro vencimento quando a conta nova não aparece no mês aberto. */
export default function BillDialog({ bill, data, onClose, onCreated }: { bill?: Bill; data: Calendar; onClose: () => void; onCreated?: (elsewhere: { name: string; month: string } | null) => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const opener = useRef<Element | null>(document.activeElement);
  const cache = useQueryClient();
  const [name, setName] = useState(bill?.name ?? "");
  const [day, setDay] = useState(String(bill?.day_of_month ?? 1));
  const [amount, setAmount] = useState(bill ? `${Math.trunc(bill.amount_cents / 100)},${String(bill.amount_cents % 100).padStart(2, "0")}` : "");
  const linked = data.dues.find((due) => due.fixed_bill_id === bill?.id)?.transaction_id;
  const [transaction, setTransaction] = useState(linked ? String(linked) : "");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [template, setTemplate] = useState<TemplateId | null>(null);
  const [installments, setInstallments] = useState(false);
  const [firstMonth, setFirstMonth] = useState(data.month);
  // Só a criação sugere categoria; editar não busca a lista.
  const categories = useCategories(!bill);
  const category = template ? templateCategory(template, categories.data ?? []) : undefined;
  // Salvar antes de a lista chegar gravaria a conta sem a categoria do modelo.
  const waiting = template !== null && categories.isLoading;
  const scheduled = template !== null || bill?.first_month != null;
  const mutation = useMutation({
    mutationFn: (action: () => Promise<unknown>) => action(),
    onMutate: () => setErrors({}),
    onSuccess: async () => {
      await Promise.all([cache.invalidateQueries({ queryKey: ["calendar"] }), cache.invalidateQueries({ queryKey: suggestionsKey })]);
      dialog.current?.close();
    },
  });
  useEffect(() => {
    dialog.current?.showModal();
    title.current?.focus();
    return () => {
      // A atualização pode remover o botão Editar; restaura só depois do commit do DOM.
      const back = opener.current;
      if (back instanceof HTMLElement && back !== document.body && back.isConnected) back.focus();
      else document.getElementById("add-fixed-bill")?.focus();
    };
  }, []);
  function submit(event: FormEvent) {
    event.preventDefault();
    if (bill && !bill.active) return;
    const cents = centsInput(amount);
    const problems: Record<string, string> = {};
    if (!name.trim()) problems.name = "Escreva o nome da conta.";
    if (!/^\d+$/.test(day) || Number(day) < 1 || Number(day) > 31) problems.day = "Informe um dia de 1 a 31.";
    if (cents === null) problems.amount = "Informe o valor em reais, como 1.600,00.";
    setErrors(problems);
    const first = Object.keys(problems)[0];
    if (first) {
      mutation.reset();
      dialog.current?.querySelector<HTMLInputElement>(`[name="${first}"]`)?.focus();
      return;
    }
    const body = { name: name.trim(), day_of_month: Number(day), amount_cents: cents };
    if (bill) return mutation.mutate(() => patchJson(`/api/money/fixed-bills/${bill.id}`, { ...body, expected_revision: bill.revision }));
    if (waiting) return;
    const schedule = scheduleFor(template, installments, firstMonth);
    const elsewhere = firstDueElsewhere(data.month, data.today.slice(0, 7), schedule);
    mutation.mutate(async () => {
      await postJson("/api/money/fixed-bills", { ...body, ...schedule, ...(category && { category_id: category.id }) });
      onCreated?.(elsewhere ? { name: body.name, month: elsewhere } : null);
    });
  }
  function pick(id: TemplateId) {
    const next = template === id ? null : id;
    setTemplate(next);
    // Trocar de modelo troca o nome; um nome que a pessoa escreveu fica como está.
    const untouched = !name.trim() || Object.values(billTemplates).some((item) => item.name === name);
    if (untouched) setName(next ? billTemplates[next].name : "");
    // O app não sabe a data oficial: o dia sai do padrão e a pessoa informa.
    if (next && day === "1") setDay("");
    setErrors({});
  }
  const entries = data.days.flatMap((day) => (day.entries ?? []).filter((item) => item.reviewed && item.kind === "despesa" && (!item.fixed_bill_id || item.fixed_bill_id === bill?.id)).map((item) => ({ ...item, date: day.date })));
  return <dialog ref={dialog} className="sheet-dialog" aria-labelledby="bill-title" onClose={onClose} onCancel={(event) => { if (mutation.isPending) event.preventDefault(); }}>
    <form className="sheet" onSubmit={submit} noValidate>
      <h2 id="bill-title" className="sheet__title" ref={title} tabIndex={-1}>{bill ? "Editar conta fixa" : "Adicionar conta fixa"}</h2>
      {!bill && <div className="field" role="group" aria-labelledby="bill-template">
        <span id="bill-template">Usar um modelo</span>
        <div className="calendar__recurring-actions">{(Object.keys(billTemplates) as TemplateId[]).map((id) =>
          <Button key={id} aria-pressed={template === id} disabled={mutation.isPending} onClick={() => pick(id)}>{billTemplates[id].name}</Button>)}</div>
      </div>}
      <label className="field">Nome da conta<input name="name" className="field__control" disabled={bill?.active === false} value={name} onChange={(e) => { setName(e.target.value); setErrors({ ...errors, name: "" }); }} maxLength={120} aria-invalid={!!errors.name || undefined} aria-describedby={errors.name ? "bill-name-error" : undefined} required /></label>
      <FieldError id="bill-name-error" message={errors.name} />
      {template && category && <p className="field__hint">Categoria: {category.name}.</p>}
      {template && <>
        <label className="field">Como você paga<select name="plan" className="field__control" value={installments ? "parcelas" : "unica"} onChange={(e) => setInstallments(e.target.value === "parcelas")}>
          <option value="unica">Cota única</option>
          <option value="parcelas">{billTemplates[template].installments} parcelas mensais</option>
        </select></label>
        <label className="field">{installments ? "Mês da primeira parcela" : "Mês da cota única"}<select name="first_month" className="field__control" value={firstMonth} onChange={(e) => setFirstMonth(e.target.value)}>
          {firstMonthOptions(data.month).map((month) => <option key={month} value={month}>{monthLabel(parseMonth(month)!).full}</option>)}
        </select></label>
        <p id="bill-template-hint" className="field__hint">O dia e o valor mudam a cada ano. Confira no boleto antes de salvar.</p>
      </>}
      <label className="field">Dia do vencimento<input name="day" className="field__control" disabled={bill?.active === false} inputMode="numeric" value={day} onChange={(e) => { setDay(e.target.value); setErrors({ ...errors, day: "" }); }} aria-invalid={!!errors.day || undefined} aria-describedby={[errors.day && "bill-day-error", template && "bill-template-hint"].filter(Boolean).join(" ") || undefined} required /></label>
      <FieldError id="bill-day-error" message={errors.day} />
      <p className="field__hint">Se o mês for mais curto, vence no último dia.</p>
      <label className="field">{template && installments ? "Valor de cada parcela (R$)" : "Valor previsto (R$)"}<input name="amount" className="field__control" disabled={bill?.active === false} inputMode="decimal" value={amount} onChange={(e) => { setAmount(e.target.value); setErrors({ ...errors, amount: "" }); }} aria-invalid={!!errors.amount || undefined} aria-describedby={[errors.amount && "bill-amount-error", template && "bill-template-hint"].filter(Boolean).join(" ") || undefined} required /></label>
      <FieldError id="bill-amount-error" message={errors.amount} />
      <p className="field__hint">{bill?.active === false ? "Conta desativada. Você pode corrigir o pagamento deste mês." : `${scheduled ? "Repete todo ano, nos mesmos meses." : "Repete todo mês."} O pagamento só aparece ao vincular uma saída revisada.`}</p>
      {bill && <>
        <label className="field">Pagamento de {monthLabel(parseMonth(data.month)!).full}<select className="field__control" value={transaction} onChange={(e) => setTransaction(e.target.value)}>
          <option value="">Sem pagamento vinculado</option>
          {entries.map((entry) => <option key={entry.id} value={entry.id}>{shortDate(entry.date)} · {entry.description} · {money(-entry.amount_cents)}</option>)}
        </select></label>
        <Button disabled={mutation.isPending} onClick={() => mutation.mutate(() => putJson(`/api/money/fixed-bills/${bill.id}/links/${data.month}`, { expected_revision: bill.revision, transaction_id: transaction ? Number(transaction) : null }))}>Salvar vínculo do pagamento</Button>
      </>}
      {mutation.isError && <p role="alert">{mutation.error instanceof ApiError ? mutation.error.message : "Não foi possível salvar. Tente de novo."}</p>}
      <div className="sheet__actions">
        {bill?.active !== false && <Button type="submit" variant="primary" disabled={mutation.isPending || waiting}>Salvar conta</Button>}
        {bill?.active && <Button disabled={mutation.isPending} onClick={() => mutation.mutate(() => del(`/api/money/fixed-bills/${bill.id}?expected_revision=${bill.revision}`))}>Desativar conta</Button>}
        <Button disabled={mutation.isPending} variant="ghost" onClick={() => dialog.current?.close()}>Cancelar</Button>
      </div>
      {bill?.active && <p className="field__hint">Desativar tira as próximas ocorrências. Os pagamentos vinculados ficam no histórico.</p>}
    </form>
  </dialog>;
}
