// Textos puros de Ajustes › IA: modelo válido, mensagens por código e o registro "O que saiu deste PC".
import type { AIRequest } from "../../../api/ai";

/** O mesmo padrão de app/models/ai.py (ModelName). */
export const MODEL_PATTERN = /^[a-z0-9][a-z0-9.:-]{1,63}$/;

export function modelProblem(value: string): string | undefined {
  const model = value.trim();
  if (!model) return "Escreva o nome do modelo, como gpt-6-luna.";
  if (!MODEL_PATTERN.test(model)) return "Use só letras minúsculas, números, ponto, dois-pontos e hífen, de 2 a 64 caracteres.";
  return undefined;
}

/** Nunca repete a chave: o servidor responde só com códigos e textos fixos. */
const MESSAGES: Record<string, string> = {
  revision_conflict: "Os ajustes da IA mudaram em outra aba. A tela foi atualizada; confira e salve de novo.",
  ia_sem_chave: "Guarde a chave da OpenAI antes de ligar a IA.",
  ia_chave_existe: "Já existe uma chave no cofre. Remova a atual antes de trazer outra do .env.",
  env_sem_chave: "Não há chave da OpenAI no .env da raiz para trazer.",
  validation_error: "A chave precisa ter de 20 a 512 caracteres.",
  not_on_mobile: "A IA se configura no PC.",
  network: "Não foi possível falar com o servidor local. Tente de novo.",
};

export function settingsError(code: string, serverMessage: string): string {
  return MESSAGES[code] ?? (serverMessage || "Não foi possível salvar os ajustes da IA. Tente de novo.");
}

const RESULTS: Record<AIRequest["resultado"], string> = { ok: "Sugestão recebida", recusada: "Recusada", erro: "Sem resposta" };

export function resultLabel(item: AIRequest): string {
  return item.codigo_erro && item.resultado !== "ok" ? `${RESULTS[item.resultado]} (${item.codigo_erro})` : RESULTS[item.resultado];
}

// Horários do app ficam em São Paulo, como em Ajustes › Backup (GC7), qualquer que seja o fuso do PC.
const zone = "America/Sao_Paulo";
const day = new Intl.DateTimeFormat("pt-BR", { timeZone: zone, day: "2-digit", month: "2-digit", year: "numeric" });
const time = new Intl.DateTimeFormat("pt-BR", { timeZone: zone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

/** "07/11/2026 21:30" no horário de São Paulo. */
export function when(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return `${day.format(date)} ${time.format(date)}`;
}

export function tokens(item: AIRequest): string {
  if (item.tokens_entrada === null && item.tokens_saida === null) return "—";
  return `${item.tokens_entrada ?? "?"} entrada, ${item.tokens_saida ?? "?"} saída`;
}

export function pageLabel(offset: number, count: number, total: number): string {
  if (!total) return "Nenhum pedido registrado.";
  return `${offset + 1}–${offset + count} de ${total} ${total === 1 ? "pedido" : "pedidos"}`;
}
