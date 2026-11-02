$ErrorActionPreference = 'Stop'
$env:TEMP = 'X:/dev-tmp/tomorrow-path/A-1'
$env:TMP = 'X:/dev-tmp/tomorrow-path/A-1'
$env:PYTEST_ADDOPTS = '--basetemp=X:/dev-tmp/tomorrow-path/A-1/pytest -p no:cacheprovider'
$env:PLAYWRIGHT_OUTPUT_DIR = 'X:/dev-tmp/tomorrow-path/A-1/playwright'
$env:MYPY_CACHE_DIR = 'X:/dev-tmp/tomorrow-path/A-1/mypy'
$env:RUFF_CACHE_DIR = 'X:/dev-tmp/tomorrow-path/A-1/ruff'
$env:PYTHONDONTWRITEBYTECODE = '1'
$env:PYTHONUTF8 = '1'
$env:VIRTUAL_ENV = $null
$env:TOMORROW_PATH_E2E_PORT = '8814'
$env:VITEST_MAX_WORKERS = '2'
function npx { & npx.cmd @args '--output=X:/dev-tmp/tomorrow-path/A-1/playwright' }
try {
    & ./scripts/check.ps1 *> 'X:/dev-tmp/tomorrow-path/A-1/r3-gate.log'
    $gateCode = $LASTEXITCODE
    Get-Content -LiteralPath 'X:/dev-tmp/tomorrow-path/A-1/r3-gate.log' -Tail 28
    exit $gateCode
}
finally { Remove-Item Function:npx -ErrorAction SilentlyContinue }
