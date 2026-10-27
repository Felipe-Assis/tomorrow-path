// Lê os tokens de src/styles/tokens.css como o navegador os resolveria (:root e, na Noite,
// :root[data-theme="dark"]), para os testes do céu vivo usarem os valores do design system.
import { readFileSync } from "node:fs";
import path from "node:path";

const css = readFileSync(path.resolve(import.meta.dirname, "../src/styles/tokens.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

function block(selector: string): Record<string, string> {
  const out: Record<string, string> = {};
  const re = /([^{}]+)\{([^{}]*)\}/g;
  for (const match of css.matchAll(re)) {
    if (match[1].trim() !== selector) continue;
    for (const decl of match[2].matchAll(/--([\w-]+)\s*:\s*([^;]+);/g)) out[decl[1]] = decl[2].trim();
  }
  return out;
}

export function tokens(theme: "light" | "dark" = "light"): (name: string) => string {
  const map = { ...block(":root"), ...(theme === "dark" ? block(':root[data-theme="dark"]') : {}) };
  const read = (name: string): string => {
    const value = map[name];
    if (value === undefined) throw new Error(`token ausente: --${name}`);
    return value.replace(/var\(--([\w-]+)\)/g, (_, inner: string) => read(inner));
  };
  return read;
}
