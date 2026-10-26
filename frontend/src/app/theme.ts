// Tema: Dia é o padrão e a Noite só entra por escolha explícita (03 §7; GC §8). Por isso o
// "Automático" do MASTER (invariante 6) não vale aqui: sem escolha, data-theme fica "light" e o
// tema escuro do sistema não troca nada. A escolha mora em tp.theme até Ajustes (1.17) guardar
// no banco; não é dado financeiro.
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
