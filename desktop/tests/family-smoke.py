"""Smoke each installed product using a disposable profile outside the checkout."""

import argparse
import json
import socket
import subprocess
import tempfile
from pathlib import Path

from family_fixture import synthetic_environment

INSTALLER_PRODUCTS = ["hub", "reading", "gaming"]
PORTS = {
    "hub": [8792, 8794],
    "reading": [8788],
    "gaming": [8790],
    "watch": [8791],
    "social": [8795],
    "content": [8793],
    "finance": [8796],
}


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("executable", type=Path)
    parser.add_argument("--app", type=Path, help="Electron development app path")
    parser.add_argument(
        "--products",
        nargs="+",
        choices=PORTS,
        default=INSTALLER_PRODUCTS,
    )
    parser.add_argument("--temp-root", type=Path, required=True)
    parser.add_argument(
        "--lifecycle",
        action="store_true",
        help="Also exercise background activity and second instance",
    )
    parser.add_argument(
        "--check-picker", action="store_true", help="Exercise the native Reading folder picker"
    )
    parser.add_argument(
        "--conflict", action="store_true", help="Verify isolation when Reading's port is occupied"
    )
    parser.add_argument(
        "--side-by-side",
        metavar="ROOM",
        choices=sorted(set(PORTS) - set(INSTALLER_PRODUCTS)),
        help="Open this portable room next to a shell that holds the standard profile",
    )
    parser.add_argument(
        "--installed-shell",
        type=Path,
        help="Shell without portable rooms that stands for the installation (default: executable)",
    )
    args = parser.parse_args()
    if args.side_by_side and args.app:
        parser.error("--side-by-side needs the packaged portable, not --app")
    products_to_check = set(args.products)
    if args.conflict:
        products_to_check.update(INSTALLER_PRODUCTS)
    if args.side_by_side:
        products_to_check.update(["hub", args.side_by_side])
    for product in sorted(products_to_check):
        for port in PORTS[product]:
            with socket.socket() as probe:
                probe.settimeout(1)
                if probe.connect_ex(("127.0.0.1", port)) == 0:
                    raise SystemExit(
                        f"Port {port} is already in use; smoke needs isolated services."
                    )
    args.temp_root.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=args.temp_root, prefix="smoke-") as directory:
        root = Path(directory)
        env = synthetic_environment(root)
        env["FAMILY_SMOKE_CHECK_PICKER"] = "1" if args.check_picker else "0"
        for product in args.products:
            report = root / (product + ".json")
            command = [str(args.executable.resolve())]
            if args.app:
                command.append(str(args.app.resolve()))
            command += [
                "--user-data-dir=" + str(root / "profile"),
                "--product=" + product,
                "--smoke",
                str(report),
            ]
            subprocess.run(command, env=env, check=True, timeout=100)
            result = json.loads(report.read_text(encoding="utf-8"))
            print(product, json.dumps(result, ensure_ascii=False), flush=True)
            if (
                result.get("error")
                or result.get("backend") != "started"
                or not result.get("rendered")
                or not result.get("refocused")
                or not result.get("hiddenOnClose")
                or not result.get("portsFreedOnQuit")
                or product != "hub"
                and f"{product.title()} Room" not in result.get("title", "")
                or result.get("healthyAfterClose") != (product == "hub")
                or product == "hub"
                and result.get("mobileForeignHost") != 403
            ):
                raise SystemExit(1)
            if product in ("watch", "social", "content"):
                database = root / f"{product.title()}Room" / "data/room.db"
                if not database.is_file():
                    raise SystemExit(f"Missing synthetic room profile: {database}")
            if (args.lifecycle or args.check_picker) and product in ("reading", "gaming"):
                (root / "lifecycle-fixture").write_text("synthetic", encoding="utf-8")
                lifecycle = [
                    "node",
                    str(Path(__file__).with_name("family-lifecycle.cjs").resolve()),
                    str(args.executable.resolve()),
                    product,
                ]
                if args.app:
                    lifecycle.append(str(args.app.resolve()))
                subprocess.run(lifecycle, env=env, cwd=root, check=True, timeout=100)
        if args.conflict:
            (root / "lifecycle-fixture").write_text("synthetic", encoding="utf-8")
            conflict = [
                "node",
                str(Path(__file__).with_name("family-lifecycle.cjs").resolve()),
                str(args.executable.resolve()),
                "conflict",
            ]
            if args.app:
                conflict.append(str(args.app.resolve()))
            subprocess.run(conflict, env=env, cwd=root, check=True, timeout=100)
        if args.side_by_side:
            (root / "lifecycle-fixture").write_text("synthetic", encoding="utf-8")
            side_by_side = [
                "node",
                str(Path(__file__).with_name("family-lifecycle.cjs").resolve()),
                str(args.executable.resolve()),
                "side-by-side",
                args.side_by_side,
                str((args.installed_shell or args.executable).resolve()),
            ]
            subprocess.run(side_by_side, env=env, cwd=root, check=True, timeout=100)


if __name__ == "__main__":
    main()
