$ErrorActionPreference = 'Continue'
$env:TEMP = 'X:/dev-tmp/tomorrow-path/A-1'
$env:TMP = 'X:/dev-tmp/tomorrow-path/A-1'
$env:PYTEST_ADDOPTS = '--basetemp=X:/dev-tmp/tomorrow-path/A-1/pytest -p no:cacheprovider'
$env:PYTHONDONTWRITEBYTECODE = '1'
$env:PYTHONUTF8 = '1'
$env:VIRTUAL_ENV = $null
$env:TOMORROW_PATH_E2E_PORT = '8814'
$env:VITEST_MAX_WORKERS = '2'
Push-Location 'C:/Users/Felipe/Documents/GitHub/tomorrow-path-wp/A-1-ia-openai/frontend'
try {
    $env:PLAYWRIGHT_OUTPUT_DIR = 'X:/dev-tmp/tomorrow-path/A-1/playwright-desktop'
    & npx.cmd --no-install playwright test --project=desktop --output=X:/dev-tmp/tomorrow-path/A-1/playwright-desktop 2>&1 | ForEach-Object { "$_" | Add-Content -LiteralPath 'X:/dev-tmp/tomorrow-path/A-1/r3-e2e-desktop.log' -Encoding utf8 }
    $desktopCode = $LASTEXITCODE
    Get-Content -LiteralPath 'X:/dev-tmp/tomorrow-path/A-1/r3-e2e-desktop.log' -Tail 12
    $env:PLAYWRIGHT_OUTPUT_DIR = 'X:/dev-tmp/tomorrow-path/A-1/playwright-celular'
    & npx.cmd --no-install playwright test --project=celular --output=X:/dev-tmp/tomorrow-path/A-1/playwright-celular 2>&1 | ForEach-Object { "$_" | Add-Content -LiteralPath 'X:/dev-tmp/tomorrow-path/A-1/r3-e2e-celular.log' -Encoding utf8 }
    $mobileCode = $LASTEXITCODE
    Get-Content -LiteralPath 'X:/dev-tmp/tomorrow-path/A-1/r3-e2e-celular.log' -Tail 12
    if ($desktopCode -ne 0) { exit $desktopCode }
    exit $mobileCode
}
finally { Pop-Location }
