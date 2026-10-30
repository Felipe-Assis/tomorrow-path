# Monta desktop/build/{python,app}: Python 3.12 portátil, dependências do uv.lock, código e frontend.
# O instalador (npm run dist) empacota essas duas pastas em resources/. Rode a partir de qualquer pasta.
$ErrorActionPreference = "Stop"
$env:VIRTUAL_ENV = $null
$desktop = $PSScriptRoot
$repo = Split-Path $desktop -Parent
$build = Join-Path $desktop "build"
$pyHome = Join-Path $build "python"
$appHome = Join-Path $build "app"

Write-Host "==> Frontend"
Push-Location (Join-Path $repo "frontend")
npm run build
if ($LASTEXITCODE -ne 0) { throw "npm run build falhou" }
Pop-Location

Write-Host "==> Python portátil"
$env:UV_PYTHON_INSTALL_DIR = Join-Path $build "uvpython"
uv python install 3.12
if ($LASTEXITCODE -ne 0) { throw "uv python install falhou" }
$src = Get-ChildItem (Join-Path $build "uvpython") -Directory | Where-Object Name -like "cpython-3.12*" | Select-Object -First 1
if (-not $src) { throw "Python 3.12 gerenciado pelo uv não encontrado" }
if (Test-Path $pyHome) { cmd /c rd /s /q "$pyHome" }
Copy-Item $src.FullName $pyHome -Recurse

Write-Host "==> Dependências do uv.lock"
$reqs = Join-Path $build "requirements.txt"
Push-Location $repo
uv export --frozen --no-dev --no-emit-project -o $reqs
if ($LASTEXITCODE -ne 0) { throw "uv export falhou" }
Pop-Location
uv pip install --python (Join-Path $pyHome "python.exe") --break-system-packages --no-cache --require-hashes -r $reqs
if ($LASTEXITCODE -ne 0) { throw "uv pip install falhou" }

Write-Host "==> Código do app"
if (Test-Path $appHome) { cmd /c rd /s /q "$appHome" }
New-Item -ItemType Directory $appHome | Out-Null
foreach ($item in "app", "core", "mcp_server") {
    Copy-Item (Join-Path $repo $item) (Join-Path $appHome $item) -Recurse
}
# scripts/ entra só com o que o app importa: app/routers/backups.py importa scripts.backup.
New-Item -ItemType Directory (Join-Path $appHome "scripts") | Out-Null
foreach ($file in "__init__.py", "backup.py") {
    Copy-Item (Join-Path $repo "scripts\$file") (Join-Path $appHome "scripts\$file")
}
Copy-Item (Join-Path $repo "run.py") $appHome
New-Item -ItemType Directory (Join-Path $appHome "frontend") | Out-Null
Copy-Item (Join-Path $repo "frontend\dist") (Join-Path $appHome "frontend\dist") -Recurse
Get-ChildItem $appHome -Recurse -Directory -Filter "__pycache__" | ForEach-Object { cmd /c rd /s /q $_.FullName }

Write-Host "==> Pronto: $build"
