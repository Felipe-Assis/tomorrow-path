// Origem: gaming-room@07eab5c, scripts/check.ps1, 2026-10-26; comparação do typegen isolada em Node.
import { spawnSync } from "node:child_process";
import { readFileSync, mkdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

const temporary = path.join(tmpdir(), `tomorrow-path-types-${process.pid}.ts`);
mkdirSync(path.dirname(temporary), { recursive: true });
try {
  const result = spawnSync(process.execPath, ["node_modules/openapi-typescript/bin/cli.js", "openapi.json", "-o", temporary], { stdio: "inherit" });
  if (result.status !== 0) process.exitCode = result.status ?? 1;
  else if (readFileSync(temporary, "utf8").replaceAll("\r\n", "\n") !== readFileSync("src/api/types.ts", "utf8").replaceAll("\r\n", "\n")) {
    console.error("types.ts desatualizado; rode npm run gen:api");
    process.exitCode = 1;
  } else console.log("openapi.json e types.ts em dia");
} finally {
  rmSync(temporary, { force: true });
}
