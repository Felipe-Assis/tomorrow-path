"""Focused checks with a fake installer and no Electron or application imports."""

import _winapi
import os
import shutil
import socket
import subprocess
import sys
import unittest
import zipfile
from pathlib import Path
from unittest.mock import patch

from family_fixture import (
    BASE_PRODUCTS,
    TESTS,
    deny_proxy,
    package_executable,
    receipts,
    run_trial,
    scratch,
    synthetic_environment,
)
from family_job import TrialJob, job_owns_pid, open_process, require


class FamilyFixtureTest(unittest.TestCase):
    def setUp(self):
        storage = scratch(Path(os.environ["TP_FAMILY_TEST_TEMP"]))
        self.root = storage.__enter__()
        self.addCleanup(storage.__exit__, None, None, None)

    def test_extracts_nsis_layout_without_starting_the_setup(self):
        exe = self.root / "setup.exe"
        sevenzip = self.root / "7z.exe"
        exe.touch()
        sevenzip.touch()
        names = ["app-64.7z", *(product + ".zip" for product in BASE_PRODUCTS)]

        def seven(command, **kwargs):
            self.assertEqual(Path(command[0]), sevenzip)
            stage = command[1]
            if stage == "l":
                return subprocess.CompletedProcess(
                    command, 0, stdout="\n".join("Path = $PLUGINSDIR\\" + name for name in names)
                )
            destination = Path(next(option[2:] for option in command if option.startswith("-o")))
            destination.mkdir()
            if stage == "e":
                self.assertEqual(command[-len(names) :], ["$PLUGINSDIR\\" + name for name in names])
                (destination / names[0]).touch()
                for product in BASE_PRODUCTS:
                    with zipfile.ZipFile(destination / (product + ".zip"), "w") as payload:
                        payload.writestr("app/run.py", product)
                        payload.writestr("python/python.exe", "")
            elif stage == "x":
                (destination / "TomorrowPath.exe").touch()
                (destination / "resources").mkdir()
                (destination / "resources/app.asar").touch()
            else:
                self.fail(stage)
            return subprocess.CompletedProcess(command, 0)

        with patch("family_fixture.subprocess.run", side_effect=seven):
            result = package_executable(exe, True, sevenzip, self.root)
        self.assertEqual(result, self.root / "package/TomorrowPath.exe")
        for product in BASE_PRODUCTS:
            folder = result.parent / "resources"
            if product != "hub":
                folder /= product
            self.assertEqual((folder / "app/run.py").read_text(), product)
        self.assertFalse(list((self.root / "embedded").iterdir()))

    def test_proxy_denies_without_forwarding(self):
        with deny_proxy() as proxy, socket.create_connection(proxy.server_address, 2) as client:
            client.sendall(b"CONNECT example.invalid:443 HTTP/1.1\r\n\r\n")
            with client.makefile("rb") as response:
                self.assertTrue(response.readline().startswith(b"HTTP/1.1 403"))
            self.assertTrue(proxy.attempted.is_set())

    def test_guard_requires_receipt_and_rejects_a_caught_violation(self):
        with socket.socket() as reserved:
            reserved.bind(("127.0.0.1", 0))
            port = reserved.getsockname()[1]
        exe = Path(sys.executable)
        code = """
import os, socket, sqlite3, sys
from pathlib import Path
assert os.getcwd() == os.environ["TP_FAMILY_ROOT"]
assert os.environ["PYTHON_KEYRING_BACKEND"] == "keyring.backends.null.Keyring"
assert os.environ["GAMING_ROOM_STEAM_ACCOUNT_ID"] == "12345"
assert Path(os.environ["GAMING_ROOM_STEAM_ROOT"]) == Path.cwd() / "steam"
import contextlib
with contextlib.closing(sqlite3.connect(Path.cwd() / "fake.db")):
    pass
for endpoint in socket.socketpair():
    endpoint.close()
with socket.socket() as server:
    server.bind(("127.0.0.1", int(sys.argv[1])))
    server.listen()
"""
        blocked = r"""
for event, args in [
    ("socket.getaddrinfo", ("example.invalid", 443, 0, 0, 0)),
    ("socket.connect", (None, ("192.0.2.1", 443))),
    ("socket.connect", (None, ("127.0.0.1", 1))),
    ("socket.sendto", (None, ("192.0.2.1", 53))),
    ("subprocess.Popen", (None, None, None, None)),
    ("open", (".env", "r", 0)),
    ("sqlite3.connect", ("../personal.db",)),
    ("winreg.OpenKey", (None, r"Software\Valve\Steam\ActiveProcess", 0)),
    ("winreg.QueryValue", (None, "ActiveUser", 0)),
]:
    try:
        sys.audit(event, *args)
    except PermissionError:
        continue
    raise AssertionError(event)
"""

        def trial(name, flags, program):
            root = self.root / name

            def layout(_exe, _product, _development):
                (root / "run.py").touch()
                return exe, root

            with patch("family_fixture.runtime", side_effect=layout):
                run_trial(
                    root, exe, ["reading"], [str(exe), "-B", *flags, "-c", program, str(port)]
                )

        # The fake managed Python still runs the real site startup and emits real receipts.
        with patch("family_fixture.PORTS", {"reading": (port,)}):
            trial("ok", [], code)
            with self.assertRaisesRegex(RuntimeError, "attempted network access"):
                trial("blocked", [], code + blocked)
            with self.assertRaisesRegex(RuntimeError, "Missing managed Python audit receipts"):
                trial("absent", ["-S"], code)
        self.assertEqual(len(list(receipts(self.root / "ok/audit"))), 1)
        self.assertFalse((self.root / "personal.db").exists())

    def test_standby_is_closed_and_an_active_foreign_listener_is_never_contacted(self):
        with socket.socket() as foreign, socket.socket() as standby:
            foreign.bind(("127.0.0.1", 0))
            foreign.listen()
            standby.bind(("127.0.0.1", 0))
            standby.listen()
            foreign_port, standby_port = [sock.getsockname()[1] for sock in (foreign, standby)]
            audit = self.root / "audit"
            audit.mkdir()
            env = synthetic_environment(self.root)
            env.update(
                PYTHONPATH=str(TESTS),
                PYTHONNOUSERSITE="1",
                TP_FAMILY_ROOT=str(self.root),
                TP_FAMILY_AUDIT=str(audit),
                TP_FAMILY_BIND_PORTS=f"[{foreign_port}]",
                TP_FAMILY_CONNECT_PORTS=f"[{foreign_port},{standby_port}]",
            )
            script = """
import socket, sys
with socket.socket() as client:
    for port, expected in [(sys.argv[1], ConnectionRefusedError), (sys.argv[2], PermissionError)]:
        try:
            client.connect(('127.0.0.1', int(port)))
        except expected:
            continue
        raise AssertionError(port)
"""
            with TrialJob() as job:
                job.run(
                    [sys.executable, "-B", "-c", script, str(standby_port), str(foreign_port)],
                    cwd=self.root,
                    env=env,
                    timeout=15,
                )
            # A Windows venv launcher can have a different PID from the Python audit hook.
            starts = list(receipts(audit))
            self.assertEqual(len(starts), 1)
            boot, _ = starts[0]
            denial = audit / f"{boot['pid']}.denied"
            self.assertEqual(list(audit.glob("*.denied")), [denial])
            self.assertEqual(
                denial.read_text(encoding="utf-8"),
                "socket.connect (listener outside the trial Job)",
            )
            for listener in (foreign, standby):
                listener.setblocking(False)
                with self.assertRaises(BlockingIOError):
                    listener.accept()

    def test_hub_may_probe_standby_without_binding_its_port(self):
        with socket.socket() as first, socket.socket() as second:
            for sock in (first, second):
                sock.bind(("127.0.0.1", 0))
            hub_port, standby_port = [sock.getsockname()[1] for sock in (first, second)]
        root = self.root / "hub"
        exe = Path(sys.executable)

        def runtime(*_args):
            (root / "run.py").touch()
            return exe, root

        script = f"""
import asyncio, json, os, socket, sys
assert json.loads(os.environ['TP_FAMILY_BIND_PORTS']) == [{hub_port}]
assert set(json.loads(os.environ['TP_FAMILY_CONNECT_PORTS'])) == {{{hub_port}, {standby_port}}}
with socket.socket() as server:
    server.bind(('127.0.0.1', int(sys.argv[1])))
    server.listen()
    async def probe():
        try:
            await asyncio.open_connection('127.0.0.1', {standby_port})
        except ConnectionRefusedError:
            return
        raise AssertionError('Standby should be closed')
    asyncio.run(probe())
"""
        with (
            patch("family_fixture.PORTS", {"hub": (hub_port,), "watch": (standby_port,)}),
            patch("family_fixture.runtime", side_effect=runtime),
            patch("family_fixture.SEED_HUB", ""),
        ):
            result = run_trial(root, exe, ["hub"], [str(exe), "-B", "-c", script, str(hub_port)])
        self.assertEqual(len(result["hub"]), 1)

    def test_job_stops_a_child_after_its_controller_exits(self):
        script = """
from pathlib import Path
import subprocess, sys
child = subprocess.Popen([sys.executable, '-B', '-c', 'import time; time.sleep(30)'])
Path('child.pid').write_text(str(child.pid))
"""
        handle = None
        try:
            with TrialJob() as job:
                with self.assertRaisesRegex(RuntimeError, "exited with live descendants"):
                    job.run(
                        [sys.executable, "-B", "-c", script],
                        cwd=self.root,
                        env=synthetic_environment(self.root),
                        timeout=15,
                    )
                pid = int((self.root / "child.pid").read_text())
                self.assertTrue(job_owns_pid(job.name, pid))
                handle = require(open_process(0x00100000, False, pid))  # SYNCHRONIZE
                self.assertEqual(_winapi.WaitForSingleObject(handle, 0), _winapi.WAIT_TIMEOUT)
            self.assertEqual(_winapi.WaitForSingleObject(handle, 0), _winapi.WAIT_OBJECT_0)
        finally:
            if handle:
                _winapi.CloseHandle(handle)

    def test_node_controller_observes_trial_ports_and_refuses_foreign_listener(self):
        node = shutil.which("node")
        if not node:
            self.skipTest("Node.js is not installed")
        with socket.socket() as foreign:
            foreign.bind(("127.0.0.1", 0))
            foreign.listen()
            foreign_port = foreign.getsockname()[1]
            env = synthetic_environment(self.root)
            env.update(TP_FAMILY_ROOT=str(self.root), TP_FAMILY_PYTHON=sys.executable)
            script = """
const assert = require('node:assert/strict');
const http = require('node:http');
const { once } = require('node:events');
const { healthy, localFetch, trialRoot } = require(process.argv[1]);
(async () => {
  trialRoot();
  const server = http.createServer((_request, response) => response.end('{"status":"ok"}'));
  server.listen(0, '127.0.0.1');
  try {
    await once(server, 'listening');
    assert(await healthy(server.address().port));
    await assert.rejects(localFetch(Number(process.argv[2]), '/'), (error) =>
      error.stderr.includes('outside the trial Job'));
  } finally { server.close(); }
})().catch((error) => { console.error(error); process.exitCode = 1; });
"""
            with TrialJob() as job:
                job.run(
                    [node, "-e", script, str(TESTS / "family-launch.cjs"), str(foreign_port)],
                    cwd=self.root,
                    env=env,
                    timeout=15,
                )
            foreign.setblocking(False)
            with self.assertRaises(BlockingIOError):
                foreign.accept()


if __name__ == "__main__":
    unittest.main()
