import path from "node:path";
import { existsSync, lstatSync, realpathSync, rmSync } from "node:fs";
import { homedir } from "node:os";

export function tempDirectory(): string {
  const directory = process.env.TOMORROW_PATH_E2E_DATA_DIR;
  const repo = path.resolve(import.meta.dirname, "../..");
  const rootValue = process.env.TOMORROW_PATH_E2E_TEMP_ROOT ?? path.join(repo, "tmp");
  const root = path.resolve(rootValue);
  const resolved = (value: string): string => {
    if (existsSync(value)) return realpathSync(value);
    const parent = path.dirname(value);
    return parent === value ? value : path.join(resolved(parent), path.basename(value));
  };
  const protectedRoots = new Set<string>();
  for (let value of [repo, homedir()]) {
    for (;;) {
      protectedRoots.add(resolved(value).toLowerCase());
      const parent = path.dirname(value);
      if (parent === value) break;
      value = parent;
    }
  }
  if (!directory || !path.isAbsolute(directory) || !path.isAbsolute(rootValue)
    || /^(\\\\|\/\/)/.test(rootValue) || /^(\\\\|\/\/)/.test(directory)
    || protectedRoots.has(resolved(root).toLowerCase())
    || resolved(root).toLowerCase() === path.parse(resolved(root)).root.toLowerCase()
    || path.dirname(path.resolve(directory)) !== root
    || path.dirname(resolved(path.resolve(directory))) !== resolved(root)
    || (existsSync(directory) && lstatSync(directory).isSymbolicLink())
    || !/^e2e-[A-Za-z0-9][A-Za-z0-9_-]*$/.test(path.basename(directory))) {
    throw new Error("Diretório temporário do e2e inválido.");
  }
  return path.resolve(directory);
}

export default function cleanup() {
  rmSync(tempDirectory(), { recursive: true, force: true });
}
