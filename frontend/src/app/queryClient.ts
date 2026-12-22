import { QueryClient } from "@tanstack/react-query";
import { isOnPc } from "../views/Salas/atalhos";

/**
 * No PC o servidor é local: ficar sem internet não impede ler nem gravar, então nada espera a rede voltar.
 * Pelo Tailscale, no celular, estar sem rede é mesmo não alcançar o PC, e vale a pausa padrão.
 */
export function createQueryClient() {
  if (!isOnPc()) return new QueryClient();
  return new QueryClient({
    defaultOptions: {
      // "always" desliga a releitura ao reconectar, e ela ainda serve para o que depende da internet.
      queries: { networkMode: "always", refetchOnReconnect: true },
      mutations: { networkMode: "always" },
    },
  });
}
