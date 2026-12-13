"""Contrato del ejecutor; estas pruebas no cargan ni modifican el addon."""

import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import time
import unittest


RUNNER = Path(__file__).resolve().parents[1] / "run_tests.py"


class RunnerTests(unittest.TestCase):
    def setUp(self):
        self.temporary = tempfile.TemporaryDirectory(prefix="warland-runner-test-")
        self.addCleanup(self.temporary.cleanup)
        self.root = Path(self.temporary.name)
        (self.root / "tests").mkdir()
        self.report = self.root / "results.json"

    def suite(self, name, content):
        path = self.root / "tests" / name
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(content, encoding="utf-8")
        return path

    def invoke(self, *args, env=None):
        return subprocess.run(
            [sys.executable, str(RUNNER), "--root", str(self.root), *args],
            capture_output=True, text=True, encoding="utf-8", timeout=12, env=env,
        )

    def result(self):
        return json.loads(self.report.read_text(encoding="utf-8"))

    def test_list_discovers_sorted_suites_without_executing_support_files(self):
        self.suite("b.py", "raise RuntimeError('must not execute')")
        self.suite("a.mjs", "throw Error('must not execute');")
        self.suite("fixture.json", "{}")
        self.suite("_helper.py", "raise RuntimeError('support')")
        self.suite(".helper.mjs", "throw Error('support');")
        self.suite("support/helper.py", "raise RuntimeError('support')")
        self.suite("fixtures/sample.mjs", "throw Error('fixture');")
        proc = self.invoke("--list", "--json", str(self.report))
        self.assertEqual(proc.returncode, 0, proc.stderr)
        self.assertEqual(self.result()["suites"], ["tests/a.mjs", "tests/b.py"])
        self.assertEqual(self.result()["mode"], "list")

    def test_success_uses_root_as_cwd_and_records_output(self):
        self.suite("ok.py", "from pathlib import Path\nassert Path('tests/ok.py').is_file()\nprint('éxito')\n")
        proc = self.invoke("--json", str(self.report))
        self.assertEqual(proc.returncode, 0, proc.stdout + proc.stderr)
        row = self.result()["results"][0]
        self.assertEqual(row["status"], "passed")
        self.assertEqual(row["exit_code"], 0)
        self.assertEqual(row["stdout"].strip(), "éxito")
        self.assertGreaterEqual(row["seconds"], 0)
        self.assertEqual(self.result()["summary"]["passed"], 1)

    def test_failure_is_nonzero_keeps_output_and_continues(self):
        self.suite("a_fail.py", "import sys\nprint('detalle', file=sys.stderr)\nsys.exit(7)\n")
        self.suite("b_ok.py", "print('siguiente')\n")
        proc = self.invoke("--json", str(self.report))
        self.assertEqual(proc.returncode, 1, proc.stdout + proc.stderr)
        rows = self.result()["results"]
        self.assertEqual([r["status"] for r in rows], ["failed", "passed"])
        self.assertEqual(rows[0]["exit_code"], 7)
        self.assertIn("detalle", rows[0]["stderr"])
        self.assertIn("detalle", proc.stdout + proc.stderr)

    def test_new_suite_is_discovered_on_next_run(self):
        self.suite("a.py", "pass\n")
        self.assertEqual(self.invoke("--list", "--json", str(self.report)).returncode, 0)
        self.suite("b.py", "pass\n")
        self.assertEqual(self.invoke("--list", "--json", str(self.report)).returncode, 0)
        self.assertEqual(self.result()["suites"], ["tests/a.py", "tests/b.py"])

    def test_empty_suite_set_is_not_success(self):
        proc = self.invoke("--json", str(self.report))
        self.assertNotEqual(proc.returncode, 0)
        self.assertIn("No se encontraron", proc.stdout + proc.stderr)

    def test_invalid_root_is_not_success(self):
        (self.root / "tests").rmdir()
        proc = self.invoke()
        self.assertNotEqual(proc.returncode, 0)
        self.assertIn("tests", proc.stdout + proc.stderr)

    def test_timeout_records_partial_output_and_runs_next_suite(self):
        self.suite("a_hang.py", "import time\nprint('antes', flush=True)\ntime.sleep(20)\n")
        self.suite("b_ok.py", "pass\n")
        proc = self.invoke("--timeout", "0.2", "--json", str(self.report))
        self.assertEqual(proc.returncode, 1, proc.stdout + proc.stderr)
        rows = self.result()["results"]
        self.assertEqual([r["status"] for r in rows], ["timeout", "passed"])
        self.assertIn("antes", rows[0]["stdout"])
        self.assertEqual(self.result()["summary"]["timeout"], 1)

    @unittest.skipUnless(os.name == "posix", "Verificación de grupo de procesos POSIX")
    def test_timeout_terminates_child_even_if_parent_has_exited(self):
        marker = self.root / "survived.txt"
        child = "import time; from pathlib import Path; time.sleep(0.7); Path('survived.txt').write_text('alive')"
        self.suite("orphan.py", "import subprocess, sys\nsubprocess.Popen([sys.executable, '-c', " + repr(child) + "])\n")
        proc = self.invoke("--timeout", "0.2", "--json", str(self.report))
        self.assertEqual(proc.returncode, 1, proc.stdout + proc.stderr)
        self.assertEqual(self.result()["results"][0]["status"], "timeout")
        time.sleep(0.8)
        self.assertFalse(marker.exists(), "El descendiente no debe sobrevivir al timeout")

    @unittest.skipUnless(shutil.which("node"), "Node no disponible")
    def test_js_is_run_without_capture_arguments(self):
        self.suite("ok.mjs", "import assert from 'node:assert/strict'; assert.equal(process.argv.length, 2); console.log('JS');")
        proc = self.invoke("--json", str(self.report))
        self.assertEqual(proc.returncode, 0, proc.stdout + proc.stderr)
        self.assertIn("JS", self.result()["results"][0]["stdout"])

    def test_missing_node_is_reported_without_skipping_js(self):
        self.suite("javascript.mjs", "console.log('unused');")
        env = dict(os.environ, PATH=str(self.root / "empty-path"))
        proc = self.invoke("--json", str(self.report), env=env)
        self.assertNotEqual(proc.returncode, 0)
        self.assertEqual(self.result()["results"][0]["status"], "error")
        self.assertIn("node", proc.stdout + proc.stderr)

    def test_invalid_timeout_is_rejected(self):
        self.suite("ok.py", "pass\n")
        for value in ["0", "-1", "nan", "inf", "no"]:
            with self.subTest(value=value):
                proc = self.invoke("--timeout", value)
                self.assertEqual(proc.returncode, 2, proc.stdout + proc.stderr)
                self.assertIn("--timeout", proc.stderr)

    def test_unwritable_report_is_not_silent_success(self):
        self.suite("ok.py", "pass\n")
        proc = self.invoke("--json", str(self.root / "missing" / "results.json"))
        self.assertNotEqual(proc.returncode, 0)
        self.assertIn("informe", proc.stdout + proc.stderr)

    def test_report_cannot_overwrite_fixture_or_project_input(self):
        self.suite("ok.py", "pass\n")
        fixture = self.suite("expected.json", '{"expected": true}\n')
        package = self.root / "package.json"
        package.write_text('{"version": "1.10.45"}\n', encoding="utf-8")
        for path in [fixture, package]:
            with self.subTest(path=path):
                before = path.read_bytes()
                proc = self.invoke("--json", str(path))
                self.assertEqual(proc.returncode, 2, proc.stdout + proc.stderr)
                self.assertEqual(path.read_bytes(), before)
                self.assertIn("informe", proc.stderr)

    def test_report_cannot_follow_project_input_symlink_outside_root(self):
        self.suite("ok.py", "pass\n")
        with tempfile.TemporaryDirectory(prefix="warland-runner-external-") as external:
            target = Path(external) / "input.json"
            for relative in ["package.json", "src/input.ts"]:
                with self.subTest(relative=relative):
                    target.write_text('{"original": true}\n', encoding="utf-8")
                    link = self.root / relative
                    link.parent.mkdir(parents=True, exist_ok=True)
                    link.symlink_to(target)
                    before = target.read_bytes()
                    proc = self.invoke("--list", "--json", str(link))
                    self.assertEqual(proc.returncode, 2, proc.stdout + proc.stderr)
                    self.assertEqual(target.read_bytes(), before)
                    link.unlink()

    def test_external_hardlink_report_does_not_truncate_fixture(self):
        self.suite("ok.py", "pass\n")
        fixture = self.suite("expected.json", '{"original": true}\n')
        os.link(fixture, self.report)
        before = fixture.read_bytes()
        proc = self.invoke("--list", "--json", str(self.report))
        self.assertEqual(proc.returncode, 0, proc.stdout + proc.stderr)
        self.assertEqual(fixture.read_bytes(), before)
        self.assertEqual(self.result()["mode"], "list")


if __name__ == "__main__":
    unittest.main()
