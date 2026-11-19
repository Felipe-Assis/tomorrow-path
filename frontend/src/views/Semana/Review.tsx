// Próximo passo da Semana (draft semana.html, zona 3): a revisão em três fases com o tempo de cada
// uma (F-24; R02 §3.2) e a versão de 5 min, que também conta (03 §4.2). Cada troca de fase grava o
// rascunho, e a tela volta a ele ao abrir.
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useBlocker, useNavigate } from "react-router-dom";
import { ApiError, postJson } from "../../api/client";
import Button, { ButtonLink } from "../../components/Button";
import Sheet, { closeSheet } from "../Metas/Sheet";
import type { TaskChange } from "../Hoje/api";
import { hm } from "../Hoje/model";
import { changeTasks, getWeek, refreshWeek, saveReview, weekKey } from "./api";
import { Icon } from "./icons";
import { addDays, dayLong, STEPS, stepCard, type ReviewIn, type Step, type WeekView } from "./model";
import Rascunho from "./Rascunho";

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

function Leftovers({ view }: { view: WeekView }) {
  const client = useQueryClient();
  const nextMonday = addDays(view.week_start, 7);
  // A API confere até cem revisões em uma única transação.
  const batch = view.left_open.slice(0, 100);
  const [notice, setNotice] = useState("");
  const [reverse, setReverse] = useState<TaskChange[]>([]);
  const change = useMutation({
    mutationFn: ({ tasks, drop }: { tasks: WeekView["left_open"]; drop: boolean }) =>
      changeTasks(tasks.map(({ id, revision }) => drop ? { task_id: id, expected_revision: revision, state: "largada" } : { task_id: id, expected_revision: revision, planned_on: nextMonday })),
    onSuccess: async (saved, input) => {
      const originals = new Map(input.tasks.map(task => [task.id, task]));
      setReverse(saved.map(task => ({
        task_id: task.id, expected_revision: task.revision,
        ...(input.drop ? { state: "aberta" as const } : { planned_on: originals.get(task.id)!.planned_on }),
      })));
      const moved = input.tasks.length === 1 ? `${input.tasks[0].title} vai` : `${input.tasks.length} tarefas vão`;
      setNotice(input.drop ? `${input.tasks[0].title} foi deixada de lado.` : `${moved} para ${dayLong(nextMonday).toLowerCase()}.`);
      await refreshWeek(client);
    },
    onError: () => void refreshWeek(client),
  });
  const undo = useMutation({
    mutationFn: changeTasks,
    onSuccess: (restored) => {
      setReverse([]);
      setNotice(restored.length === 1 ? "A tarefa voltou." : "As tarefas voltaram às datas anteriores.");
    },
    onError: (error) => {
      if (error instanceof ApiError && error.status === 409) {
        setReverse([]);
        setNotice("Uma tarefa mudou em outra tela. Confira a versão atual em Tarefas.");
      } else {
        setNotice("Não foi possível confirmar se a ação foi desfeita. Confira em Tarefas antes de tentar de novo.");
      }
    },
    onSettled: () => refreshWeek(client),
  });
  const busy = change.isPending || undo.isPending;
  return (
    <>
      {batch.length > 1 && <Button disabled={busy} onClick={() => change.mutate({ tasks: batch, drop: false })}>
        {batch.length === view.left_open.length ? "Passar todas" : "Passar as primeiras 100"} para a semana que vem
      </Button>}
      <ul className="leftovers">
        {view.left_open.map((task) => (
          <li key={task.id} className="leftovers__row">
            <span className="leftovers__title">{task.title}</span>
            <span className="leftovers__actions">
              <Button aria-label={`Passar ${task.title} para a semana que vem`} disabled={busy} onClick={() => change.mutate({ tasks: [task], drop: false })}>
                Para a semana que vem
              </Button>
              <Button variant="ghost" aria-label={`Deixar de lado ${task.title}`} disabled={busy} onClick={() => change.mutate({ tasks: [task], drop: true })}>
                Deixar de lado
              </Button>
            </span>
          </li>
        ))}
      </ul>
      <div role="status">{notice}{reverse.length > 0 && <> <Button disabled={busy} onClick={() => undo.mutate(reverse)}>Desfazer</Button></>}</div>
      {change.isError && <p className="next-step__meta" role="alert">{change.error instanceof ApiError && change.error.status === 409
        ? "A tarefa mudou em outra tela. Confira a lista antes de tentar de novo."
        : "Não foi possível confirmar a alteração. Confira as tarefas antes de tentar de novo."}</p>}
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
  const navigate = useNavigate();
  const title = useRef<HTMLHeadingElement>(null);
  const saveError = useRef<HTMLParagraphElement>(null);
  const fieldRef = useRef<HTMLTextAreaElement>(null);
  const draftDigest = useRef<string | null>(null);
  const focusField = useRef(false);
  const [base, setBase] = useState(view.review);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const dirty = Object.keys(answers).length > 0;
  const blocker = useBlocker(({ currentLocation, nextLocation }) => dirty && (
    currentLocation.pathname !== nextLocation.pathname ||
    new URLSearchParams(currentLocation.search).get("inicio") !== new URLSearchParams(nextLocation.search).get("inicio")
  ));
  const activeBlocker = useRef<typeof blocker | null>(null);
  useLayoutEffect(() => {
    activeBlocker.current = blocker;
    return () => { activeBlocker.current = null; };
  }, [blocker]);
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  const [conflicts, setConflicts] = useState<string[]>([]);
  const [notice, setNotice] = useState("");
  const save = useMutation({
    mutationFn: ({ body }: { body: ReviewIn; to: Screen; limits: boolean }) => saveReview(view.week_start, body),
    onSuccess: async (saved, { to, limits }) => {
      const usedDraft = draftDigest.current !== null;
      setBase(saved);
      setAnswers({});
      setConflicts([]);
      if (draftDigest.current) {
        try {
          await postJson(`/api/reviews/semana/${view.week_start}/use`, { digest: draftDigest.current });
          draftDigest.current = null;
          await client.invalidateQueries({ queryKey: ["reviews", "semana", view.week_start] });
        } catch {
          setNotice("O texto foi salvo. O rascunho continua disponível para conferir.");
        }
      }
      await client.invalidateQueries({ queryKey: weekKey(view.week_start) });
      // A resposta pode chegar depois de a pessoa escolher outra tela enquanto o pedido estava em voo.
      if (!activeBlocker.current) return;
      if (activeBlocker.current.state === "blocked") {
        activeBlocker.current.proceed();
        return;
      }
      if (limits) { navigate("/dinheiro/limites"); return; }
      onScreen(to);
      if (to === "fim") setNotice("Revisão da semana concluída.");
      // O botão que tinha o foco pode sumir com a troca de fase: o foco vai para o título do cartão.
      if (to === "rever" && usedDraft) focusField.current = true;
      else requestAnimationFrame(() => title.current?.focus());
    },
    onError: async (error) => {
      if (!(error instanceof ApiError) || error.status !== 409) return;
      try {
        const latest = await getWeek(view.week_start);
        // A revisão base pertence ao rascunho, nunca ao GET que atualiza os números da tela.
        setConflicts(Object.keys(answers).filter((key) =>
          (base?.answers[key] ?? "") !== (latest.review?.answers[key] ?? "")
          && answers[key] !== (latest.review?.answers[key] ?? "")));
        setBase(latest.review);
        client.setQueryData(weekKey(view.week_start), latest);
      } catch { /* A revisão base permanece antiga; tentar novamente continua protegido pelo 409. */ }
    },
  });
  useEffect(() => {
    if (focusField.current && !save.isPending && screen === "rever") {
      focusField.current = false;
      fieldRef.current?.focus();
    }
  }, [save.isPending, screen]);
  useEffect(() => {
    // Desabilitar o botão pode mandar o foco ao body; preserve o foco que a pessoa já moveu.
    if (save.isError && !save.isPending && document.activeElement === document.body) saveError.current?.focus();
  }, [save.isError, save.isPending]);

  function go(to: Screen, finish = false, limits = false) {
    if (save.isPending || conflicts.length || Object.values(answers).some(text => text.length > 500)) return;
    const mode = to === "curta" || (screen === "curta" && finish) ? "curta" : "completa";
    const step: Step = to === "curta" || to === "fim" ? (screen === "curta" || screen === "fim" ? "rever" : screen) : to;
    const kept = Object.fromEntries(Object.entries(answers).filter(([key]) => key === "limpar" || key === "rever" || key === "planejar")) as ReviewIn["answers"];
    save.mutate({ body: { expected_revision: base?.revision ?? 0, mode, step, answers: kept, finish }, to: finish ? "fim" : to, limits });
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
  const short = <Button variant="ghost" disabled={save.isPending} onClick={() => go("curta")}>Versão de 5 min</Button>;
  if (future) actions = null;
  else if (screen === "limpar") actions = <><Button variant="primary" disabled={save.isPending} onClick={() => go("rever")}>Seguir para rever</Button>{short}</>;
  else if (screen === "rever") {
    actions = over
      ? <><ButtonLink variant="primary" to="/dinheiro/limites" aria-disabled={save.isPending || conflicts.length > 0} onClick={(event) => { event.preventDefault(); go("rever", false, true); }}>Rever {over.category.toLowerCase()}</ButtonLink><Button disabled={save.isPending} onClick={() => go("planejar")}>Seguir para planejar</Button>{short}</>
      : <><Button variant="primary" disabled={save.isPending} onClick={() => go("planejar")}>Seguir para planejar</Button>{short}</>;
  } else if (screen === "planejar") actions = <><Button variant="primary" disabled={save.isPending} onClick={() => go("planejar", true)}>Concluir a revisão</Button><Button variant="ghost" disabled={save.isPending} onClick={() => go("rever")}>Voltar para rever</Button></>;
  else if (screen === "curta") actions = <><Button variant="primary" disabled={save.isPending} onClick={() => go("curta", true)}>Concluir a versão curta</Button><Button variant="ghost" disabled={save.isPending} onClick={() => go("limpar")}>Fazer a revisão completa</Button></>;
  else actions = <ButtonLink to="/hoje">Abrir o Hoje</ButtonLink>;

  const conflict = save.error instanceof ApiError && save.error.status === 409;
  return (
    <section className="next-step next-step--stacked semana-next" aria-labelledby="next-titulo" data-enter="3">
      <div className="next-step__body">
        {!future && screen !== "curta" && <Steps screen={screen} />}
        <h2 className="next-step__title" id="next-titulo" ref={title} tabIndex={-1}>{card.title}</h2>
        {card.meta && <p className="next-step__meta tabular-nums">{card.meta}</p>}
        {!future && screen !== "fim" && <Rascunho kind="semana" period={view.week_start} onUse={(text, digest) => {
          if (save.isPending) return;
          draftDigest.current = digest;
          setAnswers(current => ({ ...current, rever: text }));
          onScreen("rever");
          requestAnimationFrame(() => fieldRef.current?.focus());
          if (text.length <= 500) save.mutate({ body: { expected_revision: base?.revision ?? 0, mode: "completa", step: "rever", answers: { ...answers, rever: text }, finish: false }, to: "rever", limits: false });
        }} />}
        {screen === "limpar" && !future && <Leftovers view={view} />}
        {field && !future && (
          <label className="field semana-field">
            <span className="field__label">{field.label}</span>
            <textarea ref={fieldRef} className="field__control" rows={2} maxLength={500} disabled={save.isPending} value={answers[field.key] ?? base?.answers[field.key] ?? ""}
              aria-invalid={(answers[field.key]?.length ?? 0) > 500 || undefined} aria-describedby={(answers[field.key]?.length ?? 0) > 500 ? "review-text-limit" : undefined}
              onChange={(event) => setAnswers((current) => {
                const next = { ...current };
                if (event.target.value === (base?.answers[field.key] ?? "")) delete next[field.key];
                else next[field.key] = event.target.value;
                return next;
              })} />
          </label>
        )}
        {Object.values(answers).some(text => text.length > 500) && <p id="review-text-limit" role="alert">O texto passa de 500 caracteres. Encurte antes de salvar. O rascunho continua disponível.</p>}
        {field && !future && answers[field.key] !== undefined && <Button disabled={save.isPending || conflicts.length > 0 || Object.values(answers).some(text => text.length > 500)} onClick={() => go(screen)}>Salvar texto</Button>}
        {save.isError && (
          <p className="next-step__meta" role="alert" ref={saveError} tabIndex={-1}>
            {conflict ? "A revisão mudou em outra tela. Confira as respostas antes de tentar de novo." : "A revisão não foi gravada. Tente de novo."}
          </p>
        )}
        {conflicts.map((key) => <div key={key} className="semana-conflict" role="group" aria-label={`Resposta de ${key}`}>
          <p>Resposta salva em outra tela</p><p>{base?.answers[key] || "Sem resposta."}</p>
          <p>Sua resposta</p><p>{answers[key] || "Sem resposta."}</p>
          <Button onClick={() => { setAnswers((current) => { const next = { ...current }; delete next[key]; return next; }); setConflicts((current) => current.filter((item) => item !== key)); }}>Usar a versão nova</Button>
          <Button onClick={() => setConflicts((current) => current.filter((item) => item !== key))}>Manter a minha</Button>
        </div>)}
      </div>
      {actions && (
        <div className="next-step__actions">
          {actions}
          {(screen === "limpar" || screen === "rever") && <span className="next-step__note">15 a 25 min, sem pressa</span>}
        </div>
      )}
      <p className="visually-hidden" role="status">{notice}</p>
      {blocker.state === "blocked" && <Sheet open title="Sair com texto por salvar?" onClose={() => {
        blocker.reset();
        requestAnimationFrame(() => fieldRef.current?.focus());
      }}>
        <p role="status">{save.isPending ? "Salvando o texto. A outra tela abre quando terminar." : "Se sair agora, a Semana volta ao último texto salvo."}</p>
        <Button variant="primary" onClick={closeSheet}>{save.isPending ? "Continuar aqui" : "Continuar escrevendo"}</Button>
        <Button disabled={save.isPending} onClick={() => blocker.proceed()}>Sair sem salvar</Button>
      </Sheet>}
    </section>
  );
}
