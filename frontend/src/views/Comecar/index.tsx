// Começar (R-2, W-2): os seis passos do primeiro uso até o primeiro fechamento do mês, cada um com o
// estado lido da API e o próximo gesto. Sem porcentagem nem contagem do que falta (voz §1).
import { useEffect } from "react";
import { useStagedEntrance } from "../../app/entrance";
import { Icon } from "../../app/Icons";
import Button, { ButtonLink } from "../../components/Button";
import PageHeader from "../../components/PageHeader";
import { LoadState } from "../Dinheiro/shared";
import { useStartFacts } from "./api";
import DayWindowPicker from "./DayWindowPicker";
import { startHeadline, startSteps, type StartStep, type StepAction } from "./model";
import { clearStartTrail, markStartTrail } from "./StartLink";
import "../Metas/Kit.css";
import "./Comecar.css";

function Action({ action, primary }: { action: StepAction; primary: boolean }) {
  const variant = primary ? "primary" : "secondary";
  if ("to" in action) return <ButtonLink variant={variant} to={action.to} onClick={markStartTrail}>{action.label}</ButtonLink>;
  // A captura rápida (QuickCapture) abre pelo mesmo evento do botão Anotar.
  return <Button variant={variant} aria-haspopup="dialog" aria-controls="quick-capture"
    onClick={() => document.dispatchEvent(new CustomEvent("tp:anotar"))}>{action.label}</Button>;
}

function Step({ step, number, next }: { step: StartStep; number: number; next: boolean }) {
  return (
    <li className={step.done ? "start-step start-step--done" : "start-step"} aria-labelledby={`passo-${step.id}`}
      data-enter={next ? "3" : undefined}>
      <span className="start-step__number" aria-hidden="true">{number}</span>
      <div className="start-step__body">
        <div className="start-step__head">
          <h2 className="start-step__title" id={`passo-${step.id}`}>{step.title}</h2>
          {step.done
            ? <span className="status-pill status-pill--done"><Icon name="i-concluido" />Feito</span>
            : <span className="status-pill status-pill--neutral"><Icon name="i-circulo" />Ainda não</span>}
        </div>
        {/* Feito, o passo mostra o resultado; por fazer, a pílula "Ainda não" já diz o estado. */}
        {!step.done && step.text && <p className="start-step__text">{step.text}</p>}
        {step.done && <p className="start-step__state">{step.state}</p>}
        {step.id === "dia" && !step.done && <DayWindowPicker onOther={markStartTrail} />}
        {step.actions.length > 0 && <div className="start-step__actions">
          {step.actions.map((action, index) => <Action key={action.label} action={action} primary={next && index === 0} />)}
        </div>}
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
  useEffect(clearStartTrail, []);
  useStagedEntrance("comecar", !!steps);
  return <>
    <PageHeader kicker="Começar" title={title} long />
    <div className="start">
      {/* Mesma peça e mesmo recorte da faixa do Fechamento: o mês que os passos levam a fechar. */}
      <div className="start-art" data-enter="2">
        <img className="start-art__img" alt="Uma estrada entre colinas segue até o sol nascendo." width={768} height={320}
          src="/ilustracoes/05-mes-768x320.png"
          srcSet="/ilustracoes/05-mes-390x260.png 390w, /ilustracoes/05-mes-768x320.png 768w, /ilustracoes/05-mes-1440x360.png 1440w"
          sizes="(max-width: 719px) 100vw, 48rem" />
      </div>
      <LoadState queries={[query]} what="os passos" staleTitle="Os passos podem estar desatualizados" />
      {steps && <ol className="start-steps">
        {steps.map((step, index) => <Step key={step.id} step={step} number={index + 1} next={step.id === next} />)}
      </ol>}
    </div>
  </>;
}
