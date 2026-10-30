"""Smoke local: factory em memória, duas portas efêmeras, sem domínio ou dados reais."""
import json
import socket
import subprocess
import sys
import time
import urllib.request
from pathlib import Path

root = Path(__file__).resolve().parents[2]
folder = Path(__file__).resolve().parent
baseline = "--baseline" in sys.argv
with socket.socket() as a, socket.socket() as b:
    a.bind(("127.0.0.1", 0))
    b.bind(("127.0.0.1", 0))
    local_port, mobile_port = a.getsockname()[1], b.getsockname()[1]

factory = folder / "c1_reload_app.py"
factory.write_text(
    "import os\nfrom fastapi import FastAPI\n"
    "from app.security import LocalOnlyMiddleware\n"
    "def create_app():\n"
    "    app = FastAPI()\n"
    f"    app.add_middleware(LocalOnlyMiddleware, port={local_port}, mobile_port={mobile_port}, "
    "allowed_hosts=('casa-01.exemplo.ts.net',), tailscale_owner='dono@example.test')\n"
    "    @app.get('/api/rituals/today')\n"
    "    def today():\n"
    "        return {'pid': os.getpid()}\n"
    "    return app\n",
    encoding="utf-8",
)
launcher = folder / "launcher.py"
launcher.write_text(
    "import sys\nimport ctypes\nfrom pathlib import Path\n"
    "ctypes.windll.kernel32.SetConsoleCtrlHandler(None, False)\n"
    f"sys.path.insert(0, {str(root)!r})\n"
    "import run\n"
    "Config = run.uvicorn.Config\n"
    "def config(app, **kwargs):\n"
    "    return Config('c1_reload_app:create_app', **kwargs, "
    "reload_dirs=[str(Path(__file__).parent)], reload_delay=0.1)\n"
    "run.uvicorn.Config = config\n"
    f"run.settings = run.Settings(port={local_port}, mobile_port={mobile_port})\n"
    "if __name__ == '__main__':\n"
    + (
        f"    run.uvicorn.run('c1_reload_app:create_app', factory=True, host='127.0.0.1', port={local_port}, "
        "reload=True, reload_dirs=[str(Path(__file__).parent)], reload_delay=0.1, "
        "timeout_graceful_shutdown=3, access_log=False)\n"
        if baseline else "    run.main(['--reload'])\n"
    ),
    encoding="utf-8",
)

opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))

def read(port, host):
    request = urllib.request.Request(
        f"http://127.0.0.1:{port}/api/rituals/today",
        headers={"Host": host, "Tailscale-User-Login": "dono@example.test"},
    )
    with opener.open(request, timeout=1) as response:
        return response.status, json.load(response)["pid"]

def wait_both(previous=None):
    deadline = time.monotonic() + 25
    while time.monotonic() < deadline:
        try:
            local = read(local_port, f"127.0.0.1:{local_port}")
            mobile = local if baseline else read(mobile_port, "casa-01.exemplo.ts.net")
            if local[0] == mobile[0] == 200 and local[1] == mobile[1] != previous:
                return local[1]
        except OSError:
            pass
        time.sleep(0.1)
    raise AssertionError("As duas entradas não responderam no mesmo processo a tempo.")

startup = subprocess.STARTUPINFO()
startup.dwFlags |= subprocess.STARTF_USESHOWWINDOW
startup.wShowWindow = subprocess.SW_HIDE
logs = root / ".superpowers/sdd/05-plano/logs/wp-1.11"
with (logs / ("c1-reload-baseline-server.log" if baseline else "c1-reload-server.log")).open("w", encoding="utf-8") as output:
    child = subprocess.Popen(
        [sys.executable, str(launcher)], cwd=root, stdout=output, stderr=output,
        creationflags=subprocess.CREATE_NEW_CONSOLE, startupinfo=startup,
    )
    try:
        before = wait_both()
        factory.write_text(factory.read_text(encoding="utf-8") + "\n# recarga sintética\n", encoding="utf-8")
        after = wait_both(before)
        assert before != after
        print("Antes: ambas as portas 200 no mesmo processo.")
        print("Depois: ambas as portas 200 no novo processo após reload.")
    finally:
        subprocess.run(
            ["taskkill", "/PID", str(child.pid), "/T", "/F"],
            stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
            creationflags=subprocess.CREATE_NO_WINDOW, check=True,
        )
        child.wait(timeout=10)
print("Processo e filhos encerrados; nenhum dado real ou serviço externo utilizado.")
