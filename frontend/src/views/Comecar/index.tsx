// Começar (R-2): os cinco passos do primeiro uso até o primeiro fechamento do mês, cada um com o
// estado lido da API e o próximo gesto. Sem porcentagem nem contagem do que falta (voz §1).
import { useEffect } from "react";
import { Icon } from "../../app/Icons";
import Button, { ButtonLink } from "../../components/Button";
import PageHeader from "../../components/PageHeader";
import { LoadState } from "../Dinheiro/shared";
import { useStartFacts } from "./api";
import { startHeadline, startSteps, type StartStep, type StepAction } from "./model";
import "../Metas/Kit.css";
import "./Comecar.css";

function Action({ action, primary }: { action: StepAction; primary: boolean }) {
  const variant = primary ? "primary" : "secondary";
  if ("to" in action) return <ButtonLink variant={variant} to={action.to}>{action.label}</ButtonLink>;
  // A captura rápida (QuickCapture) abre pelo mesmo evento do botão Anotar.
  return <Button variant={variant} aria-haspopup="dialog" aria-controls="quick-capture"
    onClick={() => document.dispatchEvent(new CustomEvent("tp:anotar"))}>{action.label}</Button>;
}

function Step({ step, number, next }: { step: StartStep; number: number; next: boolean }) {
  return (
    <li className={step.done ? "start-step start-step--done" : "start-step"} aria-labelledby={`passo-${step.id}`}>
      <span className="start-step__number" aria-hidden="true">{number}</span>
      <div className="start-step__body">
        <div className="start-step__head">
          <h2 className="start-step__title" id={`passo-${step.id}`}>{step.title}</h2>
          {step.done
            ? <span className="status-pill status-pill--done"><Icon name="i-concluido" />Feito</span>
            : <span className="status-pill status-pill--neutral"><Icon name="i-circulo" />Ainda não</span>}
        </div>
        <p className="start-step__text">{step.text}</p>
        <p className="start-step__state">{step.state}</p>
        <div className="start-step__actions">
          {step.actions.map((action, index) => <Action key={action.label} action={action} primary={next && index === 0} />)}
        </div>
      </div>
    </li>
  );
}

export default function Comecar() {
  const query = useStartFacts();
  const steps = query.data ? startSteps(query.data) : null;
  const next = steps?.find((step) => !step.done)?.id;
  const title = steps ? startHeadline(steps) : "Como começar";
  // O shell põe o título ao trocar de rota; aqui o h1 muda quando os passos chegam.
  useEffect(() => { document.title = `${title} · TomorrowPath`; }, [title]);
  return <>
    <PageHeader kicker="Começar" title={title} long />
    <div className="start">
      <LoadState queries={[query]} what="os passos" staleTitle="Os passos podem estar desatualizados" />
      {steps && <ol className="start-steps">
        {steps.map((step, index) => <Step key={step.id} step={step} number={index + 1} next={step.id === next} />)}
      </ol>}
    </div>
  </>;
}
