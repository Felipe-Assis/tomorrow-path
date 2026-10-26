# Origem: gaming-room@07eab5c, scripts/check.ps1, 2026-10-26; gate de 12 etapas (a 12 entrou na 0.3) e resumo fixo.
param([switch]$SemE2E, [switch]$SoDocs)

$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false)
$env:PYTHONUTF8 = '1'
Remove-Item Env:VIRTUAL_ENV -ErrorAction SilentlyContinue
Remove-Item Env:NO_COLOR -ErrorAction SilentlyContinue
if (-not $env:VITEST_MAX_WORKERS) { $env:VITEST_MAX_WORKERS = '2' }

$repoRoot = Split-Path -Parent $PSScriptRoot
$frontendDir = Join-Path $repoRoot 'frontend'
New-Item -ItemType Directory -Force (Join-Path $repoRoot 'tmp') | Out-Null
$steps = @(
    @{ Name = 'varredura de segredos'; Dir = $repoRoot; Command = { uv run python scripts/scan_secrets.py } },
    @{ Name = 'privacidade das fixtures'; Dir = $repoRoot; Command = { uv run pytest -m privacidade -q } },
    @{ Name = 'ruff check'; Dir = $repoRoot; Command = { uv run ruff check } },
    @{ Name = 'ruff format --check'; Dir = $repoRoot; Command = { uv run ruff format --check } },
    @{ Name = 'mypy'; Dir = $repoRoot; Command = { uv run mypy app core scripts } },
    @{ Name = 'pytest'; Dir = $repoRoot; Command = { uv run pytest -m 'not privacidade' -q } },
    @{ Name = 'contrato da API'; Dir = $frontendDir; Command = {
        uv run python ../scripts/gen_openapi.py --check
        if ($LASTEXITCODE -eq 0) { npm run check:api }
    } },
    @{ Name = 'oxlint'; Dir = $frontendDir; Command = { npm run lint } },
    @{ Name = 'build'; Dir = $frontendDir; Command = { npm run build } },
    @{ Name = 'vitest'; Dir = $frontendDir; Command = { npm test } },
    @{ Name = 'e2e desktop'; Dir = $frontendDir; Command = { npx --no-install playwright test --project=desktop } },
    @{ Name = 'e2e celular'; Dir = $frontendDir; Command = { npx --no-install playwright test --project=celular } }
)
if ($SoDocs) { $steps = @($steps[0..1]) }
elseif ($SemE2E) { $steps = @($steps[0..9]) }

Push-Location $repoRoot
try {
    $head = git rev-parse --short HEAD
    $branch = git branch --show-current
    $clean = if (@(git status --porcelain).Count -eq 0) { 'sim' } else { 'não' }
    $stamp = [DateTime]::UtcNow.ToString('yyyy-MM-dd HH:mm')
    $results = @($steps | ForEach-Object { [pscustomobject]@{ Name = $_.Name; Result = 'não rodou'; Seconds = 0; Last = '' } })
    $failed = $null
    $exitCode = 0
    for ($i = 0; $i -lt $steps.Count; $i++) {
        $step = $steps[$i]
        Write-Host "`n==> Etapa $($i + 1): $($step.Name)"
        $watch = [Diagnostics.Stopwatch]::StartNew()
        $lines = [Collections.Generic.List[string]]::new()
        Push-Location $step.Dir
        try {
            # stderr de ferramentas nativas não é uma exceção do PowerShell; vale o exit code.
            $ErrorActionPreference = 'Continue'
            $global:LASTEXITCODE = 0
            & $step.Command 2>&1 | ForEach-Object {
                $line = "$_"
                $lines.Add($line)
                Write-Host $line
            }
            $code = $LASTEXITCODE
        }
        catch { $code = 1; $lines.Add('Não foi possível executar a ferramenta.'); Write-Host $lines[-1] }
        finally { $ErrorActionPreference = 'Stop'; Pop-Location; $watch.Stop() }
        $results[$i].Seconds = [Math]::Round($watch.Elapsed.TotalSeconds, 1)
        $nonempty = @($lines | Where-Object { $_.Trim().Length -gt 0 })
        if ($nonempty.Count -gt 0) { $results[$i].Last = $nonempty[-1] }
        if ($code -ne 0) {
            $results[$i].Result = "FALHOU (código $code)"
            $failed = $step.Name
            $exitCode = $code
            break
        }
        $results[$i].Result = 'ok'
    }
    Write-Host "`n==> Resumo do gate — TomorrowPath"
    Write-Host "HEAD $head · branch $branch · árvore limpa: $clean · $stamp UTC"
    Write-Host 'etapa                      resultado             tempo   última linha da ferramenta'
    foreach ($result in $results) {
        Write-Host ('{0,-26} {1,-21} {2,5} s {3}' -f $result.Name, $result.Result, $result.Seconds, $result.Last)
    }
    if ($failed) { Write-Host "Falhou em '$failed'." } else { Write-Host 'Tudo verde.' }
}
finally { Pop-Location }
exit $exitCode
