// Entrada em camadas (narrativa §5; MASTER §5.2, regra 6): manchete, palco e próximo passo
// aparecem em sequência só na primeira abertura do ritual na sessão. As zonas levam
// data-enter="1|2|3" o tempo todo; a animação só vale enquanto :root[data-entrance] existe
// (base.css). O atributo fica na raiz porque as telas são fragmentos dentro do <main> da casca,
// sem um elemento próprio para levar a classe.
import { useLayoutEffect, useState } from "react";

/** Folga depois dos 500 ms da sequência (180 ms de atraso + 320 ms de --motion-slow). */
const ENTRANCE_MS = 800;

export const entranceKey = (ritual: string) => `tp.enter.${ritual}`;

function session(): Storage | undefined {
  try {
    return window.sessionStorage;
  } catch {
    return undefined;
  }
}

export function entranceSeen(ritual: string, storage: Pick<Storage, "getItem"> | undefined = session()): boolean {
  try {
    return storage?.getItem(entranceKey(ritual)) === "1";
  } catch {
    return false;
  }
}

export function markEntranceSeen(ritual: string, storage: Pick<Storage, "setItem"> | undefined = session()): void {
  try {
    storage?.setItem(entranceKey(ritual), "1");
  } catch {
    // Sem armazenamento a entrada pode repetir ao recarregar; nada mais muda.
  }
}

/**
 * Liga a entrada do ritual uma vez por sessão, quando as zonas 1 a 3 já estão na tela (`ready`).
 * Voltar à tela, trocar de aba ou atualizar os dados não repete. Com movimento reduzido o CSS não
 * anima e a tela aparece pronta.
 */
export function useStagedEntrance(ritual: string, ready: boolean): void {
  // Lido uma vez na montagem: o StrictMode repete o efeito, e a marca gravada nele não pode
  // desligar a entrada da própria montagem.
  const [pending, setPending] = useState(() => !entranceSeen(ritual));
  useLayoutEffect(() => {
    if (!pending || !ready) return;
    markEntranceSeen(ritual);
    const root = document.documentElement;
    root.dataset.entrance = ritual;
    const timer = window.setTimeout(() => setPending(false), ENTRANCE_MS);
    return () => {
      window.clearTimeout(timer);
      if (root.dataset.entrance === ritual) delete root.dataset.entrance;
    };
  }, [ritual, pending, ready]);
}
