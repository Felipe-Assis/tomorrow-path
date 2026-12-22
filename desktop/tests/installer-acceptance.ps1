# Run in a fresh disposable Windows account or VM with network disconnected.
# The profile and its product data belong to this test. Pass the 0.1.0 installer to test migration.
param(
    [Parameter(Mandatory)][string]$Installer,
    [Parameter(Mandatory)][switch]$DisposableProfile,
    [string]$LegacyInstaller,
    # Rooms pinned in rooms.lock.json besides Reading and Gaming; the installer refuses any other.
    [ValidateSet('watch','social','content','finance')]
    [string[]]$ExtraRooms = @('watch','social','content','finance'),
    [string]$TestRoot = 'X:\dev-tmp\tomorrow-path'
)
$ErrorActionPreference = 'Stop'
if (!$DisposableProfile) { throw 'Use a fresh disposable profile.' }
$setup = (Resolve-Path -LiteralPath $Installer).Path
$menu = [Environment]::GetFolderPath('Programs')
$products = [ordered]@{hub='TomorrowPath'; reading='Reading Room'; gaming='Gaming Room';
    watch='Watch Room'; social='Social Room'; content='Content Room'; finance='Finance Room'}
$folders = @{hub='TomorrowPath'; reading='ReadingRoom'; gaming='GamingRoom';
    watch='WatchRoom'; social='SocialRoom'; content='ContentRoom'; finance='FinanceRoom'}
foreach ($id in $products.Keys) {
    if ((Test-Path (Join-Path $menu ($products[$id]+'.lnk'))) -or
        (Test-Path (Join-Path $env:LOCALAPPDATA $folders[$id]))) {
        throw "Existing product data or shortcut for $id. Use a clean profile."
    }
}
$registry = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall'
if (Get-ChildItem $registry -ErrorAction SilentlyContinue | Get-ItemProperty | Where-Object DisplayName -like 'TomorrowPath*') {
    throw 'An installation is registered in this profile.'
}
$root = Join-Path (New-Item $TestRoot -ItemType Directory -Force).FullName ('family-acceptance-' + [guid]::NewGuid())
New-Item $root -ItemType Directory | Out-Null
$install = Join-Path $root 'Apps with spaces\TomorrowPath'
$profileRoot = Join-Path $root 'Synthetic profile'
New-Item $profileRoot -ItemType Directory | Out-Null
$nativeRoom = Join-Path $env:LOCALAPPDATA $folders.reading
$nativeSentinel = Join-Path $nativeRoom 'installer-acceptance.txt'
$env:TOMORROW_PATH_FRESH_PROFILE = '1'
$env:PYTHON_KEYRING_BACKEND = 'keyring.backends.null.Keyring'
$env:GAMING_ROOM_SCHEDULER_ENABLED = 'false'
$env:GAMING_ROOM_TRACKER_ENABLED = 'false'
$shell = New-Object -ComObject WScript.Shell

function Invoke-Exe($File, $Arguments) {
    $p = Start-Process -FilePath $File -ArgumentList $Arguments -PassThru
    if (!$p.WaitForExit(180000)) { throw "Timeout running $File" }
    if ($p.ExitCode -ne 0) { throw "$File failed ($($p.ExitCode))." }
}
function Install-Selection($Choice) {
    $options='/S /currentuser'
    if ($Choice) { $options += " /PRODUCTS=$Choice" }
    Invoke-Exe $setup "$options /D=$install"
}
function Remove-Installation {
    $uninstall = Join-Path $install 'Uninstall TomorrowPath.exe'
    if (Test-Path -LiteralPath $uninstall) {
        Invoke-Exe $uninstall "/S /currentuser _?=$install"
        # _?= prevents the uninstall process from moving itself to TEMP; its executable can remain.
        if (Test-Path -LiteralPath $uninstall) { Remove-Item -LiteralPath $uninstall }
    }
    foreach ($name in $products.Values) {
        if (Test-Path -LiteralPath (Join-Path $menu "$name.lnk")) { throw "Shortcut survived uninstall: $name" }
    }
    if (Test-Path -LiteralPath (Join-Path $install 'TomorrowPath.exe')) { throw 'Shell survived uninstall.' }
}
function Test-Selection([string[]]$Expected) {
    foreach ($id in $products.Keys) {
        $wanted = $Expected -contains $id
        $resource = Join-Path $install 'resources'
        if ($id -ne 'hub') { $resource = Join-Path $resource $id }
        foreach ($required in 'app\run.py','python\python.exe') {
            if ((Test-Path (Join-Path $resource $required)) -ne $wanted) { throw "Wrong payload: $id $required" }
        }
        $shortcut = Join-Path $menu ($products[$id]+'.lnk')
        if ((Test-Path $shortcut) -ne $wanted) { throw "Wrong shortcut set: $id" }
        if (!$wanted) { continue }
        $link = $shell.CreateShortcut($shortcut)
        if (($link.TargetPath -ne (Join-Path $install 'TomorrowPath.exe')) -or ($link.Arguments -ne "--product=$id")) {
            throw "Wrong target in $shortcut"
        }
        $report = Join-Path $root "$id-smoke.json"
        if (Test-Path $report) { Remove-Item -LiteralPath $report }
        # ShellExecute follows the installed .lnk and appends the smoke report argument.
        $localBefore = $env:LOCALAPPDATA
        $roamingBefore = $env:APPDATA
        try {
            $env:LOCALAPPDATA = $profileRoot
            $env:APPDATA = $profileRoot
            $shell.Run(('"{0}" "--user-data-dir={1}\electron" --smoke "{2}"' -f $shortcut,$profileRoot,$report), 1, $false) | Out-Null
        } finally {
            $env:LOCALAPPDATA = $localBefore
            $env:APPDATA = $roamingBefore
        }
        $deadline = (Get-Date).AddSeconds(90)
        while (!(Test-Path $report) -and (Get-Date) -lt $deadline) { Start-Sleep -Milliseconds 250 }
        $result = Get-Content -Raw $report | ConvertFrom-Json
        if ($result.error -or $result.backend -ne 'started' -or !$result.rendered -or !$result.portsFreedOnQuit) { throw "Launch failed for $id ($result)" }
    }
}
try {
    $cases = @('reading','gaming','rooms','full') + $ExtraRooms
    if ($ExtraRooms) { $cases += "hub,$($ExtraRooms[0])" }
    foreach ($case in $cases + 'all') {
        $expected = switch ($case) {
            'rooms' { 'reading','gaming' }
            'full' { 'hub','reading','gaming' }
            'all' { @('hub','reading','gaming') + $ExtraRooms }
            default { $case -split ',' }
        }
        Install-Selection $case
        Test-Selection $expected
        if ($case -eq 'reading') {
            $sentinel = Join-Path (Join-Path $profileRoot $folders.reading) 'installer-acceptance.txt'
            'preserve' | Set-Content -LiteralPath $sentinel
            New-Item $nativeRoom -ItemType Directory | Out-Null
            'preserve' | Set-Content -LiteralPath $nativeSentinel
            Install-Selection 'gaming'
            Test-Selection @('reading','gaming')
            Install-Selection ''
            Test-Selection @('reading','gaming')
            foreach ($marker in $sentinel,$nativeSentinel) {
                if ((Get-Content -LiteralPath $marker) -ne 'preserve') { throw 'Update lost product data.' }
            }
        }
        Remove-Installation
        if ($case -eq 'reading' -and (!(Test-Path $sentinel) -or !(Test-Path $nativeSentinel))) {
            throw 'Uninstall lost product data.'
        }
    }
    if ($LegacyInstaller) {
        Invoke-Exe (Resolve-Path $LegacyInstaller).Path "/S /currentuser /D=$install"
        Install-Selection ''
        Test-Selection @('hub')
        Install-Selection 'full'
        Test-Selection @('hub','reading','gaming')
        Remove-Installation
    }
} finally {
    Remove-Installation
    if (Test-Path -LiteralPath $nativeSentinel) { Remove-Item -LiteralPath $nativeSentinel }
    if ((Test-Path -LiteralPath $nativeRoom) -and !(Get-ChildItem -LiteralPath $nativeRoom -Force)) {
        Remove-Item -LiteralPath $nativeRoom
    }
    $real = (Resolve-Path -LiteralPath $root).Path
    if ($real -ne $root -or (Get-ChildItem $real -Recurse -Force -Attributes ReparsePoint)) {
        throw "Inspect disposable test directory: $root"
    }
    Remove-Item -LiteralPath $real -Recurse -Force
}
