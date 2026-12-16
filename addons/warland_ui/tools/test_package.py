"""Pruebas de tools/package.py (unittest). Todo ocurre en directorios temporales."""
import hashlib, io, json, shutil, sys, tempfile, unittest, zipfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import package  # noqa: E402


def make_root(tmp: Path, version="0.1.7") -> Path:
    root = tmp / "warland_ui"
    (root / "addon/behavior_packs/scripts").mkdir(parents=True)
    (root / "addon/resource_packs/ui").mkdir(parents=True)
    (root / "package.json").write_text(json.dumps({"version": version}))
    files = {
        "addon/behavior_packs/manifest.json": json.dumps({"header": {"version": [0, 1, 2]}}),
        "addon/behavior_packs/scripts/main.js": "export {};\n",
        "addon/resource_packs/manifest.json": json.dumps({"header": {"version": [0, 1, 2]}}),
        "addon/resource_packs/ui/server_form.json": "{}",
    }
    for rel, text in files.items():
        (root / rel).write_text(text)
    manifest = {"version": version, "files": {r: hashlib.sha256(t.encode()).hexdigest() for r, t in files.items()}}
    (root / "release_manifest.json").write_text(json.dumps(manifest))
    return root


class PackageTests(unittest.TestCase):
    def setUp(self):
        self.tmp = Path(tempfile.mkdtemp())
        self.root = make_root(self.tmp)

    def tearDown(self):
        shutil.rmtree(self.tmp, ignore_errors=True)

    def test_build_payload_es_reproducible(self):
        self.assertEqual(package.build_payload(self.root), package.build_payload(self.root))

    def test_contiene_dos_mcpack_con_la_version_del_manifiesto(self):
        outer = zipfile.ZipFile(io.BytesIO(package.build_payload(self.root)))
        self.assertEqual(outer.namelist(), ["warland_ui_BP_0.1.7.mcpack", "warland_ui_RP_0.1.7.mcpack"])
        for name in outer.namelist():
            inner = zipfile.ZipFile(io.BytesIO(outer.read(name)))
            self.assertEqual(json.loads(inner.read("manifest.json"))["header"]["version"], [0, 1, 2])

    def test_archivos_ajenos_al_manifiesto_no_entran(self):
        (self.root / "addon/behavior_packs/scripts/huerfano.js").write_text("x")
        (self.root / "tests").mkdir()
        (self.root / "tests/a.test.js").write_text("x")
        outer = zipfile.ZipFile(io.BytesIO(package.build_payload(self.root)))
        names = []
        for n in outer.namelist():
            names += zipfile.ZipFile(io.BytesIO(outer.read(n))).namelist()
        self.assertNotIn("scripts/huerfano.js", names)
        self.assertFalse([n for n in names if "test" in n])

    def test_hash_alterado_aborta(self):
        (self.root / "addon/behavior_packs/scripts/main.js").write_text("alterado")
        with self.assertRaises(SystemExit):
            package.build_payload(self.root)

    def test_destino_existente_distinto_aborta(self):
        target = self.root / "paquetes" / "warland_ui_0.1.7.mcaddon"
        target.parent.mkdir()
        target.write_bytes(b"otro contenido")
        with self.assertRaises(SystemExit) as cm:
            package.package(self.root)
        self.assertIn("No se sobrescribe una entrega inmutable", str(cm.exception))
        self.assertEqual(target.read_bytes(), b"otro contenido")

    def test_destino_identico_es_idempotente(self):
        t1, d1 = package.package(self.root)
        t2, d2 = package.package(self.root)
        self.assertEqual((t1, d1), (t2, d2))
        self.assertEqual(t1.with_suffix(".mcaddon.sha256").read_text(), f"{d1}  {t1.name}\n")
        self.assertEqual(hashlib.sha256(t1.read_bytes()).hexdigest(), d1)

    def test_version_del_manifiesto_de_release_distinta_aborta(self):
        m = json.loads((self.root / "release_manifest.json").read_text())
        m["version"] = "9.9.9"
        (self.root / "release_manifest.json").write_text(json.dumps(m))
        with self.assertRaises(SystemExit):
            package.build_payload(self.root)


if __name__ == "__main__":
    unittest.main()
