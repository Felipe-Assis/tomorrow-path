// Rotas do MVP (03 §7). Cada tela tem a sua pasta em src/views/ e os próprios estados vazios.
import { lazy, Suspense, type ReactNode } from "react";
import { Navigate, Route, Routes, useParams } from "react-router-dom";
import { ButtonLink } from "../components/Button";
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
import Hoje from "../views/Hoje";
import Encerramento from "../views/Hoje/Encerramento";
import Semana from "../views/Semana";
import Ano from "../views/Ano";
import Diario from "../views/Diario";
import Metas from "../views/Metas";
import MetaDetalhe from "../views/Metas/Detail";
import Areas from "../views/Metas/Areas";
import Lista from "../views/Salas/ListDetail";
import Comecar from "../views/Comecar";
import Rotina from "../views/Comecar/Rotina";
import Abertura from "../views/Comecar/Abertura";
import "./routes.css";

const Investimentos = lazy(() => import("../views/Investimentos"));
const Contas = lazy(() => import("../views/Dinheiro/Contas"));
const Lancamentos = lazy(() => import("../views/Dinheiro/Lancamentos"));
const Categorias = lazy(() => import("../views/Dinheiro/Categorias"));
const Regras = lazy(() => import("../views/Dinheiro/Regras"));
const Recorrentes = lazy(() => import("../views/Dinheiro/Recorrentes"));
const Limites = lazy(() => import("../views/Dinheiro/Limites"));
const Importar = lazy(() => import("../views/Dinheiro/Importar"));
const Fatura = lazy(() => import("../views/Dinheiro/Fatura"));
const Transferencias = lazy(() => import("../views/Dinheiro/Transferencias"));

/** Rotas de área do 03 §7, na ordem da tabela; cada uma já tem tela própria. */
const areaScreens: [string, ReactNode][] = [
  ["/dinheiro/contas", <Contas />], ["/dinheiro/lancamentos", <Lancamentos />], ["/dinheiro/faturas/:id", <Fatura />],
  ["/dinheiro/importar", <Importar />], ["/dinheiro/categorias", <Categorias />], ["/dinheiro/regras", <Regras />],
  ["/dinheiro/limites", <Limites />], ["/dinheiro/recorrentes", <Recorrentes />],
  ["/tempo/agenda", <Agenda />], ["/tempo/tarefas", <TasksView />], ["/tempo/habitos", <Habitos />],
  ["/metas", <Metas />], ["/metas/:id", <MetaDetalhe />], ["/metas/areas", <Areas />], ["/listas/:id", <Lista />],
  ["/salas", <Salas />], ["/ajustes", <Ajustes />],
];

/** Na ordem do 03 §7; o /ano/:year é da V1 (V-3) e tem tela própria. */
export const mvpPaths = [
  "/hoje", "/hoje/encerrar", "/semana", "/mes/:month", "/dinheiro/investimentos",
  ...areaScreens.map(([path]) => path),
];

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
    <Suspense fallback={<p role="status">Abrindo tela…</p>}>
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
        <Route path="/dinheiro/investimentos" element={<Investimentos />} />
        <Route path="/dinheiro/transferencias" element={<Transferencias />} />
        {areaScreens.map(([path, element]) => <Route key={path} path={path} element={element} />)}
        <Route path="*" element={<NotFound />} />
      </Routes>
    </Suspense>
  );
}
