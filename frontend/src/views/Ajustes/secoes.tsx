// Índice de Ajustes (decisões 72 e 74 da rodada de 09/11): cada seção tem a sua subpágina em
// /ajustes/<slug> e um cartão no índice com uma linha de estado. A linha lê só o que já está em
// cache (os ajustes gerais e, se já veio, o estado da IA); nenhum cartão faz pedido próprio.
import type { ReactNode } from "react";
import type { AISettings } from "../../api/ai";
import type { Settings } from "../../api/settings";
import type { IconName } from "../../app/Icons";
import Backup from "./Backup";
import Cotacoes from "./Cotacoes";
import Exportar from "./Exportar";
import Geral from "./Geral";
import Google from "./Google";
import Horarios from "./Horarios";
import Ia from "./Ia";
import Importacao from "./Importacao";
import Integracoes, { date, integrationName } from "./Integracoes";
import LastFm from "./LastFm";
import Lembretes from "./Lembretes";
import { remindersLine } from "./Lembretes/model";
import Mcp from "./Mcp";
import Okx from "./Okx";
import Pluggy from "./Pluggy";
import Pulseira from "./Pulseira";
import RevisaoAgendada from "./RevisaoAgendada";
import Sobre from "./Sobre";
import SugestaoCategoria from "./SugestaoCategoria";

export interface Line {
  text: string;
  /** Fonte parada ou que pede ação: o cartão mostra o ícone de atenção junto do texto. */
  attention?: boolean;
}

export interface Secao {
  slug: string;
  name: string;
  icon: IconName;
  line: (settings: Settings, ai?: AISettings) => Line;
  /** A seção como já existia. Função quando ela precisa dos ajustes carregados. */
  page: ReactNode | ((settings: Settings) => ReactNode);
}

/** Estado de uma fonte de `integration_state`, com o gênero do nome no rótulo. */
function source(settings: Settings, name: string, [on, off]: [string, string]): Line {
  const item = settings.integrations.find(entry => entry.name === name);
  if (!item || item.status === "desligada") return { text: off };
  const last = item.last_success_at;
  if (item.status === "ok") return { text: last ? `Leitura em ${date(last)}` : on };
  if (item.status === "precisa_entrar") return { text: "Entre de novo para atualizar", attention: true };
  if (item.status === "erro") return { text: "Não foi possível atualizar", attention: true };
  return last ? { text: `Sem atualizar desde ${date(last)}`, attention: true } : { text: "Ainda sem leitura" };
}

export function sourcesLine(settings: Settings): Line {
  const sources = settings.integrations.filter(item => item.name !== "weather");
  const failed = sources.find(item => ["erro", "atrasada", "precisa_entrar"].includes(item.status));
  if (failed) {
    return { text: `${integrationName(failed.name)} ${failed.last_success_at ? `não atualiza desde ${date(failed.last_success_at)}` : "ainda não foi lida"}`, attention: true };
  }
  const read = sources.filter(item => item.status === "ok" && item.last_success_at).length;
  return { text: read ? `${read} ${read === 1 ? "fonte em dia" : "fontes em dia"}` : "Nenhum arquivo importado" };
}

export function hoursLine(settings: Settings): Line {
  const days = Object.values(settings.day_window ?? {});
  const sleep = settings.sleep_enabled ? " · sono ligado" : "";
  if (!days.length) return { text: `Ainda sem janela${sleep}` };
  const [first] = days;
  const same = days.length === 7 && days.every(day => day.wake === first.wake && day.bed === first.bed);
  return { text: `${same ? `Dia das ${first.wake} às ${first.bed}` : "Janela definida dia a dia"}${sleep}` };
}

const sidebar = { full: "completa", rail: "em trilho", hidden: "oculta" } as const;

export const grupos: { title: string; items: Secao[] }[] = [
  {
    title: "Fontes e importação",
    items: [
      { slug: "integracoes", name: "Integrações", icon: "i-conexao", line: sourcesLine, page: settings => <Integracoes settings={settings} /> },
      { slug: "google", name: "Google Agenda", icon: "i-mes", line: s => source(s, "google", ["Conectado", "Desconectado"]), page: <Google /> },
      { slug: "pluggy", name: "Meu Pluggy", icon: "i-banco", line: s => source(s, "pluggy", ["Ligado", "Desligado"]), page: <Pluggy /> },
      { slug: "okx", name: "OKX", icon: "i-cambio", line: s => source(s, "okx", ["Conectada", "Desconectada"]), page: <Okx /> },
      { slug: "cotacoes", name: "Cotações", icon: "i-grafico", line: s => source(s, "quotes", ["Ligadas", "Desligadas"]), page: <Cotacoes /> },
      { slug: "lastfm", name: "Last.fm", icon: "i-musica", line: s => source(s, "lastfm", ["Conectado", "Desconectado"]), page: <LastFm /> },
      { slug: "importacao", name: "Importação de planilhas", icon: "i-importar", line: () => ({ text: "Como ler o CSV e o XLSX de cada banco" }), page: <Importacao /> },
    ],
  },
  {
    title: "Claude e IA",
    items: [
      { slug: "mcp", name: "Claude (MCP)", icon: "i-conversa", line: s => ({ text: s.mcp_enabled ? "Ligado" : "Desligado" }), page: settings => <Mcp settings={settings} /> },
      { slug: "revisao-agendada", name: "Revisão agendada", icon: "i-revisado", line: () => ({ text: "Domingo para a semana, dia 1 para o mês" }), page: <RevisaoAgendada /> },
      { slug: "sugestao-categoria", name: "Sugestão de categoria", icon: "i-etiqueta", line: () => ({ text: "Modelo local que sugere a categoria" }), page: <SugestaoCategoria /> },
      { slug: "ia", name: "IA (OpenAI)", icon: "i-faisca", line: (_, ai) => ({ text: ai ? (ai.enabled ? "Ligada" : "Desligada") : "Sugestão de colunas para planilha nova" }), page: <Ia /> },
    ],
  },
  {
    title: "Dia a dia",
    items: [
      { slug: "horarios", name: "Horários", icon: "i-tempo", line: hoursLine, page: settings => <Horarios settings={settings} /> },
      { slug: "lembretes", name: "Lembretes", icon: "i-hoje", line: remindersLine, page: settings => <Lembretes settings={settings} /> },
      { slug: "pulseira", name: "Pulseira", icon: "i-pulseira", line: s => source(s, "band", ["Ligada", "Desligada"]), page: <Pulseira /> },
      // Geral traz o tema, a barra e também o valor alvo da reserva; o nome diz as duas coisas.
      { slug: "aparencia", name: "Aparência e reserva", icon: "i-lua", line: s => ({ text: `Tema ${s.theme === "dark" ? "Noite" : "Dia"} · barra ${sidebar[s.sidebar_state]}` }), page: settings => <Geral settings={settings} /> },
    ],
  },
  {
    title: "Dados",
    items: [
      { slug: "backup", name: "Backup", icon: "i-arquivo", line: () => ({ text: "Cópia dos dados, só neste PC" }), page: <Backup /> },
      { slug: "exportar", name: "Exportar", icon: "i-importado", line: () => ({ text: "CSV ou Excel, sem senhas nem chaves" }), page: <Exportar /> },
    ],
  },
  {
    title: "Sobre",
    items: [
      { slug: "sobre", name: "Sobre", icon: "i-info", line: () => ({ text: "Licenças e a demonstração do céu" }), page: <Sobre /> },
    ],
  },
];

export const secoes = grupos.flatMap(group => group.items);

/** Âncora antiga de /ajustes#... para o slug da subpágina: links salvos e o retorno do OAuth ainda chegam assim. */
export function sectionForHash(hash: string): string | undefined {
  const id = decodeURIComponent(hash.replace(/^#/, ""));
  if (!id) return undefined;
  if (id === "geral" || id === "reserva-title") return "aparencia";
  if (id.startsWith("integration-")) return "integracoes";
  return secoes.some(item => item.slug === id) ? id : undefined;
}
