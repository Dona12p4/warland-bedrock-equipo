import importlib.util
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import patch


TOOLS = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(TOOLS))


class ReleasePipeline(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        spec = importlib.util.spec_from_file_location('check_release', TOOLS/'check_release.py')
        cls.tool = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(cls.tool)

    def test_suites_read_extracted_pack_and_do_not_modify_original(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            (root/'unused.mcaddon').write_bytes(b'package')
            (root/'tests').mkdir()
            (root/'behavior_packs').mkdir()
            (root/'behavior_packs/value').write_text('local')
            (root/'tests/check.py').write_text("from pathlib import Path\np=Path(__file__).resolve().parents[1]/'behavior_packs/value'\nassert p.read_text()=='paquete'\np.write_text('cambio de test')\n")
            with patch.object(self.tool, 'verify_release', return_value={'ok': True}), patch.object(self.tool, 'read_package', return_value={'behavior_packs': {'value': b'paquete'}, 'resource_packs': {}}):
                report = self.tool.check_release(root, root/'unused.mcaddon', 5)
            self.assertFalse(report['ok'])
            self.assertEqual(report['results'][0]['status'], 'input_modified')
            self.assertEqual((root/'behavior_packs/value').read_text(), 'local')

    def test_failed_suite_fails_delivery(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            (root/'unused.mcaddon').write_bytes(b'package')
            (root/'tests').mkdir()
            (root/'tests/fail.py').write_text('raise SystemExit(3)\n')
            with patch.object(self.tool, 'verify_release', return_value={'ok': True}), patch.object(self.tool, 'read_package', return_value={'behavior_packs': {}, 'resource_packs': {}}):
                report = self.tool.check_release(root, root/'unused.mcaddon', 5)
            self.assertFalse(report['ok'])
            self.assertEqual(report['results'][0]['exit_code'], 3)

    def test_bad_package_does_not_run_suites(self):
        with tempfile.TemporaryDirectory() as directory:
            (Path(directory)/'bad.mcaddon').write_bytes(b'bad')
            with patch.object(self.tool, 'verify_release', side_effect=self.tool.VerificationError('discordancia')), patch.object(self.tool, 'execute_suite') as execute:
                with self.assertRaises(self.tool.VerificationError):
                    self.tool.check_release(Path(directory), Path(directory)/'bad.mcaddon', 5)
                execute.assert_not_called()

    def test_input_package_is_snapshotted_and_source_available(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            package = root/'alias.mcaddon'
            package.write_bytes(b'first')
            (root/'tests').mkdir()
            (root/'src').mkdir()
            (root/'src/value.ts').write_text('source')
            (root/'tests/read.py').write_text("from pathlib import Path\nr=Path(__file__).resolve().parents[1]\nassert (r/'behavior_packs/value').read_bytes()==b'first'\nassert (r/'src/value.ts').read_text()=='source'\n")
            def verify(project, snapshot):
                self.assertEqual(snapshot.read_bytes(), b'first')
                package.write_bytes(b'changed concurrently')
                return {'ok': True}
            def read(snapshot):
                return {'behavior_packs': {'value': snapshot.read_bytes()}, 'resource_packs': {}}
            with patch.object(self.tool, 'verify_release', side_effect=verify), patch.object(self.tool, 'read_package', side_effect=read):
                report = self.tool.check_release(root, package, 5)
            self.assertTrue(report['ok'])


if __name__ == '__main__':
    unittest.main()
