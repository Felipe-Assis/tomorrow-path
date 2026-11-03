import type { FormEvent } from "react";
import Button, { ButtonLink } from "../../../components/Button";
import { money } from "../../Dinheiro/model";
import { fullDate } from "./Mapeamento/model";
import { statementReady, type CardStatement, type StatementDates } from "./cardStatement";

export default function FaturaResumo({ statement, dates, busy, newAmount, needsConfirmation = false, onChange, onConfirm }: {
  statement: CardStatement; dates: StatementDates; busy: boolean; newAmount: number; needsConfirmation?: boolean;
  onChange: (dates: StatementDates) => void; onConfirm: () => void;
}) {
  const ready = !needsConfirmation && statementReady(statement, dates);
  const balanced = statement.difference_cents === 0;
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
      <div><dt>Total interpretado</dt><dd className="tabular-nums">{money(statement.parsed_total_cents)}</dd></div>
      <div><dt>Diferença</dt><dd className="tabular-nums">{money(statement.difference_cents)}</dd></div>
      <div><dt>Montante novo a importar</dt><dd className="tabular-nums">{money(newAmount)}</dd></div>
    </dl>
    <form onSubmit={submit} noValidate aria-busy={busy}>
      <p id="statement-dates-hint" className="money-note">Confira a competência e o fechamento. O vencimento e o nome do arquivo não definem o mês das compras.</p>
      <div className="statement-summary__dates">
        <div className="field"><label className="field__label" htmlFor="statement-month">Competência</label>
          <input id="statement-month" className="field__control" type="month" required disabled={busy} value={dates.competence_month}
            aria-describedby="statement-dates-hint" onChange={(event) => onChange({ ...dates, competence_month: event.target.value })} /></div>
        <div className="field"><label className="field__label" htmlFor="statement-closes">Fechamento</label>
          <input id="statement-closes" className="field__control" type="date" required disabled={busy} value={dates.closes_on}
            aria-describedby="statement-dates-hint" onChange={(event) => onChange({ ...dates, closes_on: event.target.value })} /></div>
      </div>
      <p className="money-note" role="status">{ready ? "Datas confirmadas." : "Aguardando confirmação das datas."}</p>
      <div className="review__actions"><Button type="submit" disabled={busy || !balanced || !dates.competence_month || !dates.closes_on}>
        Confirmar datas da fatura
      </Button>{statement.invoice_id != null && <ButtonLink to={`/dinheiro/faturas/${statement.invoice_id}`}>Ver fatura existente</ButtonLink>}</div>
    </form>
    {statement.previous_payments.length > 0 && <div className="statement-summary__payment">
      <h3>Pagamento do ciclo anterior</h3>
      <ul>{statement.previous_payments.map((payment, index) => <li key={index}>{fullDate(payment.posted_on)} · <span className="tabular-nums">{money(payment.amount_cents)}</span></li>)}</ul>
      <p className="money-note">Informação do PDF: não cria receita nem transferência. Confira o pagamento no extrato e vincule pelo fluxo de transferências.</p>
    </div>}
  </div></section>;
}
