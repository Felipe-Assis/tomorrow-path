// Tema: Dia é o padrão e a Noite só entra por escolha explícita (03 §7; GC §8). Por isso o
// "Automático" do MASTER (invariante 6) não vale aqui: sem escolha, data-theme fica "light" e o
// tema escuro do sistema não troca nada. O banco guarda as preferências; tp.theme e tp.keys são
// espelhos sem dados financeiros. O public/preferencias.js aplica as escolhas no <head>, antes
// do CSS, e a resposta do banco confirma o estado mesmo com localStorage bloqueado.
export type Theme = "light" | "dark";

export const THEME_KEY = "tp.theme";

export function initialTheme(storage: Pick<Storage, "getItem"> | undefined): Theme {
  try {
    return storage?.getItem(THEME_KEY) === "dark" ? "dark" : "light";
  } catch {
    return "light";
  }
}

export function nextTheme(theme: Theme): Theme {
  return theme === "dark" ? "light" : "dark";
}

function storage(): Storage | undefined {
  try {
    return window.localStorage;
  } catch {
    return undefined;
  }
}

export function readTheme(): Theme {
  return initialTheme(storage());
}

export function applyTheme(theme: Theme, remember = false): void {
  document.documentElement.dataset.theme = theme;
  if (!remember) return;
  try {
    storage()?.setItem(THEME_KEY, theme);
  } catch {
    // Sem armazenamento a escolha vale só até recarregar.
  }
}

/** Atalho de uma tecla: ligado por padrão; desligado, :root[data-keys="off"] (WCAG 2.1.4). */
export const KEYS_KEY = "tp.keys";

export function initialKeysOn(storage: Pick<Storage, "getItem"> | undefined): boolean {
  try {
    return storage?.getItem(KEYS_KEY) !== "off";
  } catch {
    return true;
  }
}

export function readKeysOn(): boolean {
  if (typeof document !== "undefined") return document.documentElement.dataset.keys !== "off";
  return initialKeysOn(storage());
}

export function applyKeys(on: boolean): void {
  if (on) delete document.documentElement.dataset.keys;
  else document.documentElement.dataset.keys = "off";
  try {
    storage()?.setItem(KEYS_KEY, on ? "on" : "off");
  } catch {
    // Sem armazenamento a escolha vale só até recarregar.
  }
}


export function applySidebar(state: "full" | "rail" | "hidden", side: "left" | "right"): void {
  document.documentElement.dataset.nav = state;
  document.documentElement.dataset.navSide = side;
  try {
    storage()?.setItem("tp.nav", state);
    storage()?.setItem("tp.navSide", side);
  } catch { /* A escolha no banco continua valendo com armazenamento bloqueado. */ }
}
