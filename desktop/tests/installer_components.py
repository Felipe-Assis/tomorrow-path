"""Run the installer component macros with a disposable directory and Start menu."""

import argparse
import configparser
import json
import os
import shutil
import subprocess
import tempfile
import time
import uuid
import zipfile
import zlib
from pathlib import Path

DESKTOP = Path(__file__).resolve().parents[1]


def click_installer(executable, dest, label):
    """Exercise the real Windows controls on a separate, invisible Win32 desktop."""
    import pywintypes
    import win32con
    import win32event
    import win32gui
    import win32process
    import win32service

    name = "TomorrowPath-QA-" + uuid.uuid4().hex
    desktop = win32service.CreateDesktop(name, 0, win32con.GENERIC_ALL, None)
    startup = win32process.STARTUPINFO()
    startup.lpDesktop = name
    try:
        process, thread, pid, _ = win32process.CreateProcess(
            str(executable),
            f'"{executable}" /D={dest}',
            None,
            None,
            False,
            0,
            None,
            str(executable.parent),
            startup,
        )
        try:
            until = time.monotonic() + 15
            while time.monotonic() < until:
                try:
                    windows = desktop.EnumDesktopWindows()
                except pywintypes.error as error:
                    if error.winerror:
                        raise
                    windows = []
                for window in windows:
                    if win32process.GetWindowThreadProcessId(window)[1] != pid:
                        continue
                    buttons = {}

                    def collect(child, target):
                        target[win32gui.GetWindowText(child)] = child
                        return True

                    win32gui.EnumChildWindows(window, collect, buttons)
                    if label not in buttons:
                        continue
                    if label == "Atualizar os aplicativos instalados":
                        assert win32gui.SendMessage(buttons[label], win32con.BM_GETCHECK, 0, 0) == 1
                    win32gui.SendMessage(buttons[label], win32con.BM_CLICK, 0, 0)
                    assert win32gui.SendMessage(buttons[label], win32con.BM_GETCHECK, 0, 0) == 1
                    win32gui.PostMessage(win32gui.GetDlgItem(window, 1), win32con.BM_CLICK, 0, 0)
                    if win32event.WaitForSingleObject(process, 180000) != 0:
                        raise TimeoutError("Installer did not finish")
                    assert win32process.GetExitCodeProcess(process) == 0
                    return
                time.sleep(0.05)
            raise TimeoutError(f"Missing installer choice: {label}")
        finally:
            if win32process.GetExitCodeProcess(process) == 259:
                win32process.TerminateProcess(process, 1)
                win32event.WaitForSingleObject(process, 3000)
            thread.Close()
            process.Close()
    finally:
        desktop.CloseDesktop()


def verify_installed(stage, dest, selected):
    scripts = r"""
    $shell = New-Object -ComObject WScript.Shell
    Get-ChildItem -LiteralPath (Join-Path $env:FAMILY_CASE 'menu') -Filter *.lnk | ForEach-Object {
        $link = $shell.CreateShortcut($_.FullName)
        [pscustomobject]@{target=$link.TargetPath;args=$link.Arguments;icon=$link.IconLocation}
    } | ConvertTo-Json -Compress
    """
    result = subprocess.check_output(
        ["powershell.exe", "-NoProfile", "-Command", scripts],
        env=dict(os.environ, FAMILY_CASE=str(dest)),
        text=True,
    )
    links = json.loads(result)
    if not isinstance(links, list):
        links = [links]
    assert {link["args"] for link in links} == {"--product=" + id for id in selected}
    for link in links:
        id = link["args"].removeprefix("--product=")
        assert Path(link["target"]) == dest / "TomorrowPath.exe"
        assert Path(link["icon"].rsplit(",", 1)[0]) == dest / "resources/icons" / (id + ".ico")
    for id in selected:
        directory = dest / "resources"
        if id != "hub":
            directory /= id
        with zipfile.ZipFile(stage / (id + ".zip")) as archive:
            for info in archive.infolist():
                file = directory / info.filename
                crc = 0
                with file.open("rb") as stream:
                    for data in iter(lambda: stream.read(1024 * 1024), b""):
                        crc = zlib.crc32(data, crc)
                assert crc == info.CRC and file.stat().st_size == info.file_size, info.filename
        # Each environment exercises a native dependency it actually ships.
        native = "psutil" if id == "gaming" else "win32api"
        subprocess.run(
            [
                directory / "python/python.exe",
                "-I",
                "-B",
                "-c",
                "import fastapi, uvicorn, " + native,
            ],
            check=True,
        )
    print(
        f"{dest.name}: NSIS extracted all files, Python imports and shortcut targets passed.",
        flush=True,
    )


def run(root, makensis, plugins, release=None, sevenzip=None, interactive=False):
    stage = Path(root)
    os.environ.update(FAMILY_PAYLOADS=str(stage), TEMP=str(stage), TMP=str(stage))
    if release:
        manifest = json.loads((release / "release.json").read_text(encoding="utf-8"))
        setup = release / manifest["installer"]["file"]
        subprocess.run(
            [
                sevenzip,
                "e",
                "-y",
                "-bso0",
                "-o" + str(stage),
                setup,
                *["$PLUGINSDIR\\" + id + ".zip" for id in ("hub", "reading", "gaming")],
            ],
            check=True,
        )
    else:
        for name in ("reading", "gaming", "hub"):
            with zipfile.ZipFile(stage / f"{name}.zip", "w", zipfile.ZIP_DEFLATED) as payload:
                payload.writestr("app/run.py", name)
    script = r"""
Unicode true
RequestExecutionLevel user
Name "Family test"
OutFile "family-test.exe"
AutoCloseWindow true
SetCompress off
!include MUI2.nsh
!addplugindir /x86-unicode "@PLUGINS@"
!define FAMILY_MENU "$INSTDIR\menu"
Var perUserInstallationFolder
!include "@INCLUDE@"
!insertmacro customPageAfterChangeDir
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_LANGUAGE "English"
!insertmacro customHeader
Function .onInit
  StrCpy $perUserInstallationFolder "$INSTDIR"
  !insertmacro customInit
FunctionEnd
Section
  InitPluginsDir
  SetOutPath "$INSTDIR"
  # Simulate the old uninstaller removing the previous product files after familyInit.
  Delete "$INSTDIR\resources\app\run.py"
  Delete "$INSTDIR\resources\reading\app\run.py"
  Delete "$INSTDIR\resources\gaming\app\run.py"
  Delete "$INSTDIR\menu\*.lnk"
  Delete "$INSTDIR\products.ini"
  !insertmacro customInstall
SectionEnd
"""
    (stage / "test.nsi").write_text(
        script.replace("@INCLUDE@", str(DESKTOP / "family.nsh")).replace("@PLUGINS@", str(plugins)),
        encoding="utf-8-sig",
    )
    subprocess.run([makensis, "/V2", "test.nsi"], cwd=stage, check=True)

    def install(target, choice, expected):
        dest = stage / "apps with spaces" / target
        dest.mkdir(parents=True, exist_ok=True)
        if release:
            portable = release / "win-unpacked"
            shutil.copyfile(portable / "TomorrowPath.exe", dest / "TomorrowPath.exe")
            shutil.copytree(portable / "resources/icons", dest / "resources/icons")
        else:
            (dest / "TomorrowPath.exe").touch()
        args = [stage / "family-test.exe", "/S"]
        if choice:
            args.append("/PRODUCTS=" + choice)
        # NSIS requires an unquoted /D= as the last token, including paths with spaces.
        command = subprocess.list2cmdline(args) + " /D=" + str(dest)
        if interactive:
            labels = {
                None: "Atualizar os aplicativos instalados",
                "reading": "Reading Room",
                "gaming": "Gaming Room",
                "rooms": "Reading Room e Gaming Room",
                "full": "TomorrowPath completo (inclui as duas salas)",
            }
            click_installer(stage / "family-test.exe", dest, labels[choice])
        else:
            subprocess.run(command, check=True, timeout=180)
        for name, label, relative in (
            ("hub", "TomorrowPath", ""),
            ("reading", "Reading Room", "reading"),
            ("gaming", "Gaming Room", "gaming"),
        ):
            present = name in expected
            assert (dest / "resources" / relative / "app/run.py").exists() == present, (
                target,
                name,
            )
            assert (dest / "menu" / f"{label}.lnk").exists() == present, (target, label)
        selection = configparser.ConfigParser()
        with (dest / "products.ini").open(encoding="ascii") as ini:
            selection.read_file(ini)
        mask = {"reading": 1, "gaming": 2, "hub": 4}
        assert selection.getint("family", "selection") == sum(mask[name] for name in expected)
        assert len(list(dest.rglob("TomorrowPath.exe"))) == 1
        if release:
            verify_installed(stage, dest, expected)

    if release:
        install("reading", "reading", ["reading"])
        install("full", "full", ["hub", "reading", "gaming"])
        return
    for name, selected in (
        ("reading", ["reading"]),
        ("gaming", ["gaming"]),
        ("rooms", ["reading", "gaming"]),
        ("full", ["reading", "gaming", "hub"]),
    ):
        install(name, name, selected)
        install(name, None, selected)
    install("reading", "gaming", ["reading", "gaming"])
    legacy = stage / "apps with spaces/legacy/resources/app"
    legacy.mkdir(parents=True)
    (legacy / "run.py").touch()
    install("legacy", None, ["hub"])
    install("legacy", "full", ["hub", "reading", "gaming"])
    print("Four selections, repeat, additive upgrade and legacy migration passed.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("makensis", type=Path)
    parser.add_argument("plugins", type=Path)
    parser.add_argument("--release", type=Path)
    parser.add_argument(
        "--interactive", action="store_true", help="Use Win32 controls (requires pywin32)"
    )
    parser.add_argument(
        "--sevenzip", default=str(Path(os.environ["ProgramFiles"]) / "7-Zip/7z.exe")
    )
    args = parser.parse_args()
    with tempfile.TemporaryDirectory(
        prefix="family-spike-", dir="X:/dev-tmp/tomorrow-path"
    ) as root:
        run(root, args.makensis, args.plugins, args.release, args.sevenzip, args.interactive)
