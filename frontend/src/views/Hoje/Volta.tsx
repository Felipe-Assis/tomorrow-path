// Volta depois de dias sem abrir (draft modo-volta.html; voz §6.4; Princípio 4 do brief): o que
// ficou aparece pelo nome, sem lista vermelha. "Começar só com hoje" deixa as tarefas de lado com a
// data; tudo se desfaz pelo aviso.
import { useRef, useState, type ReactNode } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ApiError } from "../../api/client";
import Button from "../../components/Button";
import { AreaChip } from "./Glyph";
import { changeTasks, refreshDay, type TaskChange } from "./api";
import { absence, formatMinutes, shortDate, type TodayTask, type TodayView } from "./model";
import { DayLine, Toast } from "./parts";
import { AgendaFoot, eventBlocks, focusHeading, lineLabel, useNarrow } from "./shared";
import { Habits, Money, Tasks } from "./Support";

interface Notice { text: string; undo?: TaskChange[] }

export default function Volta({ view, now, stale, onLeave }: { view: TodayView; now: Date; stale: ReactNode; onLeave: () => void }) {
  const client = useQueryClient();
  const narrow = useNarrow();
  const [reviewing, setReviewing] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const firstRow = useRef<HTMLButtonElement>(null);
  const carried = view.carried;
  const count = carried.length;
  const apply = useMutation({
    mutationFn: (changes: TaskChange[]) => changeTasks(changes),
    onSettled: () => refreshDay(client),
  });

  async function run(changes: TaskChange[], text: string, undo: (after: TodayTask[]) => TaskChange[]) {
    if (apply.isPending) return;
    const after = await apply.mutateAsync(changes).catch(() => null);
    if (!after) return;
    setNotice({ text, undo: undo(after) });
    focusHeading(title.current);
  }

  function startToday() {
    void run(carried.map((task) => ({ task_id: task.id, expected_revision: task.revision, state: "largada" })),
      `${count === 1 ? "1 tarefa deixada" : `${count} tarefas deixadas`} de lado, com a data. O dia começa só com hoje.`,
      (after) => after.map((task) => ({ task_id: task.id, expected_revision: task.revision, state: "aberta" })));
  }

  function one(task: TodayTask, toToday: boolean) {
    const change: TaskChange = toToday
      ? { task_id: task.id, expected_revision: task.revision, planned_on: view.date }
      : { task_id: task.id, expected_revision: task.revision, state: "largada" };
    void run([change], toToday ? `${task.title} entrou nas tarefas de hoje.` : `${task.title} ficou de lado, com a data.`,
      (after) => after.map((item) => toToday
        ? { task_id: item.id, expected_revision: item.revision, planned_on: task.planned_on }
        : { task_id: item.id, expected_revision: item.revision, state: "aberta" }));
  }

  async function undo(changes: TaskChange[]) {
    if (apply.isPending) return;
    try {
      const back = await apply.mutateAsync(changes);
      setNotice({ text: back.length === 1 ? `${back[0].title} voltou.` : `As ${back.length} tarefas voltaram.` });
    } catch (failure) {
      apply.reset();
      if (failure instanceof ApiError && failure.status === 409) {
        setNotice({ text: "Uma tarefa mudou em outro lugar. Confira a versão atual em Tarefas." });
      } else {
        setNotice({ text: "Não foi possível confirmar se a ação foi desfeita. Confira em Tarefas antes de tentar de novo.", undo: changes });
        return;
      }
    }
    focusHeading(title.current);
  }

  const step = (
    <section className="next-step next-step--stacked" aria-labelledby="h-volta" data-enter="3">
      <div className="next-step__body">
        {count > 0 && <p className="hoje-volta-open">{count === 1 ? "1 tarefa ficou aberta" : `${count} tarefas ficaram abertas`} enquanto o app ficou fechado</p>}
        {count > 0 && !reviewing && (
          <ul className="cat-list" aria-label="Tarefas que ficaram abertas">
            {carried.map((task) => <li key={task.id}><AreaChip name={task.area_name} label={task.title} /></li>)}
          </ul>
        )}
        <h2 className="next-step__title" id="h-volta" ref={title}>
          {count === 0 ? "Pronto, o dia começa só com hoje." : `Começar só com hoje ou revisar ${count === 1 ? "a 1" : `as ${count}`}?`}</h2>
        <p className="next-step__meta">{count === 0 ? "O que ficou foi para Deixadas de lado, com a data, ou para hoje." : `Começar só com hoje põe ${count === 1 ? "a tarefa" : `as ${count}`} de lado, com a data. Dá para trazer de volta.`}</p>
        {reviewing && count > 0 && (
          <ul className="hoje-volta-list">
            {carried.map((task, index) => (
              <li key={task.id} className="hoje-volta-item">
                <div className="hoje-volta-item__head">
                  <span className="hoje-volta-item__title" id={`volta-${task.id}`}>{task.title}</span>
                  {task.area_name && <AreaChip name={task.area_name} />}
                  <span className="hoje-muted">aberta desde {shortDate(task.planned_on!)}{task.estimate_min ? ` · ${formatMinutes(task.estimate_min)}` : ""}</span>
                </div>
                <div className="hoje-volta-item__actions">
                  <Button ref={index === 0 ? firstRow : undefined} aria-describedby={`volta-${task.id}`} onClick={() => one(task, true)}>Trazer para hoje</Button>
                  <Button variant="ghost" aria-describedby={`volta-${task.id}`} onClick={() => one(task, false)}>Deixar de lado</Button>
                </div>
              </li>
            ))}
          </ul>
        )}
        {apply.isError && <p className="next-step__meta" role="alert">{apply.error instanceof ApiError && apply.error.status === 409
          ? "Uma tarefa mudou em outro lugar. Confira a lista antes de tentar de novo."
          : "Não foi possível confirmar a alteração. Confira as tarefas antes de tentar de novo."}</p>}
      </div>
      <div className="next-step__actions">
        {count > 0 && <Button variant="primary" onClick={startToday}>Começar só com hoje</Button>}
        {count > 0 && !reviewing && <Button onClick={() => { setReviewing(true); window.setTimeout(() => firstRow.current?.focus()); }}>Revisar {count === 1 ? "a 1" : `as ${count}`}</Button>}
        {count === 0 && <Button variant="primary" onClick={onLeave}>Abrir o Hoje</Button>}
        {count > 0 && <Button variant="ghost" onClick={onLeave}>Ir para o Hoje</Button>}
      </div>
    </section>
  );

  return (
    <>
      {stale}
      {narrow && step}
      <DayLine view={view} now={now} blocks={eventBlocks(view)} label={lineLabel(view, now)} foot={<AgendaFoot view={view} />} />
      {!narrow && step}
      <div className="support hoje-support">
        <div className="hoje-support__col">
          <section className="support__block" aria-labelledby="h-ausencia">
            <h2 id="h-ausencia">Enquanto o app ficou fechado</h2>
            <p className="hoje-muted">O app ficou fechado {absence(view)}.</p>
          </section>
          <Tasks view={view} onDone={(text) => setNotice({ text })} />
        </div>
        <Habits today={view.date} />
        <div className="hoje-support__col">
          <Money view={view} />
        </div>
      </div>
      <div className="hoje-toast-region" role="status">
        {notice && <Toast text={notice.text} onUndo={notice.undo ? () => void undo(notice.undo!) : undefined} onDone={() => setNotice(null)} />}
      </div>
    </>
  );
}
