"""Smoke packaged products with disposable profiles and loopback services."""

import argparse
import json
import shutil
from pathlib import Path

from family_fixture import (
    BASE_PRODUCTS,
    PORTS,
    TESTS,
    package_arguments,
    package_executable,
    require_isolated_host,
    run_trial,
    scratch,
)


def smoke_product(root, exe, product, app_args):
    report = root / "smoke.json"
    pids = run_trial(
        root,
        exe,
        [product],
        [
            str(exe),
            *app_args,
            "--user-data-dir=" + str(root / "chromium"),
            "--product=" + product,
            "--smoke",
            str(report),
        ],
        direct=True,
        development=bool(app_args),
    )
    result = json.loads(report.read_text(encoding="utf-8"))
    print(product, json.dumps({**result, "guardPids": pids}, ensure_ascii=False), flush=True)
    title = "TomorrowPath" if product == "hub" else f"{product.title()} Room"
    if (
        result.get("error")
        or result.get("backend") != "started"
        or not result.get("rendered")
        or not result.get("refocused")
        or not result.get("hiddenOnClose")
        or not result.get("portsFreedOnQuit")
        or title not in result.get("title", "")
        or result.get("healthyAfterClose") != (product == "hub")
        or product == "hub"
        and result.get("mobileForeignHost") != 403
    ):
        raise SystemExit(1)
    if product in ("watch", "social", "content"):
        database = root / f"{product.title()}Room" / "data/room.db"
        if not database.is_file():
            raise SystemExit(f"Missing synthetic room profile: {database}")


def main():
    parser = argparse.ArgumentParser()
    package_arguments(parser)
    parser.add_argument("--app", type=Path, help="Electron development app path")
    parser.add_argument("--products", nargs="+", choices=PORTS, default=BASE_PRODUCTS)
    parser.add_argument("--lifecycle", action="store_true", help="Exercise close and relaunch")
    parser.add_argument(
        "--lifecycle-only",
        action="store_true",
        help="Exercise close and relaunch without direct smoke",
    )
    parser.add_argument(
        "--check-picker", action="store_true", help="Exercise Reading's folder picker"
    )
    parser.add_argument("--conflict", action="store_true", help="Exercise a Reading port conflict")
    parser.add_argument(
        "--side-by-side",
        metavar="ROOM",
        choices=sorted(set(PORTS) - set(BASE_PRODUCTS)),
        help="Open a portable room beside a shell using a synthetic standard profile",
    )
    parser.add_argument(
        "--installed-shell",
        type=Path,
        help="Alternate packaged shell for the standard-profile process",
    )
    args = parser.parse_args()
    require_isolated_host(parser, args)
    if args.app and (args.installer or args.side_by_side):
        parser.error("--app requires an Electron development executable.")
    if args.side_by_side and args.installer:
        parser.error("--side-by-side requires a portable executable with its marker.")
    check_lifecycle = args.lifecycle or args.lifecycle_only
    if args.lifecycle_only and not (
        any(product in BASE_PRODUCTS for product in args.products)
        or args.conflict
        or args.side_by_side
    ):
        parser.error("--lifecycle-only requires a lifecycle product, --conflict or --side-by-side.")
    need_node = check_lifecycle or args.check_picker or args.conflict or args.side_by_side
    node = shutil.which("node") if need_node else None
    if need_node and not node:
        parser.error("Node.js was not found on PATH.")

    with scratch(args.temp_root) as directory:
        exe = package_executable(args.executable, args.installer, args.sevenzip, directory)
        app_args = [str(args.app.resolve(strict=True))] if args.app else []
        lifecycle = [node, str(TESTS / "family-lifecycle.cjs"), str(exe)]
        for index, product in enumerate(args.products):
            if not args.lifecycle_only:
                smoke_product(directory / f"{index}-{product}-smoke", exe, product, app_args)
            if (
                check_lifecycle
                and product in BASE_PRODUCTS
                or args.check_picker
                and product == "reading"
            ):
                pids = run_trial(
                    directory / f"{index}-{product}-lifecycle",
                    exe,
                    [product],
                    [*lifecycle, product, *app_args],
                    development=bool(args.app),
                    extra_env={"FAMILY_SMOKE_CHECK_PICKER": "1" if args.check_picker else "0"},
                )
                print("lifecycle", json.dumps({"guardPids": pids}), flush=True)
        if args.conflict:
            pids = run_trial(
                directory / "conflict",
                exe,
                ["hub", "gaming"],
                [*lifecycle, "conflict", *app_args],
                development=bool(args.app),
            )
            print("conflict", json.dumps({"guardPids": pids}), flush=True)
        if args.side_by_side:
            installed = (args.installed_shell or exe).resolve(strict=True)
            if not (exe.parent / "resources/portable-shell.txt").is_file():
                parser.error("--side-by-side needs the portable profile marker.")
            pids = run_trial(
                directory / "side-by-side",
                exe,
                ["hub", args.side_by_side],
                [*lifecycle, "side-by-side", args.side_by_side, str(installed)],
                other_hub=installed,
            )
            print("side-by-side", json.dumps({"guardPids": pids}), flush=True)


if __name__ == "__main__":
    main()
