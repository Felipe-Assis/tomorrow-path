import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiError, postJson, request } from "../../../api/client";
import Button from "../../../components/Button";
import { billName, dismissKey, monthsLine, readDismissed, recurringSentence, saveDismissed, visibleSuggestions, type Recurring } from "./recurring";

export const suggestionsKey = ["money", "recurring-suggestions"] as const;

/** Despesas que apareceram 3 meses seguidos e ainda não são conta fixa. Nada é criado sem o toque. */
export default function RecurringBills() {
  const cache = useQueryClient();
  const heading = useRef<HTMLHeadingElement>(null);
  const [dismissed, setDismissed] = useState(readDismissed);
  const [done, setDone] = useState("");
  const [acted, setActed] = useState(0);
  const query = useQuery({ queryKey: suggestionsKey, queryFn: () => request<Recurring[]>("/api/money/recurring-suggestions"), retry: false, staleTime: 5 * 60_000 });
  const create = useMutation({
    mutationFn: (item: Recurring) => postJson("/api/money/fixed-bills", { name: billName(item.description), day_of_month: item.day_of_month, amount_cents: item.amount_cents, category_id: item.category_id }),
    onSuccess: async (_, item) => {
      await Promise.all([cache.invalidateQueries({ queryKey: ["calendar"] }), cache.invalidateQueries({ queryKey: suggestionsKey })]);
      setDone(`${billName(item.description)} agora é conta fixa.`);
      setActed((n) => n + 1);
    },
  });
  const shown = visibleSuggestions(query.data ?? [], dismissed);
  // O botão clicado some da tela; o foco vai para o título ou, sem ele, para "Adicionar conta fixa".
  useEffect(() => { if (acted) (heading.current ?? document.getElementById("add-fixed-bill"))?.focus(); }, [acted]);
  if (!shown.length && !done) return null;
  function later(item: Recurring) {
    const next = [...dismissed, dismissKey(item)];
    setDismissed(next);
    saveDismissed(next);
    setActed((n) => n + 1);
  }
  return <section className="calendar__recurring" aria-labelledby="recurring-title">
    <h3 id="recurring-title" ref={heading} tabIndex={-1}>Contas que se repetem</h3>
    {done && <p role="status">{done}</p>}
    <ul>{shown.map((item) => <li key={dismissKey(item)}>
      <p>{recurringSentence(item)}</p>
      <p className="calendar__hint">{monthsLine(item.months)}{item.category_name && ` Categoria: ${item.category_name}.`}</p>
      <div className="calendar__recurring-actions">
        <Button disabled={create.isPending} onClick={() => { setDone(""); create.mutate(item); }}>Virar conta fixa</Button>
        <Button variant="ghost" disabled={create.isPending} onClick={() => later(item)}>Agora não</Button>
      </div>
    </li>)}</ul>
    {create.isError && <p role="alert">{create.error instanceof ApiError ? create.error.message : "Não foi possível criar a conta fixa. Tente de novo."}</p>}
  </section>;
}
