// Rotas do MVP (03 §7). Até cada tela ganhar o seu WP e a sua pasta em src/views/, a rota mostra
// só o estado vazio, sem número fictício. O texto segue 02-voz-e-tom (§2 "Vazio", §4 e §6).
import { type ReactNode } from "react";
import { Navigate, Route, Routes, useParams } from "react-router-dom";
import { ButtonLink } from "../components/Button";
import EmptyState, { type EmptyArt, type EmptyStateAction } from "../components/EmptyState";
import ErrorState from "../components/ErrorState";
import PageHeader from "../components/PageHeader";
import Habitos from "../views/Tempo/Habitos";
import Agenda from "../views/Tempo/Agenda";
import Mobile from "../views/Mobile";
import Salas from "../views/Salas";
import Calendario from "../views/Mes/Calendario";
import Fechamento from "../views/Mes/Fechamento";
import Importacao from "../views/Mes/Importacao";
import { currentMonth, parseMonth } from "./month";
import TasksView from "../views/Tempo/Tarefas";
import Ajustes from "../views/Ajustes";
import AjustesSecao from "../views/Ajustes/Secao";
import { secoes } from "../views/Ajustes/secoes";
import Investimentos from "../views/Investimentos";
import Hoje from "../views/Hoje";
import Encerramento from "../views/Hoje/Encerramento";
import Semana from "../views/Semana";
import Ano from "../views/Ano";
import Diario from "../views/Diario";
import Metas from "../views/Metas";
import MetaDetalhe from "../views/Metas/Detail";
import Areas from "../views/Metas/Areas";
import Lista from "../views/Salas/ListDetail";
import Contas from "../views/Dinheiro/Contas";
import Lancamentos from "../views/Dinheiro/Lancamentos";
import Categorias from "../views/Dinheiro/Categorias";
import Regras from "../views/Dinheiro/Regras";
import Limites from "../views/Dinheiro/Limites";
import Importar from "../views/Dinheiro/Importar";
import Fatura from "../views/Dinheiro/Fatura";
import Transferencias from "../views/Dinheiro/Transferencias";
import Comecar from "../views/Comecar";
import Rotina from "../views/Comecar/Rotina";
import Abertura from "../views/Comecar/Abertura";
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
    path: "/listas/:id", kicker: "Salas", title: "Lista", art: "03-metas-sem-meta",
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

/** Rotas que já têm tela própria e não usam o estado vazio da lista acima. */
const screens = new Set(["/metas", "/metas/:id", "/metas/areas", "/listas/:id"]);

/** Na ordem do 03 §7; o /ano/:year é da V1 (V-3) e tem tela própria. */
export const mvpPaths = [
  "/hoje", "/hoje/encerrar", "/semana", "/mes/:month", "/dinheiro/investimentos",
  ...placeholders.map((item) => item.path).filter((path) => !["/hoje", "/hoje/encerrar", "/semana"].includes(path)),
];

/** Telas de Dinheiro da 1.10 e a fatura do F-1. */
const moneyScreens: Record<string, ReactNode> = {
  "/dinheiro/contas": <Contas />, "/dinheiro/lancamentos": <Lancamentos />, "/dinheiro/categorias": <Categorias />,
  "/dinheiro/regras": <Regras />, "/dinheiro/limites": <Limites />, "/dinheiro/importar": <Importar />,
  "/dinheiro/faturas/:id": <Fatura />,
};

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

function MonthView({ view = "calendario" }: { view?: "calendario" | "fechamento" | "importacao" }) {
  const value = useParams().month;
  const month = parseMonth(value);
  if (!month || month.year < 2 || month.year > 9998) return <NotFound />;
  if (view === "fechamento") return <Fechamento key={value} month={value!} />;
  if (view === "importacao") return <Importacao key={value} month={value!} />;
  return <Calendario key={value} month={value!} />;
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

function YearView() {
  const value = useParams().year ?? "";
  if (!/^\d{4}$/.test(value) || Number(value) < 2000 || Number(value) > 2100) return <NotFound />;
  return <Ano key={value} year={Number(value)} />;
}

function CurrentYear() {
  return <Navigate to={`/ano/${currentMonth(new Date()).slice(0, 4)}`} replace />;
}

function CurrentMonth() {
  return <Navigate to={`/mes/${currentMonth(new Date())}`} replace />;
}

export default function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<Abertura />} />
      <Route path="/comecar" element={<Comecar />} />
      <Route path="/comecar/rotina" element={<Rotina />} />
      <Route path="/m" element={<Navigate to="/m/hoje" replace />} />
      <Route path="/m/*" element={<Mobile />} />
      <Route path="/mes" element={<CurrentMonth />} />
      <Route path="/mes/:month" element={<MonthView />} />
      <Route path="/mes/:month/fechamento" element={<MonthView view="fechamento" />} />
      <Route path="/mes/:month/importacao" element={<MonthView view="importacao" />} />
      <Route path="/hoje" element={<Hoje />} />
      <Route path="/hoje/encerrar" element={<Encerramento />} />
      <Route path="/semana" element={<Semana />} />
      <Route path="/ano" element={<CurrentYear />} />
      <Route path="/ano/:year" element={<YearView />} />
      <Route path="/diario" element={<Diario />} />
      {/* Rotas curtas (decisão 74): a área abre na primeira tela dela. */}
      <Route path="/dinheiro" element={<Navigate to="/dinheiro/contas" replace />} />
      <Route path="/tempo" element={<Navigate to="/tempo/agenda" replace />} />
      {secoes.map((item) => <Route key={item.slug} path={`/ajustes/${item.slug}`} element={<AjustesSecao item={item} />} />)}
      <Route path="/tempo/habitos" element={<Habitos />} />
      <Route path="/tempo/agenda" element={<Agenda />} />
      <Route path="/dinheiro/investimentos" element={<Investimentos />} />
      <Route path="/dinheiro/transferencias" element={<Transferencias />} />
      <Route path="/metas" element={<Metas />} />
      <Route path="/metas/areas" element={<Areas />} />
      <Route path="/metas/:id" element={<MetaDetalhe />} />
      <Route path="/listas/:id" element={<Lista />} />
      {placeholders.filter((item) => !screens.has(item.path)).map((item) => (
        <Route
          key={item.path}
          path={item.path}
          element={moneyScreens[item.path] ?? (item.path === "/tempo/tarefas" ? <TasksView /> : item.path === "/salas" ? <Salas /> : item.path === "/ajustes" ? <Ajustes /> : <PlaceholderView item={item} />)}
        />
      ))}
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
