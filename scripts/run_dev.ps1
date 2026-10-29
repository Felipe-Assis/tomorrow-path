# Origem: gaming-room@07eab5c, scripts/run_dev.ps1, 2026-10-26; portas locais e janelas ocultas.
<#
.SYNOPSIS
  Sobe o TomorrowPath em modo dev: backend FastAPI e servidor Vite lado a lado, com reload nos dois.

.DESCRIPTION
  Backend em http://127.0.0.1:8792 (`uv run python run.py --reload`), entrada do Serve em
  http://127.0.0.1:8794 (TOMORROW_PATH_MOBILE_PORT) e Vite em
  http://127.0.0.1:5175 (proxy de /api para o backend), com strictPort.
  Ctrl+C encerra os dois, junto com os processos filhos (o node.exe que o npm cria). Só mata a
  árvore dos processos que o próprio script iniciou; outro Vite na 5175 não é tocado.

.EXAMPLE
  .\scripts\run_dev.ps1
#>

$ErrorActionPreference = "Stop"

# O ambiente do usuário pode herdar um VIRTUAL_ENV de outro projeto; o uv avisa a cada comando.
Remove-Item Env:VIRTUAL_ENV -ErrorAction SilentlyContinue

$repoRoot = Split-Path -Parent $PSScriptRoot
$venvPython = Join-Path $repoRoot ".venv\Scripts\python.exe"
$frontendDir = Join-Path $repoRoot "frontend"

if (-not (Test-Path $venvPython)) {
    Write-Host "Backend sem .venv em: $venvPython" -ForegroundColor Red
    Write-Host "Primeiro uso:  uv sync" -ForegroundColor Yellow
    exit 1
}
if (-not (Test-Path (Join-Path $frontendDir "node_modules"))) {
    Write-Host "frontend\node_modules não encontrado." -ForegroundColor Red
    Write-Host "Primeiro uso:  cd frontend ; npm ci" -ForegroundColor Yellow
    exit 1
}

# Descendentes dos processos que ESTE script subiu, por PID -> hora de criação. Se o pai morre,
# o Windows não reparenta os filhos e a árvore se perde; por isso o registro é feito enquanto
# todos estão vivos. A hora de criação evita matar um processo alheio que reaproveitou o PID.
$tracked = @{}

function Update-Tracked {
    param([int[]]$RootIds)
    $all = @(Get-CimInstance Win32_Process)
    $frontier = @($RootIds)
    while ($frontier.Count -gt 0) {
        $children = @($all | Where-Object { $_.ParentProcessId -in $frontier })
        foreach ($child in $children) { $tracked[[int]$child.ProcessId] = $child.CreationDate }
        $frontier = @($children | ForEach-Object { [int]$_.ProcessId })
    }
}

function Stop-Tracked {
    $all = @(Get-CimInstance Win32_Process)
    foreach ($entry in $tracked.GetEnumerator()) {
        $alive = $all | Where-Object { $_.ProcessId -eq $entry.Key -and $_.CreationDate -eq $entry.Value }
        if ($alive) { Stop-Process -Id $entry.Key -Force -ErrorAction SilentlyContinue }
    }
}

$mobilePort = if ($env:TOMORROW_PATH_MOBILE_PORT) { [int]$env:TOMORROW_PATH_MOBILE_PORT } else { 8794 }
foreach ($port in @(8792, $mobilePort, 5175)) {
    if (Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue) {
        throw "Porta $port ocupada. Nenhum processo foi encerrado."
    }
}

$backend = $null
$frontend = $null

try {
    Write-Host "Backend  -> http://127.0.0.1:8792  (API em /api; serve frontend/dist se já existir)" -ForegroundColor Cyan
    Write-Host "Serve    -> http://127.0.0.1:$mobilePort  (entrada restrita do celular)" -ForegroundColor Cyan
    # Python do .venv direto (sem `uv run`), assim o PID guardado é o do próprio processo.
    $backend = Start-Process -FilePath $venvPython -ArgumentList "run.py", "--reload" `
        -WorkingDirectory $repoRoot -WindowStyle Hidden -PassThru

    Write-Host "Frontend -> http://127.0.0.1:5175  (Vite, proxy de /api para 8792)" -ForegroundColor Cyan
    # Via cmd.exe /c: o npm é npm.cmd no Windows e o Start-Process -WindowStyle Hidden não o executa direto.
    $frontend = Start-Process -FilePath "cmd.exe" -ArgumentList "/c", "npm run dev" `
        -WorkingDirectory $frontendDir -WindowStyle Hidden -PassThru

    Write-Host ""
    Write-Host "Os dois estão no ar. Ctrl+C para encerrar." -ForegroundColor Green
    Write-Host ""

    while ($true) {
        Start-Sleep -Seconds 1
        Update-Tracked @($backend.Id, $frontend.Id)
        if ($backend.HasExited) {
            Write-Host "O backend terminou sozinho (código $($backend.ExitCode))." -ForegroundColor Red
            break
        }
        if ($frontend.HasExited) {
            Write-Host "O frontend terminou sozinho (código $($frontend.ExitCode))." -ForegroundColor Red
            break
        }
    }
}
finally {
    Write-Host ""
    Write-Host "Encerrando os servidores..." -ForegroundColor Cyan
    $roots = @($backend, $frontend) | Where-Object { $null -ne $_ } | ForEach-Object { $_.Id }
    if ($roots.Count -gt 0) { Update-Tracked $roots }
    foreach ($proc in @($backend, $frontend)) {
        if ($null -ne $proc -and -not $proc.HasExited) {
            # /T mata a árvore toda (ex.: o node.exe sob o npm.cmd), não só o PID de cima.
            try {
                Start-Process -FilePath "taskkill.exe" -ArgumentList "/PID", $proc.Id, "/T", "/F" `
                    -WindowStyle Hidden -Wait -ErrorAction SilentlyContinue | Out-Null
            }
            catch {}
        }
    }
    # Filhos que ficaram órfãos porque o pai já tinha saído (ex.: o worker do uvicorn --reload).
    Stop-Tracked
    Write-Host "Encerrado." -ForegroundColor Cyan
}
