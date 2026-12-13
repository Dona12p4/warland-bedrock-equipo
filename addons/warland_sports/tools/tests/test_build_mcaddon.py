"""Caracterización del empaquetador; nunca actualiza fixtures deportivos."""
from contextlib import contextmanager
from hashlib import sha256
from io import BytesIO
from pathlib import Path
import os
import runpy
import shutil
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch
from zipfile import ZipFile

PROJECT = Path(__file__).resolve().parents[2]


def pack_files(root):
    return {
        f"{kind}/{p.relative_to(root / kind).as_posix()}": sha256(p.read_bytes()).hexdigest()
        for kind in ("behavior_packs", "resource_packs")
        for p in sorted((root / kind).rglob("*"))
        if p.is_file() and p.suffix != ".ts"
    }


def archive_files(path):
    contents = {}
    with ZipFile(path) as addon:
        for kind, name in (("behavior_packs", "warland_sports_bp.mcpack"),
                           ("resource_packs", "warland_sports_rp.mcpack")):
            with ZipFile(BytesIO(addon.read(name))) as pack:
                assert pack.testzip() is None
                contents.update({f"{kind}/{n}": sha256(pack.read(n)).hexdigest() for n in pack.namelist()})
    return contents


@contextmanager
def project_copy():
    with tempfile.TemporaryDirectory(prefix="warland-build-test-") as temp:
        root = Path(temp) / "project"
        shutil.copytree(PROJECT, root, ignore=shutil.ignore_patterns("node_modules", "__pycache__", ".git"))
        (root / "node_modules").symlink_to((PROJECT / "node_modules").resolve(), target_is_directory=True)
        yield root, Path(temp)


def build(root, output):
    return subprocess.run([sys.executable, str(root / "build_mcaddon.py"), "--output", str(output)],
                          cwd=root, capture_output=True, text=True, timeout=60)


class BuildCharacterization(unittest.TestCase):
    def test_current_pack_contents_are_preserved(self):
        with project_copy() as (root, temp):
            expected = pack_files(root)
            result = build(root, temp / "result.mcaddon")
            self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
            self.assertEqual(archive_files(temp / "result.mcaddon"), expected)

    def test_failed_compile_preserves_previous_output(self):
        with project_copy() as (root, temp):
            output = temp / "result.mcaddon"
            output.write_bytes(b"previous published package")
            with (root / "src/main.ts").open("a") as target:
                target.write("\nconst cannotCompile: number = 'invalid';\n")
            result = build(root, output)
            self.assertNotEqual(result.returncode, 0)
            self.assertEqual(output.read_bytes(), b"previous published package")


class BuildProcessGuarantees(unittest.TestCase):
    def test_output_cannot_overwrite_inputs_before_compile(self):
        module = runpy.run_path(str(PROJECT / "build_mcaddon.py"))
        with project_copy() as (root, temp):
            targets = [root / name for name in (
                "src/main.ts", "src/result.mcaddon", "tests/result.mcaddon", "tools/result.mcaddon",
                "behavior_packs/result.mcaddon", "resource_packs/result.mcaddon", "models_src/result.mcaddon",
                "package.json", "tsconfig.json", "build_mcaddon.py")]
            for output in targets:
                with self.subTest(output=output):
                    before = output.read_bytes() if output.is_file() else None
                    with patch.object(module["subprocess"], "run", side_effect=AssertionError("No debe compilar")):
                        with self.assertRaises(SystemExit):
                            module["build_package"](root, output)
                    self.assertEqual(output.read_bytes() if output.is_file() else None, before)

    def test_output_cannot_replace_external_metadata_target(self):
        module = runpy.run_path(str(PROJECT / "build_mcaddon.py"))
        with project_copy() as (root, temp):
            metadata = root / "package.json"
            external = temp / "metadata.mcaddon"
            external.write_bytes(metadata.read_bytes())
            metadata.unlink()
            metadata.symlink_to(external)
            before = external.read_bytes()
            with patch.object(module["subprocess"], "run", side_effect=AssertionError("No debe compilar")):
                with self.assertRaises(SystemExit):
                    module["build_package"](root, external)
            self.assertEqual(external.read_bytes(), before)

    def test_output_hardlink_to_input_is_rejected(self):
        module = runpy.run_path(str(PROJECT / "build_mcaddon.py"))
        with project_copy() as (root, temp):
            source = root / "src/main.ts"
            output = temp / "linked.mcaddon"
            os.link(source, output)
            before = source.read_bytes()
            with patch.object(module["subprocess"], "run", side_effect=AssertionError("No debe compilar")):
                with self.assertRaises(SystemExit):
                    module["build_package"](root, output)
            self.assertEqual(source.read_bytes(), before)
            self.assertEqual(output.read_bytes(), before)

    def test_packages_fresh_compilation_without_overwriting_local_scripts(self):
        with project_copy() as (root, temp):
            original = (root / "behavior_packs/scripts/main.js").read_bytes()
            with (root / "src/main.ts").open("a") as target:
                target.write("\nexport const packagingCharacterization = 12345;\n")
            result = build(root, temp / "result.mcaddon")
            self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
            self.assertEqual((root / "behavior_packs/scripts/main.js").read_bytes(), original)
            with ZipFile(temp / "result.mcaddon") as addon:
                with ZipFile(BytesIO(addon.read("warland_sports_bp.mcpack"))) as pack:
                    self.assertIn(b"packagingCharacterization = 12345", pack.read("scripts/main.js"))

    def test_build_does_not_modify_input_files(self):
        with project_copy() as (root, temp):
            files = [p for name in ("src", "behavior_packs", "resource_packs")
                     for p in (root / name).rglob("*") if p.is_file()]
            expected = {p: (p.read_bytes(), p.stat().st_mtime_ns) for p in files}
            result = build(root, temp / "result.mcaddon")
            self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
            changed = [str(p.relative_to(root)) for p, value in expected.items()
                       if (p.read_bytes(), p.stat().st_mtime_ns) != value]
            self.assertEqual(changed, [])

    def test_build_is_independent_of_path_mtime_and_mode(self):
        with project_copy() as (first, a), project_copy() as (second, b):
            for directory in (second / "behavior_packs", second / "resource_packs"):
                for p in directory.rglob("*"):
                    if p.is_file():
                        os.utime(p, (1_000_000_000, 1_000_000_000))
                        p.chmod(0o600)
            for root, folder in ((first, a), (second, b)):
                result = build(root, folder / "result.mcaddon")
                self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
            self.assertEqual((a / "result.mcaddon").read_bytes(), (b / "result.mcaddon").read_bytes())

    def test_failed_pack_preserves_previous_output_and_cleans_temp(self):
        with project_copy() as (root, temp):
            output = temp / "result.mcaddon"
            output.write_bytes(b"previous published package")
            wrapper = """import runpy, sys, zipfile
original = zipfile.ZipFile.writestr
def fail(self, name, *args, **kwargs):
    filename = getattr(name, 'filename', name)
    if filename == 'warland_sports_rp.mcpack':
        raise OSError('simulated failure writing the second pack')
    return original(self, name, *args, **kwargs)
zipfile.ZipFile.writestr = fail
sys.argv = [sys.argv[1], '--output', sys.argv[2]]
runpy.run_path(sys.argv[0], run_name='__main__')
"""
            result = subprocess.run([sys.executable, "-c", wrapper, str(root / "build_mcaddon.py"), str(output)],
                                    cwd=root, capture_output=True, text=True, timeout=60)
            self.assertNotEqual(result.returncode, 0)
            self.assertEqual(output.read_bytes(), b"previous published package")
            self.assertEqual(sorted(p.name for p in temp.iterdir()), ["project", "result.mcaddon"])


if __name__ == "__main__":
    unittest.main()
