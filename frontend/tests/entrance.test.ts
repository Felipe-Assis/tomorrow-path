import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, test } from "vitest";
import { entranceKey, entranceSeen, markEntranceSeen } from "../src/app/entrance";

const src = path.resolve(import.meta.dirname, "../src");

function memory(): Storage {
  const data = new Map<string, string>();
  return {
    get length() { return data.size; },
    clear: () => data.clear(),
    getItem: (key) => data.get(key) ?? null,
    key: (index) => [...data.keys()][index] ?? null,
    removeItem: (key) => void data.delete(key),
    setItem: (key, value) => void data.set(key, value),
  };
}

test("entrada: uma vez por ritual na sessão, com chave própria", () => {
  const storage = memory();
  expect(entranceKey("hoje")).toBe("tp.enter.hoje");
  expect(entranceSeen("hoje", storage)).toBe(false);
  markEntranceSeen("hoje", storage);
  expect(entranceSeen("hoje", storage)).toBe(true);
  expect(entranceSeen("semana", storage)).toBe(false);
});

test("entrada: armazenamento bloqueado não quebra a tela", () => {
  const blocked = { getItem: () => { throw new Error("bloqueado"); }, setItem: () => { throw new Error("bloqueado"); } };
  expect(entranceSeen("hoje", blocked)).toBe(false);
  expect(() => markEntranceSeen("hoje", blocked)).not.toThrow();
  expect(entranceSeen("hoje", undefined)).toBe(false);
});

test("entrada: só opacidade, 0/90/180 ms, dentro de prefers-reduced-motion: no-preference", () => {
  const css = readFileSync(path.join(src, "styles/base.css"), "utf8").replaceAll("\r\n", "\n").replace(/\/\*[\s\S]*?\*\//g, "");
  const start = css.indexOf("@media (prefers-reduced-motion: no-preference)");
  expect(start).toBeGreaterThan(-1);
  const block = css.slice(start);
  expect(css.slice(0, start)).not.toContain("data-enter");
  expect(block).toMatch(/:root\[data-entrance\] \[data-enter\] \{\s*animation: entrada var\(--motion-slow\) var\(--ease-out\) both;/);
  expect(block).toMatch(/\[data-enter="2"\] \{\s*animation-delay: 90ms;/);
  expect(block).toMatch(/\[data-enter="3"\] \{\s*animation-delay: 180ms;/);
  const frames = block.slice(block.indexOf("@keyframes entrada"));
  expect(frames.match(/^\s+(\w[\w-]*):/gm)?.map((line) => line.trim())).toEqual(["opacity:", "opacity:"]);
});
