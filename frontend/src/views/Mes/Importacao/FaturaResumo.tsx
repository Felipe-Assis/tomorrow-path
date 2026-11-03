import type { FormEvent } from "react";
import Button, { ButtonLink } from "../../../components/Button";
import { money } from "../../Dinheiro/model";
import { fullDate } from "./Mapeamento/model";
import { statementReady, type CardStatement, type StatementDates } from "./cardStatement";

export default function FaturaResumo({ statement, dates, busy, newAmount, needsConfirmation = false, error, onRefresh, onChange, onConfirm }: {
  statement: CardStatement; dates: StatementDates; busy: boolean; newAmount: number; needsConfirmation?: boolean; error?: string;
  onChange: (dates: StatementDates) => void; onConfirm: () => void; onRefresh?: () => void;
}) {
  const ready = !needsConfirmation && statementReady(statement, dates);
  const balanced = statement.difference_cents === 0;
  const edited = statement.confirmed && (statement.competence_month !== dates.competence_month || statement.closes_on !== dates.closes_on);
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!busy && balanced && dates.competence_month && dates.closes_on) onConfirm();
  }
  return <section className="stage" aria-labelledby="statement-title"><div className="stage__frame statement-summary">
    <h2 id="statement-title">Fatura Inter</h2>
    <p className={balanced ? "money-note" : "notice notice--attention"} role="status">{balanced
      ? "Total do PDF confere. A conciliação da fatura continua na revisão dos itens."
      : "Não foi possível conferir esta fatura. Nenhum lançamento foi importado."}</p>
    <dl className="statement-summary__totals">
      <div><dt>Vencimento</dt><dd>{fullDate(statement.due_on)}</dd></div>
      <div><dt>Total do PDF</dt><dd className="tabular-nums">{money(statement.informed_total_cents)}</dd></div>
      <div><dt>Soma dos lançamentos lidos</dt><dd className="tabular-nums">{money(statement.parsed_total_cents)}</dd></div>
      <div><dt>Diferença</dt><dd className="tabular-nums">{money(statement.difference_cents)}</dd></div>
      <div><dt>Montante novo a importar</dt><dd className="tabular-nums">{money(newAmount)}</dd></div>
    </dl>
    <form onSubmit={submit} noValidate aria-busy={busy}>
      <p id="statement-dates-hint" className="money-note">Informe o mês em que esta fatura entra no orçamento (competência) e a data de fechamento. Se o fechamento não aparecer no PDF, consulte o app do Inter. O vencimento e o nome do arquivo não definem esse mês.</p>
      <div className="statement-summary__dates">
        <div className="field"><label className="field__label" htmlFor="statement-month">Competência</label>
          <input id="statement-month" className="field__control" type="month" required disabled={busy} value={dates.competence_month}
            aria-describedby="statement-dates-hint" onChange={(event) => onChange({ ...dates, competence_month: event.target.value })} /></div>
        <div className="field"><label className="field__label" htmlFor="statement-closes">Fechamento</label>
          <input id="statement-closes" className="field__control" type="date" required disabled={busy} value={dates.closes_on}
            aria-describedby="statement-dates-hint" onChange={(event) => onChange({ ...dates, closes_on: event.target.value })} /></div>
      </div>
      <p id="statement-dates-status" className="money-note" role="status">{ready ? "Datas confirmadas." : edited ? "Datas alteradas. Confirme de novo para importar." : "Aguardando confirmação das datas."}</p>
      {error && <div id="statement-error" className="notice notice--attention" role="alert" tabIndex={-1}>
        <span>{error}</span>{onRefresh && <Button variant="ghost" aria-disabled={busy || undefined} onClick={() => { if (!busy) onRefresh(); }}>Atualizar prévia</Button>}
      </div>}
      <div className="review__actions"><Button type="submit" aria-disabled={busy || !balanced || !dates.competence_month || !dates.closes_on || undefined} aria-describedby="statement-dates-hint statement-dates-status">
        Confirmar datas da fatura
      </Button>{statement.invoice_id != null && <ButtonLink to={`/dinheiro/faturas/${statement.invoice_id}`}>Ver fatura existente</ButtonLink>}</div>
    </form>
    {statement.previous_payments.length > 0 && <div className="statement-summary__payment">
      <h3>Pagamento do ciclo anterior</h3>
      <ul>{statement.previous_payments.map((payment, index) => <li key={index}>{fullDate(payment.posted_on)} · <span className="tabular-nums">{money(payment.amount_cents)}</span></li>)}</ul>
      <p className="money-note">Esse pagamento é da fatura anterior e não entra nesta importação. Ele aparece no extrato da conta corrente.</p>
    </div>}
  </div></section>;
}
