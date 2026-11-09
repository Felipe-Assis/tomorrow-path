// A ação discreta para /comecar nos estados vazios, no Hoje do primeiro uso e em Ajustes (R-2 itens
// 3 e 4).
import ActionLink from "../../components/ActionLink";
import { useStartFacts } from "./api";
import { startSteps } from "./model";

// Quem saiu do Começar por um passo volta a ele pelo mesmo caminho (W-2). Fica na sessão: um novo
// abrir do app, ou chegar à tela pelo menu depois de voltar aos passos, não é mais "vim do Começar".
const TRAIL = "tp-comecar-veio";

export function markStartTrail() {
  try { window.sessionStorage.setItem(TRAIL, "1"); } catch { /* sem armazenamento: o link fica como está */ }
}

export function clearStartTrail() {
  try { window.sessionStorage.removeItem(TRAIL); } catch { /* idem */ }
}

function cameFromStart(): boolean {
  try { return window.sessionStorage.getItem(TRAIL) === "1"; } catch { return false; }
}

function useStartTrail(): boolean {
  const came = cameFromStart();
  const facts = useStartFacts(came);
  // Até os passos chegarem, vale o que a pessoa acabou de fazer: veio do Começar.
  return came && (!facts.data || startSteps(facts.data).some((step) => !step.done));
}

function Back() {
  return <ActionLink icon="i-caminho" to="/comecar">Voltar aos passos</ActionLink>;
}

export default function StartLink() {
  return useStartTrail() ? <Back /> : <ActionLink icon="i-caminho" to="/comecar">Ver como começar</ActionLink>;
}

/** Nas telas para onde os passos levam, quando não há estado vazio com o StartLink. */
export function StartTrail() {
  return useStartTrail() ? <Back /> : null;
}
