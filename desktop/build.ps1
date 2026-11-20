param(
    [string]$ReadingRepo,
    [string]$GamingRepo,
    [string]$OutputDir,
    [string]$PythonHome
)
$ErrorActionPreference = "Stop"
$arguments = @()
if ($ReadingRepo) { $arguments += @("--reading-repo", $ReadingRepo) }
if ($GamingRepo) { $arguments += @("--gaming-repo", $GamingRepo) }
if ($OutputDir) { $arguments += @("--output", $OutputDir) }
if ($PythonHome) { $arguments += @("--python-home", $PythonHome) }
python (Join-Path $PSScriptRoot "build_family.py") @arguments
exit $LASTEXITCODE
