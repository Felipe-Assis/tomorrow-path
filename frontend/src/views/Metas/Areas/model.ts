// Contas puras da tela de áreas da vida (WP G-1).
import type { Area, Goal } from "../model";

const key = (name: string) => name.normalize("NFD").replace(/\p{Diacritic}/gu, "").trim().toLocaleLowerCase("pt-BR");

/** Área ativa com o mesmo nome, sem caixa e acento. O backend aceita repetido; a tela só avisa. */
export function sameName(areas: Area[], name: string, except?: number): Area | undefined {
  const wanted = key(name);
  if (!wanted) return undefined;
  return areas.find((area) => !area.archived && area.id !== except && key(area.name) === wanted);
}

/** Metas em andamento na área (ativas e pausadas), como na lista de Metas. */
export function goalCount(goals: Pick<Goal, "area_id" | "state">[], areaId: number): string {
  const total = goals.filter((goal) => goal.area_id === areaId && (goal.state === "ativa" || goal.state === "pausada")).length;
  return total === 0 ? "Nenhuma meta" : total === 1 ? "1 meta" : `${total} metas`;
}
