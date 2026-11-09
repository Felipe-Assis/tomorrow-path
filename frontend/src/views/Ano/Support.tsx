// Apoio do Ano (narrativa §3.9, zona 5): metas e hábitos do ano, pelas mesmas rotas de Metas e de
// Hábitos. A linha da meta é a da tela Metas; o hábito mostra força, não sequência.
import ActionLink from "../../components/ActionLink";
import { useGoals, usePaces } from "../Metas/api";
import GoalRow from "../Metas/GoalRow";
import { civilToday, type Goal } from "../Metas/model";
import { goalRoom } from "../Metas/pills";
import { useHabits } from "../Tempo/Habitos/api";
import { Icon } from "./icons";

/** Metas ativas e o ritmo de cada uma; o título das atrasadas vai para o subtítulo dos Meses. */
export function useYearGoals() {
  const today = civilToday();
  const goals = useGoals();
  const active = (goals.data ?? []).filter((goal) => goal.state === "ativa");
  const paces = usePaces(active, today);
  const paceById = new Map(active.map((goal, index) => [goal.id, paces[index]?.data?.pace]));
  const behind = active.filter((goal) => paceById.get(goal.id)?.status === "atras_do_ritmo").map((goal) => goal.title);
  return { today, goals, active, paceById, behind };
}

export function Goals({ data }: { data: ReturnType<typeof useYearGoals> }) {
  const { today, goals, active, paceById } = data;
  let body;
  if (goals.isPending) body = <p className="support__line">Carregando as metas.</p>;
  else if (goals.isError) body = <p className="support__line">Não foi possível ler as metas agora.</p>;
  else if (!active.length) body = <><p className="support__line">Nenhuma meta ativa.</p><ActionLink icon="i-metas" to="/metas">Criar uma meta</ActionLink></>;
  else {
    body = (
      <ul className="goal-list ano-goals">
        {active.map((goal: Goal) => (
          <li key={goal.id}>
            <GoalRow goal={goal} slug={null} today={today} pace={paceById.get(goal.id)} room={goalRoom(goal)} />
          </li>
        ))}
      </ul>
    );
  }
  return (
    <section className="ano-support__item" aria-labelledby="ano-metas">
      <div className="ano-section-head">
        <h2 id="ano-metas">Metas</h2>
        <ActionLink icon="i-metas" to="/metas">Ver todas</ActionLink>
      </div>
      {body}
    </section>
  );
}

export function Habits() {
  const habits = useHabits();
  const list = (habits.data?.habits ?? []).filter((habit) => !habit.archived);
  let body;
  if (habits.isPending) body = <p className="support__line">Carregando os hábitos.</p>;
  else if (habits.isError) body = <p className="support__line">Não foi possível ler os hábitos agora.</p>;
  else if (!list.length) body = <><p className="support__line">Nenhum hábito ainda.</p><ActionLink icon="i-habito" to="/tempo/habitos">Criar um hábito</ActionLink></>;
  else {
    body = (
      <ul className="ano-habits">
        {list.map((habit) => (
          <li key={habit.id}>
            <Icon name="habito" />
            <span className="ano-habits__name">{habit.name}</span>
            {habit.paused
              ? <span className="status-pill status-pill--neutral"><Icon name="pausa" />{habit.pause ? `Pausado desde ${habit.pause.start_date.slice(8, 10)}/${habit.pause.start_date.slice(5, 7)}` : "Pausado"}</span>
              : <span className="ano-habits__strength"><Icon name="forca" />força {Math.round(habit.strength * 100)}%</span>}
          </li>
        ))}
      </ul>
    );
  }
  return (
    <section className="ano-support__item" aria-labelledby="ano-habitos">
      <div className="ano-section-head">
        <h2 id="ano-habitos">Hábitos</h2>
        <span className="ano-section-head__note">força, não sequência</span>
      </div>
      {body}
    </section>
  );
}
