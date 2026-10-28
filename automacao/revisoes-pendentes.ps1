param([switch]$Manual, [string]$DatabasePath)

$ErrorActionPreference = 'Stop'
# O controlador Python compartilha a regra pura, a trava e o runner com o botão do app.
# O Claude recebe stdin fechado, prazo de cinco minutos e pasta isolada do repositório.
if (Test-Path Env:ANTHROPIC_API_KEY) { exit 1 }
if ($DatabasePath) { $env:TOMORROW_PATH_APP_DB_PATH = $DatabasePath }
$repoRoot = Split-Path -Parent $PSScriptRoot
$python = Join-Path $repoRoot '.venv/Scripts/python.exe'
if (-not (Test-Path -LiteralPath $python)) { exit 1 }
Push-Location $repoRoot
try {
    if ($Manual) { & $python -m app.services.reviews.inbox --manual }
    else { & $python -m app.services.reviews.inbox }
    exit $LASTEXITCODE
}
finally { Pop-Location }
