import path from "node:path";
import { rmSync } from "node:fs";

export default function cleanup() {
  const directory = process.env.TOMORROW_PATH_E2E_DATA_DIR;
  const root = path.resolve(import.meta.dirname, "../../tmp");
  if (!directory || path.dirname(path.resolve(directory)) !== root || !path.basename(directory).startsWith("e2e-")) {
    throw new Error("Diretório temporário do e2e inválido.");
  }
  rmSync(directory, { recursive: true, force: true });
}
