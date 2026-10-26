import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { expect, test } from "vitest";

test("build só referencia recursos locais", () => {
  const dist = path.resolve(import.meta.dirname, "../dist");
  const html = readFileSync(path.join(dist, "index.html"), "utf8");
  expect(html).not.toMatch(/(?:src|href)\s*=\s*["'](?:https?:)?\/\//i);
  for (const file of readdirSync(path.join(dist, "assets"))) {
    if (file.endsWith(".css")) {
      expect(readFileSync(path.join(dist, "assets", file), "utf8")).not.toMatch(/(?:url\(|@import\s+)["']?(?:https?:)?\/\//i);
    }
  }
});
