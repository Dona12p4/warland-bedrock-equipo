"""Guardas CLI: ninguna salida debe entrar en una base mediante symlinks."""
import json
from pathlib import Path
import subprocess
import tempfile
import unittest


TOOLS = Path(__file__).resolve().parent


class DestinationTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory(prefix='warland-profile-paths-')
        self.root = Path(self.temp.name)
        self.base = self.root / 'base'
        for folder in ['behavior_packs/scripts', 'resource_packs', 'tests', 'src', 'models_src']:
            (self.base / folder).mkdir(parents=True)
        for name in ['package.json', 'package-lock.json', 'tsconfig.json']:
            (self.base / name).write_text('{}')
        (self.base / 'behavior_packs/scripts/example.js').write_text('JSON.parse("{}");')
        self.server = self.root / 'server'
        self.server.mkdir()

    def tearDown(self):
        self.temp.cleanup()

    def instrument(self, source, output):
        return subprocess.run(['node', str(TOOLS / 'instrument.mjs'), str(source), str(output)],
                              capture_output=True, text=True, timeout=10)

    def test_output_alias_into_source_is_rejected_without_creating_output(self):
        alias = self.root / 'alias'
        alias.symlink_to(self.base, target_is_directory=True)
        output = alias / 'new-output'
        result = self.instrument(self.base, output)
        self.assertNotEqual(result.returncode, 0)
        self.assertIn('fuera de la base', result.stderr)
        self.assertFalse(output.exists())

    def test_output_missing_parents_under_pack_alias_are_rejected(self):
        alias = self.root / 'alias'
        alias.symlink_to(self.base / 'behavior_packs', target_is_directory=True)
        result = self.instrument(self.base, alias / 'missing' / 'output')
        self.assertNotEqual(result.returncode, 0)
        self.assertIn('fuera de la base', result.stderr)
        self.assertFalse((alias / 'missing').exists())

    def test_source_alias_does_not_hide_real_source(self):
        alias = self.root / 'source-alias'
        alias.symlink_to(self.base, target_is_directory=True)
        output = self.base / 'new-output'
        result = self.instrument(alias, output)
        self.assertNotEqual(result.returncode, 0)
        self.assertIn('fuera de la base', result.stderr)
        self.assertFalse(output.exists())

    def test_output_under_external_alias_remains_allowed(self):
        external = self.root / 'external'
        external.mkdir()
        alias = self.root / 'external-alias'
        alias.symlink_to(external, target_is_directory=True)
        output = alias / 'new-output'
        result = self.instrument(self.base, output)
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(len(json.loads((output / 'instrumentation.json').read_text())['files']), 1)

    def test_measure_rejects_aliases_inside_inputs_before_creating_output(self):
        for name, target in [('base', self.base), ('server', self.server)]:
            with self.subTest(input=name):
                alias = self.root / (name + '-alias')
                alias.symlink_to(target, target_is_directory=True)
                output = alias / 'missing' / 'output'
                result = subprocess.run(['python3', str(TOOLS / 'measure_profile.py'),
                                         '--server', str(self.server), '--base', str(self.base),
                                         '--output', str(output)], capture_output=True, text=True, timeout=10)
                self.assertNotEqual(result.returncode, 0)
                self.assertIn('fuera de servidor/base', result.stderr)
                self.assertFalse((alias / 'missing').exists())


if __name__ == '__main__':
    unittest.main()
