"""Run the installer component macros with a disposable directory and Start menu."""

import argparse
import configparser
import hashlib
import json
import os
import runpy
import shutil
import subprocess
import sys
import tempfile
import time
import uuid
import zipfile
import zlib
from pathlib import Path

DESKTOP = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(DESKTOP))
from build_family import (  # noqa: E402
    BASE_PRODUCTS,
    EXTRA_ROOMS,
    PORTABLE_MARKER,
    ROOM_ENTRY_FILES,
    room_payload_identity,
)

# Bits saved by installers already in use, Start menu names and payload folders.
PRODUCTS = {
    "hub": (4, "TomorrowPath", ""),
    "reading": (1, "Reading Room", "reading"),
    "gaming": (2, "Gaming Room", "gaming"),
    "watch": (8, "Watch Room", "watch"),
    "social": (16, "Social Room", "social"),
    "content": (32, "Content Room", "content"),
    "finance": (64, "Finance Room", "finance"),
}


def click_installer(executable, dest, existing, wanted, offered):
    """Exercise the real Windows controls on a separate, invisible Win32 desktop."""
    import pywintypes
    import win32con
    import win32event
    import win32gui
    import win32process
    import win32service

    def checked(button):
        return win32gui.SendMessage(button, win32con.BM_GETCHECK, 0, 0) == 1

    def choose(window, buttons):
        """Leave exactly the wanted products checked; return False until the page is ready."""
        labels = {
            id: PRODUCTS[id][1] + (" (instalado)" if id in existing else "") for id in offered
        }
        if not set(labels.values()) <= set(buttons):
            return False
        hidden = {title for _, title, _ in PRODUCTS.values()} & set(buttons)
        assert hidden <= set(labels.values()), hidden
        # A first installation starts with the three products of version 0.2.0.
        initial = set(existing) or set(BASE_PRODUCTS)
        for id, label in labels.items():
            button = buttons[label]
            assert checked(button) == (id in initial), (id, initial)
            assert win32gui.IsWindowEnabled(button) == (id not in existing), id
            if id not in existing and checked(button) != (id in wanted):
                win32gui.SendMessage(button, win32con.BM_CLICK, 0, 0)
            assert checked(button) == (id in existing or id in wanted), id
        return True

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

                    try:
                        win32gui.EnumChildWindows(window, collect, buttons)
                    except pywintypes.error:
                        continue
                    if not choose(window, buttons):
                        continue
                    win32gui.PostMessage(win32gui.GetDlgItem(window, 1), win32con.BM_CLICK, 0, 0)
                    if win32event.WaitForSingleObject(process, 180000) != 0:
                        raise TimeoutError("Installer did not finish")
                    assert win32process.GetExitCodeProcess(process) == 0
                    return
                time.sleep(0.05)
            raise TimeoutError("The product page did not open")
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
        native = {"hub": "win32api", "reading": "win32api", "gaming": "psutil"}.get(id, "sqlite3")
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


SCRIPT = r"""
Unicode true
RequestExecutionLevel user
Name "Family test"
OutFile "@NAME@.exe"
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
LangString uninstallFailed ${LANG_ENGLISH} "Uninstall failed"
!insertmacro customHeader
Function .onInit
  # The old uninstaller also drops the registry entry; only a copied shell writes it again.
  ReadEnvStr $0 FAMILY_UNREGISTERED
  ${If} $0 == ""
    StrCpy $perUserInstallationFolder "$INSTDIR"
  ${EndIf}
  !insertmacro customInit
FunctionEnd
Section
  InitPluginsDir
  SetOutPath "$INSTDIR"
  # Simulate the old uninstaller removing the previous product files after familyInit.
  @REMOVE@
  Delete "$INSTDIR\menu\*.lnk"
  Delete "$INSTDIR\products.ini"
  # Same order as electron-builder: result of the old uninstaller, shell, customInstall.
  ReadEnvStr $1 FAMILY_FAILS
  StrCpy $R0 0
  ${If} $1 == "uninstall"
    StrCpy $R0 1
  ${EndIf}
  ClearErrors
  !ifmacrodef customUnInstallCheck
    !insertmacro customUnInstallCheck
  !endif
  ${If} $1 == "shell"
    SetErrorLevel 1
    Quit
  ${EndIf}
  !insertmacro customInstall
  @SHELL@
SectionEnd
"""
# The macro of the real uninstaller, compiled apart because the test has no registry entry.
REMOVAL = r"""
Unicode true
RequestExecutionLevel user
Name "Family removal test"
OutFile "@NAME@.exe"
SilentInstall silent
!define BUILD_UNINSTALLER
!define FAMILY_MENU "$INSTDIR\menu"
!include "@INCLUDE@"
Section
  !insertmacro customUnInstall
SectionEnd
"""


def compile_script(stage, makensis, plugins, name, script, payloads, shell=None):
    remove = "\n  ".join(
        f'Delete "$INSTDIR\\resources\\{folder + chr(92) if folder else ""}app\\run.py"'
        for _, _, folder in PRODUCTS.values()
    )
    values = {
        "NAME": name,
        "INCLUDE": DESKTOP / "family.nsh",
        "PLUGINS": plugins,
        "REMOVE": remove,
        "SHELL": f'File "/oname=$PLUGINSDIR\\app-64.7z" "{shell}"' if shell else "",
    }
    for key, value in values.items():
        script = script.replace(f"@{key}@", str(value))
    (stage / f"{name}.nsi").write_text(script, encoding="utf-8-sig")
    # electron-builder also turns warnings into errors.
    subprocess.run(
        [makensis, "/V2", "/WX", f"{name}.nsi"],
        cwd=stage,
        check=True,
        env=dict(os.environ, FAMILY_PAYLOADS=str(payloads)),
    )
    return stage / f"{name}.exe"


def check_inspector(stage, makensis, plugins, sevenzip):
    """Run inspect-installer.py on a synthetic release with five installer products."""
    verify = runpy.run_path(str(DESKTOP / "tests/inspect-installer.py"))["verify"]
    products = (*BASE_PRODUCTS, "watch", "finance")
    release = stage / "release"
    unpacked = release / "win-unpacked"
    for name in (
        "TomorrowPath.exe",
        "resources/app.asar",
        "resources/import-room-data.py",
        *(f"resources/icons/{id}.ico" for id in products),
    ):
        (unpacked / name).parent.mkdir(parents=True, exist_ok=True)
        (unpacked / name).write_bytes(b"shell")
    shell = stage / "shell.7z"
    subprocess.run([sevenzip, "a", "-bso0", shell, "."], cwd=unpacked, check=True)
    payloads = stage / "release-payloads"
    payloads.mkdir()
    repository = stage / "repository"
    (repository / "desktop").mkdir(parents=True)
    lock = {id: {"repository": f"{id}-room", "commit": "a" * 40} for id in products[1:]}
    (repository / "desktop/rooms.lock.json").write_text(json.dumps(lock), encoding="utf-8")

    def git(*args):
        identity = ["-c", "user.name=Test", "-c", "user.email=test@example.invalid"]
        isolated = ["-c", "commit.gpgsign=false", "-c", f"core.hooksPath={stage / 'no-hooks'}"]
        command = ["git", *identity, *isolated, *args]
        return subprocess.check_output(command, cwd=repository, text=True).strip()

    git("init", "--quiet")
    git("add", ".")
    git("commit", "--quiet", "-m", "Synthetic pins")
    details = {}
    for id in products:
        directory = unpacked / "resources" / PRODUCTS[id][2]
        with zipfile.ZipFile(payloads / f"{id}.zip", "w") as payload:
            for name in ROOM_ENTRY_FILES:
                (directory / name).parent.mkdir(parents=True, exist_ok=True)
                (directory / name).write_text(id, encoding="utf-8")
                payload.write(directory / name, name)
        details[id] = {
            "commit": git("rev-parse", "HEAD") if id == "hub" else "a" * 40,
            "payloadBytes": (payloads / f"{id}.zip").stat().st_size,
        }
        if id in EXTRA_ROOMS:
            details[id].update(room_payload_identity(directory))
    marker = unpacked / "resources" / PORTABLE_MARKER
    marker.write_text("synthetic", encoding="utf-8")
    setup = compile_script(stage, makensis, plugins, "release-setup", SCRIPT, payloads, shell)
    shutil.move(setup, release / setup.name)
    manifest = {
        "installer": {
            "file": setup.name,
            "sha256": hashlib.sha256((release / setup.name).read_bytes()).hexdigest(),
        }
    }

    def inspect(listed, failure=None):
        text = json.dumps({**manifest, "products": listed})
        (release / "release.json").write_text(text, encoding="utf-8")
        with tempfile.TemporaryDirectory(dir=stage) as temporary:
            try:
                verify(release, sevenzip, temporary, repository)
            except RuntimeError as error:
                assert failure and failure in str(error), error
            else:
                assert not failure, failure

    inspect(details)
    inspect({id: details[id] for id in BASE_PRODUCTS}, "Wrong selectable payloads")
    inspect({**details, "finance": {**details["finance"], "sha256": "0" * 64}}, "portable sha256")
    marker.unlink()
    inspect(details, "profile marker")
    marker.write_text("synthetic", encoding="utf-8")
    # The pins are read from the release commit, whatever the working tree says now.
    (repository / "desktop/rooms.lock.json").write_text("{}", encoding="utf-8")
    inspect(details)
    inspect({**details, "watch": {**details["watch"], "commit": "b" * 40}}, "rooms.lock.json")
    inspect({**details, "hub": {**details["hub"], "commit": "HEAD"}}, "full commit SHA")
    size = (release / setup.name).stat().st_size
    with (release / setup.name).open("ab") as stream:
        stream.write(b"appended")
    inspect(details, "installer sha256")
    os.truncate(release / setup.name, size)
    asar = unpacked / "resources/app.asar"
    asar.write_bytes(b"SHELL")
    inspect(details, "resources/app.asar")
    asar.write_bytes(b"shell")
    (unpacked / "extra.dll").write_bytes(b"shell")
    inspect(details, "extra.dll")
    (unpacked / "extra.dll").unlink()
    inspect(details)
    page = unpacked / "resources/watch/app/frontend/dist/index.html"
    page.unlink()
    inspect(details, "Incomplete room payload watch")
    print("Inspector: five-product release passed; the tampered ones were refused.", flush=True)


def run(root, makensis, plugins, release=None, sevenzip=None, interactive=False):
    stage = Path(root)
    os.environ.update(TEMP=str(stage), TMP=str(stage))
    offered = tuple(PRODUCTS)
    if release:
        manifest = json.loads((release / "release.json").read_text(encoding="utf-8"))
        offered = tuple(manifest["products"])
        setup = release / manifest["installer"]["file"]
        subprocess.run(
            [
                sevenzip,
                "e",
                "-y",
                "-bso0",
                "-o" + str(stage),
                setup,
                *["$PLUGINSDIR\\" + id + ".zip" for id in offered],
            ],
            check=True,
        )
    else:
        for name in offered:
            with zipfile.ZipFile(stage / f"{name}.zip", "w", zipfile.ZIP_DEFLATED) as payload:
                payload.writestr("app/run.py", name)
    installer = compile_script(stage, makensis, plugins, "family-test", SCRIPT, stage)

    def snapshot(dest):
        return {file: file.read_bytes() for file in dest.rglob("*") if file.is_file()}

    def execute(executable, dest, choice=None, **environment):
        command = subprocess.list2cmdline([executable, "/S"])
        # PowerShell turns an unquoted comma into a space, so the option is passed as written.
        if choice is not None:
            command += " " + (choice if "/PRODUCTS" in choice else "/PRODUCTS=" + choice)
        # NSIS requires an unquoted /D= as the last token, including paths with spaces.
        command += " /D=" + str(dest)
        return subprocess.run(command, timeout=180, env={**os.environ, **environment}).returncode

    def check(dest, expected):
        for name, (_, label, folder) in PRODUCTS.items():
            present = name in expected
            assert (dest / "resources" / folder / "app/run.py").exists() == present, (dest, name)
            assert (dest / "menu" / f"{label}.lnk").exists() == present, (dest, label)
        selection = configparser.ConfigParser()
        with (dest / "products.ini").open(encoding="ascii") as ini:
            selection.read_file(ini)
        assert selection.getint("family", "selection") == sum(PRODUCTS[id][0] for id in expected)
        assert len(list(dest.rglob("TomorrowPath.exe"))) == 1

    def install(target, choice, expected):
        dest = stage / "apps with spaces" / target
        existing = [
            id
            for id, (_, _, folder) in PRODUCTS.items()
            if (dest / "resources" / folder / "app/run.py").exists()
        ]
        dest.mkdir(parents=True, exist_ok=True)
        if release:
            portable = release / "win-unpacked"
            shutil.copyfile(portable / "TomorrowPath.exe", dest / "TomorrowPath.exe")
            shutil.copytree(portable / "resources/icons", dest / "resources/icons")
        else:
            (dest / "TomorrowPath.exe").touch()
        if interactive:
            click_installer(installer, dest, existing, expected, offered)
        else:
            assert execute(installer, dest, choice) == 0, (target, choice)
        check(dest, expected)
        if release:
            verify_installed(stage, dest, expected)
        return dest

    def refuse(executable, dest, choice, code):
        before = snapshot(dest)
        result = execute(executable, dest, choice)
        assert result == code, (dest, choice, result)
        assert snapshot(dest) == before, f"A refused installation changed {dest}"

    if release:
        rooms = [id for id in offered if id in EXTRA_ROOMS]
        install("reading", "reading", ["reading"])
        for room in rooms:
            install(room, room, [room])
        install("everything", "all", list(offered))
        return
    for id in PRODUCTS:
        install(id, id, [id])
        install(id, None, [id])
    # The names of version 0.2.0 keep their meaning, and so does a silent first installation.
    for name, selected in (
        ("rooms", ["reading", "gaming"]),
        ("full", list(BASE_PRODUCTS)),
    ):
        install(name, name, selected)
        install(name, None, selected)
    if not interactive:
        install("default", None, list(BASE_PRODUCTS))
    install("all", "all", list(PRODUCTS))
    install("full", "watch", [*BASE_PRODUCTS, "watch"])
    install("reading", "gaming", ["reading", "gaming"])
    several = install("several", "hub,watch,finance", ["hub", "watch", "finance"])
    install("several", "social", ["hub", "watch", "social", "finance"])
    for target in ("legacy", "legacy-rooms"):
        legacy = stage / "apps with spaces" / target / "resources/app"
        legacy.mkdir(parents=True)
        (legacy / "run.py").touch()
    install("legacy", None, ["hub"])
    install("legacy", "full", list(BASE_PRODUCTS))
    install("legacy-rooms", "content", ["hub", "content"])
    # A first installation that stopped halfway installed nothing: every choice is open again.
    first = stage / "apps with spaces/first-interrupted"
    first.mkdir()
    assert execute(installer, first, "all", FAMILY_FAILS="shell") == 1
    install("first-interrupted", "hub", ["hub"])
    if interactive:
        print("Every product alone, several, all, repeat and additive upgrade passed.")
        return

    for choice in (
        *("", "watch,", "unknown", "watch,unknown", "watch social", "hub, watch"),
        *("/PRODUCTS", "/PRODUCTS hub", "/PRODUCTS = hub"),
        # Quoted as a whole, as PowerShell does with a space inside the option.
        *('"/PRODUCTS=hub, watch"', '"/PRODUCTS hub"'),
    ):
        refuse(installer, several, choice, 2)

    # An update that stops halfway must not make the next one forget the selection.
    broken = stage / "broken"
    broken.mkdir()
    for id in PRODUCTS:
        shutil.copyfile(stage / f"{id}.zip", broken / f"{id}.zip")
    (broken / "content.zip").write_bytes(b"not a zip")
    damaged = compile_script(stage, makensis, plugins, "family-damaged", SCRIPT, broken)
    for target, selected in (
        ("interrupted", list(PRODUCTS)),
        ("interrupted-two", ["reading", "content"]),
    ):
        dest = install(target, ",".join(selected), selected)
        assert execute(damaged, dest) == 1
        assert execute(installer, dest) == 0
        check(dest, selected)
        assert execute(installer, dest, FAMILY_FAILS="shell") == 1
        assert execute(installer, dest, FAMILY_UNREGISTERED="1") == 0
        check(dest, selected)
        assert execute(installer, dest, FAMILY_FAILS="uninstall") == 2
        assert not (dest / "products.ini").exists()
    # Only what was installed before counts; the rooms added by the failed run do not.
    for target, existing in (("room-first", []), ("room-added", ["hub", "reading"])):
        dest = stage / "apps with spaces" / target
        dest.mkdir()
        if existing:
            install(target, ",".join(existing), existing)
        assert execute(damaged, dest, "all") == 1
        install(target, "hub", existing or ["hub"])
    # Payloads follow the pins: an installer without a room neither offers nor drops it.
    partial = stage / "partial"
    partial.mkdir()
    for id in (*BASE_PRODUCTS, "watch"):
        shutil.copyfile(stage / f"{id}.zip", partial / f"{id}.zip")
    smaller = compile_script(stage, makensis, plugins, "family-partial", SCRIPT, partial)
    refuse(smaller, several, None, 3)
    refuse(smaller, several, "watch", 3)
    full = stage / "apps with spaces/full"
    refuse(smaller, full, "finance", 2)
    fresh = stage / "apps with spaces/fresh"
    fresh.mkdir()
    assert execute(installer, fresh, "all", FAMILY_FAILS="shell") == 1
    assert execute(smaller, fresh) == 0
    assert execute(smaller, full, "all") == 0
    check(full, [*BASE_PRODUCTS, "watch"])
    (partial / "hub.zip").unlink()
    try:
        compile_script(stage, makensis, plugins, "family-without-hub", SCRIPT, partial)
    except subprocess.CalledProcessError:
        pass
    else:
        raise AssertionError("An installer without the hub was compiled")

    removal = compile_script(stage, makensis, plugins, "family-removal", REMOVAL, stage)
    other = several / "menu/Other app.lnk"
    other.touch()
    assert execute(removal, several) == 0
    assert list((several / "menu").iterdir()) == [other]
    print(
        "Every product alone, several, all, 0.2.0 names, repeat, additive upgrade, legacy"
        " migration, interrupted updates, refusals and shortcut removal passed.",
        flush=True,
    )
    check_inspector(stage, makensis, plugins, sevenzip)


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
    parser.add_argument("--temp-root", default="X:/dev-tmp/tomorrow-path", type=Path)
    args = parser.parse_args()
    args.temp_root.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix="family-spike-", dir=args.temp_root) as root:
        run(root, args.makensis, args.plugins, args.release, args.sevenzip, args.interactive)
