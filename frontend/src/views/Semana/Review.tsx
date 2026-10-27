// Próximo passo da Semana (draft semana.html, zona 3): a revisão em três fases com o tempo de cada
// uma (F-24; R02 §3.2) e a versão de 5 min, que também conta (03 §4.2). Cada troca de fase grava o
// rascunho, e a tela volta a ele ao abrir.
import { useRef, useState, type ReactNode } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ApiError } from "../../api/client";
import Button, { ButtonLink } from "../../components/Button";
import { hm } from "../Hoje/model";
import { changeTasks, refreshWeek, saveReview, weekKey } from "./api";
import { Icon } from "./icons";
import { addDays, dayLong, STEPS, stepCard, type ReviewIn, type Step, type WeekView } from "./model";

export type Screen = Step | "curta" | "fim";

function Steps({ screen }: { screen: Screen }) {
  const current = STEPS.findIndex((step) => step.key === screen);
  return (
    <ol className="steps" aria-label="Revisão da semana">
      {STEPS.map((step, index) => {
        const done = screen === "fim" || index < current;
        const now = index === current;
        return (
          <li key={step.key} className="steps__item" aria-current={now ? "step" : undefined}>
            <Icon name={done ? "concluido" : now ? "andamento" : "circulo"} />
            {index + 1} {step.label}<span className="steps__time">{step.time}</span>
            {done && <span className="visually-hidden">, feito</span>}
          </li>
        );
      })}
    </ol>
  );
}

function Leftovers({ view, onNotice }: { view: WeekView; onNotice: (text: string) => void }) {
  const client = useQueryClient();
  const nextMonday = addDays(view.week_start, 7);
  const change = useMutation({
    mutationFn: ({ id, revision, drop }: { id: number; revision: number; drop: boolean; title: string }) =>
      changeTasks([drop ? { task_id: id, expected_revision: revision, state: "largada" } : { task_id: id, expected_revision: revision, planned_on: nextMonday }]),
    onSuccess: async (_, input) => {
      onNotice(input.drop ? `${input.title} foi deixada de lado.` : `${input.title} vai para ${dayLong(nextMonday).toLowerCase()}.`);
      await refreshWeek(client);
    },
    onError: () => void refreshWeek(client),
  });
  if (!view.left_open.length) return null;
  return (
    <>
      <ul className="leftovers">
        {view.left_open.map((task) => (
          <li key={task.id} className="leftovers__row">
            <span className="leftovers__title">{task.title}</span>
            <span className="leftovers__actions">
              <Button disabled={change.isPending} onClick={() => change.mutate({ id: task.id, revision: task.revision, drop: false, title: task.title })}>
                Para a semana que vem
              </Button>
              <Button variant="ghost" disabled={change.isPending} onClick={() => change.mutate({ id: task.id, revision: task.revision, drop: true, title: task.title })}>
                Deixar de lado
              </Button>
            </span>
          </li>
        ))}
      </ul>
      {change.isError && <p className="next-step__meta" role="alert">A tarefa mudou em outra tela. A lista foi atualizada.</p>}
    </>
  );
}

const FIELDS: Partial<Record<Screen, { key: Step; label: string }>> = {
  rever: { key: "rever", label: "O que fica desta semana (opcional)" },
  planejar: { key: "planejar", label: "Para a semana que vem (opcional)" },
  curta: { key: "rever", label: "Uma linha sobre a semana (opcional)" },
};

export default function Review({ view, screen, onScreen }: { view: WeekView; screen: Screen; onScreen: (screen: Screen) => void }) {
  const client = useQueryClient();
  const title = useRef<HTMLHeadingElement>(null);
  const [answers, setAnswers] = useState<Record<string, string>>(() => ({ ...view.review?.answers }));
  const [notice, setNotice] = useState("");
  const save = useMutation({
    mutationFn: ({ body }: { body: ReviewIn; to: Screen }) => saveReview(view.week_start, body),
    onSuccess: async (_, { to }) => {
      await client.invalidateQueries({ queryKey: weekKey(view.week_start) });
      onScreen(to);
      setNotice(to === "fim" ? "Revisão da semana concluída." : "");
      // O botão que tinha o foco pode sumir com a troca de fase: o foco vai para o título do cartão.
      requestAnimationFrame(() => title.current?.focus());
    },
    onError: () => void client.invalidateQueries({ queryKey: weekKey(view.week_start) }),
  });

  function go(to: Screen, finish = false) {
    if (save.isPending) return;
    const mode = to === "curta" || (screen === "curta" && finish) ? "curta" : "completa";
    const step: Step = to === "curta" || to === "fim" ? (screen === "curta" || screen === "fim" ? "rever" : screen) : to;
    const kept = Object.fromEntries(Object.entries(answers).filter(([key]) => key === "limpar" || key === "rever" || key === "planejar")) as ReviewIn["answers"];
    save.mutate({ body: { expected_revision: view.review?.revision ?? 0, mode, step, answers: kept, finish }, to: finish ? "fim" : to });
  }

  const future = view.week_start > view.current_week;
  let card: { title: string; meta: string };
  if (future) card = { title: "Esta semana ainda não começou.", meta: "A revisão abre quando a semana chegar." };
  else if (screen === "fim") {
    const review = view.review;
    const at = review?.finished_at ? new Date(review.finished_at) : null;
    card = {
      title: review?.mode === "curta" ? "A versão curta da semana está feita." : "A revisão da semana está feita.",
      meta: at ? `Concluída em ${dayLong(at.toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" })).toLowerCase()}, às ${hm(at)}.` : "",
    };
  } else card = stepCard(view, screen);

  const field = FIELDS[screen];
  const [over] = view.sheet.over_limit;
  let actions: ReactNode = null;
  const short = <Button variant="ghost" onClick={() => go("curta")}>Versão de 5 min</Button>;
  if (future) actions = null;
  else if (screen === "limpar") actions = <><Button variant="primary" onClick={() => go("rever")}>Seguir para rever</Button>{short}</>;
  else if (screen === "rever") {
    actions = over
      ? <><ButtonLink variant="primary" to={`/dinheiro/limites`}>Rever {over.category.toLowerCase()}</ButtonLink><Button onClick={() => go("planejar")}>Seguir para planejar</Button>{short}</>
      : <><Button variant="primary" onClick={() => go("planejar")}>Seguir para planejar</Button>{short}</>;
  } else if (screen === "planejar") actions = <><Button variant="primary" onClick={() => go("planejar", true)}>Concluir a revisão</Button><Button variant="ghost" onClick={() => go("rever")}>Voltar para rever</Button></>;
  else if (screen === "curta") actions = <><Button variant="primary" onClick={() => go("curta", true)}>Concluir a versão curta</Button><Button variant="ghost" onClick={() => go("limpar")}>Fazer a revisão completa</Button></>;
  else actions = <ButtonLink to="/hoje">Abrir o Hoje</ButtonLink>;

  const conflict = save.error instanceof ApiError && save.error.status === 409;
  return (
    <section className="next-step next-step--stacked semana-next" aria-labelledby="next-titulo">
      <div className="next-step__body">
        {!future && screen !== "curta" && <Steps screen={screen} />}
        <h2 className="next-step__title" id="next-titulo" ref={title} tabIndex={-1}>{card.title}</h2>
        {card.meta && <p className="next-step__meta tabular-nums">{card.meta}</p>}
        {screen === "limpar" && !future && <Leftovers view={view} onNotice={setNotice} />}
        {field && !future && (
          <label className="field semana-field">
            <span className="field__label">{field.label}</span>
            <textarea className="field__control" rows={2} maxLength={500} value={answers[field.key] ?? ""}
              onChange={(event) => setAnswers({ ...answers, [field.key]: event.target.value })} />
          </label>
        )}
        {save.isError && (
          <p className="next-step__meta" role="alert">
            {conflict ? "A revisão mudou em outra tela. Os dados foram atualizados. Tente de novo." : "A revisão não foi gravada. Tente de novo."}
          </p>
        )}
      </div>
      {actions && (
        <div className="next-step__actions">
          {actions}
          {(screen === "limpar" || screen === "rever") && <span className="next-step__note">15 a 25 min, sem pressa</span>}
        </div>
      )}
      <p className="visually-hidden" role="status">{notice}</p>
    </section>
  );
}
