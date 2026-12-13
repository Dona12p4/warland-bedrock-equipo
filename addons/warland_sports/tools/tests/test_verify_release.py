"""Contratos de entrega: discrepancias, ZIP y compilación aislada."""
import importlib.util
import hashlib
import io
import json
import os
import shutil
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch
import warnings
from pathlib import Path
from zipfile import ZipFile


TOOL = Path(__file__).resolve().parents[1] / "verify_release.py"
spec = importlib.util.spec_from_file_location("verify_release", TOOL)
verify = importlib.util.module_from_spec(spec)
spec.loader.exec_module(verify)

BP = "warland_sports_bp.mcpack"
RP = "warland_sports_rp.mcpack"
DEPENDENCIES = {"@minecraft/server": "1.18.0", "@minecraft/server-ui": "1.3.0", "typescript": "5.9.3"}


def write_json(path, value):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(value), encoding="utf-8")


def zip_bytes(entries):
    output = io.BytesIO()
    with warnings.catch_warnings(), ZipFile(output, "w") as archive:
        warnings.simplefilter("ignore", UserWarning)
        for name, value in entries:
            archive.writestr(name, value)
    return output.getvalue()


class VerifyReleaseTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name) / "project"
        self.root.mkdir()
        self.package = Path(self.temp.name) / "release.mcaddon"
        self.version = [2, 3, 4]
        self.bp = {
            "format_version": 2,
            "header": {"uuid": "00000000-0000-4000-8000-000000000001", "version": self.version,
                       "min_engine_version": [1, 21, 80]},
            "modules": [
                {"type": "data", "uuid": "00000000-0000-4000-8000-000000000002", "version": self.version},
                {"type": "script", "language": "javascript", "entry": "scripts/main.js",
                 "uuid": "00000000-0000-4000-8000-000000000003", "version": self.version}],
            "dependencies": [
                {"uuid": "00000000-0000-4000-8000-000000000004", "version": self.version},
                {"module_name": "@minecraft/server", "version": "1.18.0"},
                {"module_name": "@minecraft/server-ui", "version": "1.3.0"}],
        }
        self.rp = {"format_version": 2,
                   "header": {"uuid": "00000000-0000-4000-8000-000000000004", "version": self.version,
                              "min_engine_version": [1, 21, 80]},
                   "modules": [{"type": "resources", "uuid": "00000000-0000-4000-8000-000000000005",
                                "version": self.version}]}
        self.npm = {"name": "test", "version": "2.3.4", "devDependencies": DEPENDENCIES.copy()}
        self.lock = {"name": "test", "version": "2.3.4", "lockfileVersion": 3,
                     "packages": {"": self.npm.copy(), **{
                         f"node_modules/{name}": {"version": version} for name, version in DEPENDENCIES.items()}}}
        self.save_metadata()
        script = self.root / "behavior_packs/scripts/main.js"
        script.parent.mkdir(parents=True)
        script.write_text("export const value = 1;\n")
        self.pack()

    def save_metadata(self):
        write_json(self.root / "package.json", self.npm)
        write_json(self.root / "package-lock.json", self.lock)
        write_json(self.root / "behavior_packs/manifest.json", self.bp)
        write_json(self.root / "resource_packs/manifest.json", self.rp)

    def entries(self, folder):
        directory = self.root / folder
        return [(path.relative_to(directory).as_posix(), path.read_bytes())
                for path in sorted(directory.rglob("*")) if path.is_file()]

    def pack(self, bp=None, outer=None):
        entries = outer if outer is not None else [
            (BP, zip_bytes(self.entries("behavior_packs") if bp is None else bp)),
            (RP, zip_bytes(self.entries("resource_packs")))]
        self.package.write_bytes(zip_bytes(entries))

    def check(self, compile_scripts=False):
        return verify.verify_release(self.root, self.package, compile_scripts=compile_scripts)

    def test_current_shape_and_unhardcoded_version(self):
        result = self.check()
        self.assertEqual(result["version"], "2.3.4")
        self.assertFalse(result["compiled"])
        self.assertEqual(result["files"], {"behavior_packs": 2, "resource_packs": 1})

    def test_package_must_match_names_and_bytes(self):
        for entries in [self.entries("behavior_packs") + [("extra.js", b"old")],
                        [("manifest.json", json.dumps(self.bp).encode())],
                        [("manifest.json", json.dumps(self.bp).encode()), ("scripts/main.js", b"old")]]:
            with self.subTest(entries=entries):
                self.pack(bp=entries)
                with self.assertRaises(verify.VerificationError):
                    self.check()

    def test_version_consistency(self):
        mutations = [lambda: self.bp["header"].update(version=[2, 3, 3]),
                     lambda: self.bp["modules"][0].update(version=[2, 3, 3]),
                     lambda: self.lock.update(version="2.3.3"),
                     lambda: self.lock["packages"][""].update(version="2.3.3"),
                     lambda: self.bp["dependencies"][0].update(version=[2, 3, 3])]
        for mutation in mutations:
            with self.subTest(mutation=mutation):
                before = json.dumps([self.bp, self.lock])
                mutation()
                self.save_metadata()
                self.pack()
                with self.assertRaises(verify.VerificationError):
                    self.check()
                self.bp, self.lock = json.loads(before)

    def test_uuid_and_dependency_consistency(self):
        mutations = [lambda: self.bp["modules"][0].update(uuid=self.rp["header"]["uuid"]),
                     lambda: self.bp["header"].update(uuid="not-a-uuid"),
                     lambda: self.bp["dependencies"][0].update(uuid=self.bp["header"]["uuid"]),
                     lambda: self.bp["dependencies"][1].update(version="9.0.0"),
                     lambda: self.bp["dependencies"].pop(),
                     lambda: self.lock["packages"]["node_modules/typescript"].update(version="0.0.0")]
        for mutation in mutations:
            with self.subTest(mutation=mutation):
                before = json.dumps([self.bp, self.lock])
                mutation()
                self.save_metadata()
                self.pack()
                with self.assertRaises(verify.VerificationError):
                    self.check()
                self.bp, self.lock = json.loads(before)

    def test_entry_and_module_type(self):
        for update in [{"entry": "scripts/absent.js"}, {"entry": "../outside.js"}, {"language": "typescript"}]:
            with self.subTest(update=update):
                original = self.bp["modules"][1].copy()
                self.bp["modules"][1].update(update)
                self.save_metadata()
                self.pack()
                with self.assertRaises(verify.VerificationError):
                    self.check()
                self.bp["modules"][1] = original

    def test_corrupt_and_missing_archives(self):
        for content in [b"not a zip", zip_bytes([(BP, b"bad"), (RP, b"bad")]), zip_bytes([(BP, b"bad")])]:
            with self.subTest(content=content):
                self.package.write_bytes(content)
                with self.assertRaises(verify.VerificationError):
                    self.check()

    def test_rejects_unsafe_and_duplicate_zip_paths(self):
        for name in ["../outside", "/outside", "C:/outside", "scripts\\outside", "scripts/../outside", "./manifest.json"]:
            with self.subTest(name=name):
                self.pack(bp=self.entries("behavior_packs") + [(name, b"x")])
                with self.assertRaises(verify.VerificationError):
                    self.check()
        self.pack(bp=self.entries("behavior_packs") + [("manifest.json", b"x")])
        with self.assertRaises(verify.VerificationError):
            self.check()
        data = zip_bytes(self.entries("behavior_packs"))
        self.pack(outer=[(BP, data), (BP, data), (RP, zip_bytes(self.entries("resource_packs")))])
        with self.assertRaises(verify.VerificationError):
            self.check()

    def test_non_object_json_is_rejected_cleanly(self):
        (self.root / "package.json").write_text("[]")
        with self.assertRaises(verify.VerificationError):
            self.check()

    def test_compile_checks_old_extra_missing_and_leaves_tree_unchanged(self):
        modules = TOOL.parents[1] / "node_modules"
        if not (modules / "typescript/bin/tsc").is_file() or not shutil.which("node"):
            self.skipTest("Requiere Node y TypeScript instalados para integración del compilador")
        (self.root / "node_modules").symlink_to(modules, target_is_directory=True)
        write_json(self.root / "tsconfig.json", {"compilerOptions": {
            "target": "ES2020", "module": "ES2020", "rootDir": "src",
            "outDir": "behavior_packs/scripts", "strict": True, "skipLibCheck": True}, "include": ["src/**/*.ts"]})
        source = self.root / "src/main.ts"
        source.parent.mkdir()
        source.write_text("export const value = 1;\n")
        self.assertTrue(self.check(compile_scripts=True)["compiled"])
        generated = self.root / "behavior_packs/scripts/main.js"
        for action in ["old", "extra", "missing"]:
            with self.subTest(action=action):
                generated.write_text("export const value = 1;\n")
                extra = generated.with_name("extra.js")
                extra.unlink(missing_ok=True)
                if action == "old":
                    generated.write_text("export const value = 0;\n")
                elif action == "extra":
                    extra.write_text("export const old = 1;\n")
                else:
                    source.with_name("added.ts").write_text("export const added = 1;\n")
                self.pack()
                before = {str(p.relative_to(self.root)): p.read_bytes() for p in self.root.rglob("*")
                          if p.is_file() and "node_modules" not in p.parts}
                with self.assertRaises(verify.VerificationError):
                    self.check(compile_scripts=True)
                after = {str(p.relative_to(self.root)): p.read_bytes() for p in self.root.rglob("*")
                         if p.is_file() and "node_modules" not in p.parts}
                self.assertEqual(before, after)

    def test_cli_json_and_explicit_compilation_limit(self):
        report = Path(self.temp.name) / "result.json"
        result = subprocess.run([sys.executable, str(TOOL), "--root", str(self.root), "--package", str(self.package),
                                 "--skip-compile", "--json", str(report)], capture_output=True, text=True)
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertIn("sin recompilar", result.stdout.lower())
        self.assertFalse(json.loads(report.read_text())["compiled"])
        self.package.write_bytes(b"bad")
        result = subprocess.run([sys.executable, str(TOOL), "--root", str(self.root), "--package", str(self.package),
                                 "--skip-compile", "--json", str(report)], capture_output=True, text=True)
        self.assertNotEqual(result.returncode, 0)
        self.assertFalse(json.loads(report.read_text())["ok"])

    def test_json_report_cannot_overwrite_inputs(self):
        for destination in [self.package, self.root / "package.json", self.root / "behavior_packs/scripts/main.js",
                            self.root / "src/new.ts", self.root / "tests/test.py", self.root / "tools/script.py"]:
            with self.subTest(destination=destination):
                before = destination.read_bytes() if destination.is_file() else None
                result = subprocess.run([sys.executable, str(TOOL), "--root", str(self.root),
                                         "--package", str(self.package), "--skip-compile", "--json", str(destination)],
                                        capture_output=True, text=True)
                self.assertNotEqual(result.returncode, 0)
                self.assertEqual(destination.read_bytes() if destination.is_file() else None, before)

    def test_json_report_cannot_follow_input_symlink_outside_root(self):
        for relative in ["package.json", "src/input.ts"]:
            with self.subTest(relative=relative):
                link = self.root / relative
                target = Path(self.temp.name) / "external-input.json"
                target.write_bytes(link.read_bytes() if link.is_file() else b'original\n')
                link.unlink(missing_ok=True)
                link.parent.mkdir(parents=True, exist_ok=True)
                link.symlink_to(target)
                before = target.read_bytes()
                result = subprocess.run([sys.executable, str(TOOL), "--root", str(self.root),
                                         "--package", str(self.package), "--skip-compile", "--json", str(link)],
                                        capture_output=True, text=True)
                self.assertNotEqual(result.returncode, 0, result.stdout + result.stderr)
                self.assertEqual(target.read_bytes(), before)
                link.unlink()
                link.write_bytes(before)

    def test_external_hardlink_report_does_not_truncate_pack(self):
        source = self.root / "behavior_packs/scripts/main.js"
        report = Path(self.temp.name) / "external-report.json"
        os.link(source, report)
        before = source.read_bytes()
        result = subprocess.run([sys.executable, str(TOOL), "--root", str(self.root),
                                 "--package", str(self.package), "--skip-compile", "--json", str(report)],
                                capture_output=True, text=True)
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(source.read_bytes(), before)
        self.assertTrue(json.loads(report.read_text())["ok"])

    def test_package_snapshot_hash_matches_verified_bytes_if_alias_changes(self):
        original = self.package.read_bytes()

        def replace_during_compilation(*args):
            self.package.write_bytes(b"replacement that was never verified")
            return 1

        with patch.object(verify, "check_compilation", side_effect=replace_during_compilation) as compiler:
            result = self.check(compile_scripts=True)
        compiler.assert_called_once()
        self.assertTrue(result["ok"])
        self.assertEqual(result["sha256"], hashlib.sha256(original).hexdigest())
        self.assertTrue(result["package_snapshot"])
        self.assertNotEqual(self.package.read_bytes(), original)


if __name__ == "__main__":
    unittest.main()
