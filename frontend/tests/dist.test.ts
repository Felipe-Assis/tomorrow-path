import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { expect, test } from "vitest";

const dist = path.resolve(import.meta.dirname, "../dist");
const remoto = /(?:src|href)\s*=\s*["'](?:https?:)?\/\//i;
const cssRemoto = /(?:url\(|@import\s+)["']?(?:https?:)?\/\//i;

test("o dist inclui o aviso completo da SunCalc", () => {
  const notice = path.join(dist, "licenses/suncalc.txt");
  expect(existsSync(notice)).toBe(true);
  expect(readFileSync(notice, "utf8")).toBe(readFileSync(path.resolve(import.meta.dirname, "../node_modules/suncalc/LICENSE"), "utf8"));
});

test("build só referencia recursos locais", () => {
  const html = readFileSync(path.join(dist, "index.html"), "utf8");
  expect(html).not.toMatch(remoto);
  for (const file of readdirSync(path.join(dist, "assets"))) {
    const text = readFileSync(path.join(dist, "assets", file), "utf8");
    if (file.endsWith(".css")) {
      expect(text, file).not.toMatch(cssRemoto);
      expect(text, file).not.toMatch(/@import/);
    }
    if (file.endsWith(".js")) expect(text, file).not.toMatch(/import\s*\(?\s*["'](?:https?:)?\/\//i);
  }
});

test("as fontes do build vêm de /fonts/ e existem no dist", () => {
  const css = readdirSync(path.join(dist, "assets"))
    .filter((file) => file.endsWith(".css"))
    .map((file) => readFileSync(path.join(dist, "assets", file), "utf8"))
    .join("\n");
  const fontes = [...css.matchAll(/url\(\s*["']?([^"')]+\.woff2)/g)].map((match) => match[1]);
  expect(fontes.length).toBeGreaterThan(0);
  for (const fonte of fontes) {
    expect(fonte).toMatch(/^\/fonts\//);
    expect(existsSync(path.join(dist, fonte)), fonte).toBe(true);
  }
});
