import { execFileSync, execSync } from "node:child_process";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "../..");
let defaultPython: string | undefined;

export function runPython(args: string[]): Buffer {
  // uv pode ser um .bat no Windows. Só a resolução fixa usa shell. Os dados vão por argv.
  const python = process.env.TOMORROW_PATH_E2E_PYTHON || (defaultPython ??=
    execSync('uv run python -c "import sys; print(sys.executable)"', { cwd: root, encoding: "utf8", windowsHide: true }).trim());
  return execFileSync(python, args, { cwd: root, windowsHide: true });
}

export function generateDriveWealthPdf(target: string) {
  runPython(["-c", "from pathlib import Path; import sys; from tests.fixtures.pdf.gerador import gerar_pdf; from tests.test_drivewealth_pdf import TEXT; gerar_pdf(TEXT.splitlines(), Path(sys.argv[1]))", target]);
}
