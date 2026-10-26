// Rotas do MVP (03 §7). Até cada tela ganhar o seu WP e a sua pasta em src/views/, a rota mostra
// só o estado vazio, sem número fictício. O texto segue 02-voz-e-tom (§2 "Vazio", §4 e §6).
import { useState, type ReactNode } from "react";
import { Navigate, Route, Routes, useParams } from "react-router-dom";
import Button, { ButtonLink } from "../components/Button";
import EmptyState, { type EmptyArt, type EmptyStateAction } from "../components/EmptyState";
import ErrorState from "../components/ErrorState";
import PageHeader from "../components/PageHeader";
import Habitos from "../views/Tempo/Habitos";
import Salas from "../views/Salas";
import { currentMonth, monthLabel, parseMonth } from "./month";
import TasksView from "../views/Tempo/Tarefas";
import { applyKeys, readKeysOn } from "./theme";
import "./routes.css";

interface Placeholder {
  path: string;
  kicker: string;
  title: string;
  art: EmptyArt;
  empty: string;
  text: string;
  action?: EmptyStateAction;
}

const IMPORTAR: EmptyStateAction = { label: "Importar extrato ou fatura", to: "/dinheiro/importar" };

const placeholders: Placeholder[] = [
  {
    path: "/hoje", kicker: "Hoje", title: "Hoje", art: "01-hoje-dia-livre",
    empty: "Comece pelo dinheiro",
    text: "Importe um extrato da conta (OFX ou CSV) ou a fatura do cartão em PDF. Agenda e salas você conecta depois, em Ajustes.",
    action: { label: "Importar arquivo", to: "/dinheiro/importar" },
  },
  {
    path: "/hoje/encerrar", kicker: "Hoje", title: "Encerrar o dia", art: "01-hoje-dia-livre",
    empty: "Nada para encerrar ainda",
    text: "O encerramento mostra as tarefas e os hábitos do dia. Eles aparecem aqui quando houver tarefas e hábitos no TomorrowPath.",
  },
  {
    path: "/semana", kicker: "Semana", title: "Semana", art: "01-hoje-dia-livre",
    empty: "A semana ainda está vazia",
    text: "A revisão da semana junta agenda, tarefas e hábitos. Ela aparece aqui quando a agenda estiver conectada.",
  },
  {
    path: "/dinheiro/contas", kicker: "Dinheiro", title: "Contas", art: "02-dinheiro-sem-importacao",
    empty: "Nenhuma conta ainda", text: "As contas aparecem quando você importa o primeiro extrato ou fatura.", action: IMPORTAR,
  },
  {
    path: "/dinheiro/lancamentos", kicker: "Dinheiro", title: "Lançamentos", art: "02-dinheiro-sem-importacao",
    empty: "Nenhum lançamento ainda", text: "Importe o extrato ou a fatura para ver os lançamentos.", action: IMPORTAR,
  },
  {
    path: "/dinheiro/faturas/:id", kicker: "Dinheiro", title: "Fatura", art: "02-dinheiro-sem-importacao",
    empty: "Nenhuma fatura importada", text: "Importe a fatura do cartão para ver as compras, as parcelas e o vencimento.", action: IMPORTAR,
  },
  {
    path: "/dinheiro/importar", kicker: "Dinheiro", title: "Importar", art: "02-dinheiro-sem-importacao",
    empty: "Nenhum arquivo importado", text: "Extratos e faturas entram por aqui, em OFX, CSV ou PDF do banco.",
  },
  {
    path: "/dinheiro/categorias", kicker: "Dinheiro", title: "Categorias", art: "02-dinheiro-sem-importacao",
    empty: "Nenhuma categoria ainda", text: "As categorias de gasto aparecem com os primeiros lançamentos importados.", action: IMPORTAR,
  },
  {
    path: "/dinheiro/regras", kicker: "Dinheiro", title: "Regras", art: "02-dinheiro-sem-importacao",
    empty: "Nenhuma regra ainda", text: "Uma regra põe a categoria certa nos lançamentos que se repetem. Ela nasce na revisão dos lançamentos.",
  },
  {
    path: "/dinheiro/limites", kicker: "Dinheiro", title: "Limites", art: "02-dinheiro-sem-importacao",
    empty: "Nenhum limite ainda", text: "Um limite mostra quanto resta numa categoria até o fim do mês, a partir dos lançamentos importados.",
  },
  {
    path: "/tempo/agenda", kicker: "Tempo", title: "Agenda", art: "01-hoje-dia-livre",
    empty: "Agenda sem eventos", text: "Os eventos aparecem aqui quando o Google Agenda estiver conectado em Ajustes.",
  },
  {
    path: "/tempo/tarefas", kicker: "Tempo", title: "Tarefas", art: "01-hoje-dia-livre",
    empty: "Nenhuma tarefa ainda", text: "As tarefas anotadas no PC ou no celular aparecem aqui.",
  },
  {
    path: "/tempo/habitos", kicker: "Tempo", title: "Hábitos", art: "01-hoje-dia-livre",
    empty: "Nenhum hábito ainda", text: "Os hábitos aparecem aqui com a força de cada um, sem contar sequência.",
  },
  {
    path: "/metas", kicker: "Metas", title: "Metas", art: "03-metas-sem-meta",
    empty: "Nenhuma meta ainda", text: "Uma meta mostra o percurso até a data e se o ritmo de agora chega lá.",
  },
  {
    path: "/metas/:id", kicker: "Metas", title: "Meta", art: "03-metas-sem-meta",
    empty: "Esta meta não existe", text: "Nenhuma meta foi criada ainda.", action: { label: "Ver as metas", to: "/metas" },
  },
  {
    path: "/metas/areas", kicker: "Metas", title: "Áreas da vida", art: "03-metas-sem-meta",
    empty: "Nenhuma área da vida ainda", text: "As áreas da vida agrupam metas, hábitos e listas.",
  },
  {
    path: "/listas/:id", kicker: "Metas", title: "Lista", art: "03-metas-sem-meta",
    empty: "Esta lista não existe", text: "Nenhuma lista foi criada ainda.", action: { label: "Ver as metas", to: "/metas" },
  },
  {
    path: "/salas", kicker: "Salas", title: "Salas", art: "04-salas-fechadas",
    empty: "Nenhuma sala ligada", text: "O Reading Room e o Gaming Room aparecem aqui quando forem ligados em Ajustes.",
  },
  {
    path: "/ajustes", kicker: "Ajustes", title: "Ajustes", art: "01-hoje-dia-livre",
    empty: "Nenhuma integração conectada", text: "Google Agenda, salas e horários do dia são ajustados aqui.",
  },
];

/** Na ordem do 03 §7; o /ano/:year fica reservado para a V1, sem tela vazia navegável. */
export const mvpPaths = [
  "/hoje", "/hoje/encerrar", "/semana", "/mes/:month",
  ...placeholders.map((item) => item.path).filter((path) => !["/hoje", "/hoje/encerrar", "/semana"].includes(path)),
];

function PlaceholderView({ item, children }: { item: Placeholder; children?: ReactNode }) {
  return (
    <>
      {/* O rótulo só aparece quando diz algo além do título (Dinheiro acima de Contas). */}
      <PageHeader kicker={item.kicker !== item.title ? item.kicker : undefined} title={item.title} />
      {children}
      <EmptyState art={item.art} title={item.empty} action={item.action}>
        {item.text}
      </EmptyState>
    </>
  );
}

/** Os atalhos 1 a 3 já valem na 0.3, então o desligamento também (MASTER §5.1; WCAG 2.1.4). O resto
 *  de Ajustes › Aparência e a escolha no banco chegam com a 1.17. */
function KeysSetting() {
  const [on, setOn] = useState(readKeysOn);
  function toggle() {
    applyKeys(!on);
    setOn(!on);
  }
  return (
    <section className="keys-setting" aria-labelledby="ajustes-teclado">
      <h2 id="ajustes-teclado">Teclado</h2>
      <p className="muted">As teclas de número levam a Hoje, Semana e Mês. Nunca dentro de um campo de texto.</p>
      {/* O estado também vai escrito, não só no tom do botão; o leitor de tela já o lê no aria-pressed. */}
      <Button aria-pressed={on} onClick={toggle}>
        Atalho de uma tecla<span aria-hidden="true">: {on ? "ligado" : "desligado"}</span>
      </Button>
    </section>
  );
}

function MonthView() {
  const month = parseMonth(useParams().month);
  if (!month) return <NotFound />;
  const { name, full } = monthLabel(month);
  return (
    <>
      <PageHeader kicker="Mês" title={full.charAt(0).toUpperCase() + full.slice(1)} />
      <EmptyState art="02-dinheiro-sem-importacao" title={`Nenhum lançamento em ${name}`} action={IMPORTAR}>
        Importe o extrato ou a fatura do mês para começar o fechamento.
      </EmptyState>
    </>
  );
}

function NotFound() {
  return (
    <>
      <PageHeader title="Página não encontrada" />
      <ErrorState title="Este endereço não leva a nenhuma tela" action={<ButtonLink to="/hoje">Ir para Hoje</ButtonLink>}>
        Confira o endereço ou volte para Hoje pela navegação.
      </ErrorState>
    </>
  );
}

function CurrentMonth() {
  return <Navigate to={`/mes/${currentMonth(new Date())}`} replace />;
}

export default function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/hoje" replace />} />
      <Route path="/mes" element={<CurrentMonth />} />
      <Route path="/mes/:month" element={<MonthView />} />
      <Route path="/tempo/habitos" element={<Habitos />} />
      {placeholders.map((item) => (
        <Route
          key={item.path}
          path={item.path}
          element={item.path === "/tempo/tarefas" ? <TasksView /> : item.path === "/salas" ? <Salas /> : <PlaceholderView item={item}>{item.path === "/ajustes" && <KeysSetting />}</PlaceholderView>}
        />
      ))}
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
