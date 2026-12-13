// Prévia do extrato da conta (Inter e Banco do Brasil): milhares de linhas viram grupos com quantidade e soma. O nome do
// titular e a escolha por contraparte refazem os grupos no backend e valem para os próximos arquivos.
import { useState, type FormEvent } from "react";
import { Icon } from "../../../app/Icons";
import Button from "../../../components/Button";
import { shortDate } from "../../Dinheiro/model";
import {
  choiceOptions, choiceStatus, choosable, countText, flowText, groupText, holderWarning, splitGroups, unknownWarning,
  type Group, type Party, type PartyChoice, type Statement,
} from "./accountStatement";

const FIRST = 20;
type Choose = (party: Party, choice: PartyChoice | "") => void;

export default function ExtratoConta({ statement, already, busy, status, error, onSave }: {
  statement: Statement; already: number; busy: boolean; status: string; error: string;
  onSave: (holder: string | null, choices: Record<string, PartyChoice | null>, done: string) => void;
}) {
  const [name, setName] = useState(statement.holder_name ?? "");
  const warning = holderWarning(statement);
  const { outside, inside, unknown } = splitGroups(statement.groups);
  function submit(event: FormEvent) {
    event.preventDefault();
    if (!busy) onSave(name.trim() || null, {}, name.trim() ? "Nome salvo. Os grupos foram refeitos." : "Nome removido. Os grupos foram refeitos.");
  }
  const choose: Choose = (party, choice) => {
    if (!busy) onSave(statement.holder_name, { [party.key]: choice || null }, choiceStatus(party.name, choice));
  };
  const list = (groups: Group[]) => <ul className="account-groups">{groups.map((group) => <li key={group.key}>
    <GroupFold group={group} busy={busy} choose={choose} />
  </li>)}</ul>;
  return <section className="stage" aria-labelledby="account-statement-title"><div className="stage__frame account-statement">
    <h2 id="account-statement-title">O que há no extrato</h2>
    <form className="account-statement__name" onSubmit={submit}>
      <div className="field"><label className="field__label" htmlFor="statement-holder">Seu nome completo, como no extrato</label>
        <input id="statement-holder" className="field__control" type="text" maxLength={200} autoComplete="off" value={name} readOnly={busy}
          aria-describedby={warning ? "statement-holder-warning" : undefined} onChange={(event) => setName(event.target.value)} /></div>
      <Button type="submit" aria-disabled={busy || undefined}>{busy ? "Refazendo…" : "Salvar nome"}</Button>
    </form>
    {warning && <p id="statement-holder-warning" className="notice notice--attention"><Icon name="i-atencao" />{warning}</p>}
    <p id="statement-status" className="money-status" role="status" tabIndex={-1}>{status}</p>
    {error && <p className="notice notice--attention" role="alert"><Icon name="i-atencao" />{error}</p>}
    {unknown.length > 0 && <div className="account-statement__side"><h3>Para conferir</h3>
      <p className="notice notice--attention"><Icon name="i-atencao" />{unknownWarning(unknown)}</p>{list(unknown)}</div>}
    {outside.length > 0 && <div className="account-statement__side"><h3>Fora dos gastos e das entradas</h3>{list(outside)}</div>}
    {inside.length > 0 && <div className="account-statement__side"><h3>Entram no mês</h3>{list(inside)}</div>}
    {already > 0 && <p className="money-note">As somas são do arquivo inteiro. O que já estava no TomorrowPath não entra de novo.</p>}
  </div></section>;
}

function GroupFold({ group, busy, choose }: { group: Group; busy: boolean; choose: Choose }) {
  const [all, setAll] = useState(false);
  const text = groupText[group.key];
  const shown = all ? group.parties : group.parties.slice(0, FIRST);
  return <details className="account-group" open={group.key === "desconhecido" || undefined}>
    <summary>
      <Icon name="i-chevron" />
      <span className="account-group__name">{text.name}</span>
      <span className="account-group__count tabular-nums">{countText(group.count)}</span>
      <span className="account-group__sum tabular-nums">{flowText(group)}</span>
    </summary>
    {text.note && <p className="money-note">{text.note}</p>}
    <ul className="account-parties">{shown.map((party) => <li key={party.key}>
      <div className="account-party__text">
        <span className="account-party__name">{party.name}</span>
        <span className="money-note tabular-nums">{party.histories.join(", ")} · {party.first_on === party.last_on ? shortDate(party.first_on) : `${shortDate(party.first_on)} a ${shortDate(party.last_on)}`} · {countText(party.count)}</span>
      </div>
      <span className="account-party__sum tabular-nums">{flowText(party)}</span>
      {choosable(group) && <select className="field__control" aria-label={`Tipo de ${party.name}`} disabled={busy} value={party.choice ?? ""}
        onChange={(event) => choose(party, event.target.value as PartyChoice | "")}>
        {choiceOptions(party).map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
      </select>}
    </li>)}</ul>
    {!all && group.parties.length > FIRST && <Button onClick={() => setAll(true)}>{`Ver os outros ${group.parties.length - FIRST}`}</Button>}
  </details>;
}
