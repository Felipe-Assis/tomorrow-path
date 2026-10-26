import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { expect, test } from "vitest";

const frontend = path.resolve(import.meta.dirname, "..");
const designSystem = path.resolve(frontend, "../design-system/tomorrow-path");

test("tokens.css é cópia byte a byte do design system", () => {
  const copia = readFileSync(path.join(frontend, "src/styles/tokens.css"));
  const origem = readFileSync(path.join(designSystem, "tokens.css"));
  expect(copia.equals(origem)).toBe(true);
});

test("fontes e licenças locais são as mesmas do design system", () => {
  const origem = readdirSync(path.join(designSystem, "fonts")).sort();
  expect(readdirSync(path.join(frontend, "public/fonts")).sort()).toEqual(origem);
  for (const file of origem) {
    const copia = readFileSync(path.join(frontend, "public/fonts", file));
    expect(copia.equals(readFileSync(path.join(designSystem, "fonts", file))), file).toBe(true);
  }
});

test("fonts.css só muda as URLs para /fonts/", () => {
  const origem = readFileSync(path.join(designSystem, "fonts.css"), "utf8");
  const copia = readFileSync(path.join(frontend, "src/styles/fonts.css"), "utf8");
  // O checkout do Windows pode trazer CRLF num arquivo e LF no outro (08 §2).
  const regras = (css: string) => css.slice(css.indexOf("@font-face")).replaceAll("\r\n", "\n");
  expect(regras(copia)).toBe(regras(origem).replaceAll('url("fonts/', 'url("/fonts/'));
});

test("nenhum hex de cor fora de tokens.css", () => {
  const src = path.join(frontend, "src");
  const css = readdirSync(src, { recursive: true, encoding: "utf8" })
    .filter((file) => /\.(css|tsx?)$/.test(file) && !file.endsWith("tokens.css"));
  for (const file of css) {
    expect(readFileSync(path.join(src, file), "utf8"), file).not.toMatch(/#[0-9a-f]{3,8}\b(?![-\w])/i);
  }
});
