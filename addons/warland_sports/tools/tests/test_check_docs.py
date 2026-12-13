import importlib.util
from pathlib import Path
import tempfile
import unittest


MODULE = Path(__file__).resolve().parents[1] / 'check_docs.py'


class DocumentationLinks(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        spec = importlib.util.spec_from_file_location('check_docs', MODULE)
        cls.module = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(cls.module)

    def test_titles_unicode_duplicate_and_explicit_anchor(self):
        text = '# Título: prueba\n## Título: prueba\n<a id="especial"></a>\n'
        self.assertEqual(self.module.anchors(text), {'título-prueba', 'título-prueba-1', 'especial'})

    def test_code_blocks_and_inline_code_are_not_links(self):
        text = '```md\n[no](missing.md)\n```\n`[no](missing.md)`\n[sí](ok.md)'
        self.assertEqual(list(self.module.links(text)), [('ok.md', 5)])

    def test_balanced_parentheses_and_spaces(self):
        text = '[a](file(1).md#parte) [b](<file name.md> "título")'
        self.assertEqual([x[0] for x in self.module.links(text)], ['file(1).md#parte', 'file name.md'])

    def test_reference_links(self):
        text = '[Sección][destino]\n[destino]: other.md#ok\n'
        self.assertEqual([x[0] for x in self.module.links(text)], ['other.md#ok'])

    def test_missing_target_and_anchor(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            (root/'target.md').write_text('# Aquí\n')
            p = root/'source.md'
            p.write_text('[ok](target.md#aqu%C3%AD)\n[bad](target.md#no)\n[missing](gone.md)\n[web](https://example.invalid)\n')
            report = self.module.check([p])
            self.assertEqual(report['checked'], 3)
            self.assertEqual(report['external_skipped'], 1)
            self.assertEqual(len(report['errors']), 2)

    def test_fenced_fake_headings_are_not_anchors(self):
        self.assertEqual(self.module.anchors('~~~~\n# Falso\n~~~~\n# Real\n'), {'real'})


if __name__ == '__main__':
    unittest.main()
