"""Check trial selection without creating a profile or starting any executable."""

import importlib.util
import json
import sys
import unittest
from contextlib import nullcontext, redirect_stderr, redirect_stdout
from io import StringIO
from pathlib import Path
from unittest.mock import patch

spec = importlib.util.spec_from_file_location(
    "family_smoke", Path(__file__).with_name("family-smoke.py")
)
smoke = importlib.util.module_from_spec(spec)
spec.loader.exec_module(smoke)


class FamilySmokeSelectionTest(unittest.TestCase):
    def run_smoke(self, *args):
        directory = Path("synthetic-trials")
        exe = Path.cwd() / "fake.exe"

        def read_report(file, **kwargs):
            product = file.parent.name.split("-")[1]
            return json.dumps(
                {
                    "backend": "started",
                    "rendered": True,
                    "refocused": True,
                    "hiddenOnClose": True,
                    "portsFreedOnQuit": True,
                    "title": "TomorrowPath" if product == "hub" else f"{product.title()} Room",
                    "healthyAfterClose": product == "hub",
                    "mobileForeignHost": 403,
                }
            )

        with (
            patch.object(sys, "argv", ["family-smoke.py", str(exe), "--isolated-host", *args]),
            patch.object(smoke, "scratch", return_value=nullcontext(directory)),
            patch.object(smoke, "package_executable", return_value=exe),
            patch.object(smoke, "run_trial", return_value={}) as trial,
            patch.object(smoke.shutil, "which", return_value="fake-node") as which,
            patch.object(Path, "read_text", autospec=True, side_effect=read_report) as read,
            patch.object(Path, "is_file", return_value=True),
            patch.object(Path, "resolve", return_value=exe),
            redirect_stdout(StringIO()),
        ):
            smoke.main()
        selected = [
            (call.args[0].name, call.args[2], call.kwargs.get("direct", False))
            for call in trial.call_args_list
        ]
        return selected, which.called, read.call_count

    def test_default_keeps_direct_smoke_and_does_not_need_node(self):
        selected, node_used, reports = self.run_smoke()
        self.assertEqual(
            selected,
            [
                ("0-hub-smoke", ["hub"], True),
                ("1-reading-smoke", ["reading"], True),
                ("2-gaming-smoke", ["gaming"], True),
            ],
        )
        self.assertFalse(node_used)
        self.assertEqual(reports, 3)

    def test_lifecycle_still_runs_direct_smoke_before_playwright(self):
        selected, node_used, reports = self.run_smoke("--lifecycle", "--products", "reading")
        self.assertEqual(
            selected,
            [
                ("0-reading-smoke", ["reading"], True),
                ("0-reading-lifecycle", ["reading"], False),
            ],
        )
        self.assertTrue(node_used)
        self.assertEqual(reports, 1)

    def test_lifecycle_only_combines_with_conflict_and_side_by_side(self):
        selected, node_used, reports = self.run_smoke(
            "--lifecycle-only", "--products", "reading", "--conflict", "--side-by-side", "watch"
        )
        self.assertEqual(
            selected,
            [
                ("0-reading-lifecycle", ["reading"], False),
                ("conflict", ["hub", "gaming"], False),
                ("side-by-side", ["hub", "watch"], False),
            ],
        )
        self.assertTrue(node_used)
        self.assertEqual(reports, 0)

    def test_lifecycle_only_rejects_a_selection_without_a_scenario(self):
        with redirect_stderr(StringIO()), self.assertRaises(SystemExit) as error:
            self.run_smoke("--lifecycle-only", "--products", "watch")
        self.assertEqual(error.exception.code, 2)
