from pathlib import Path
import re
import unittest

ROOT = Path(__file__).resolve().parents[1]


class RepositoryLayoutTests(unittest.TestCase):
    def test_documentation_is_indexed_and_links_resolve(self):
        docs = ROOT / 'docs'
        for index in (ROOT / 'README.md', docs / 'README.md', ROOT / 'tools/README.md'):
            links = re.findall(r'\]\(([^)#]+)', index.read_text(encoding='utf-8'))
            for link in links:
                if '://' not in link:
                    self.assertTrue((index.parent / link).exists(), (index.name, link))
            if index.parent == docs:
                self.assertEqual({p.name for p in docs.glob('*.md') if p != index},
                                 {link for link in links if '/' not in link})

    def test_native_probe_inputs_resolve_in_the_tools_tree(self):
        tools = ROOT / 'tools'
        self.assertFalse(list(tools.glob('*probe.js')))
        sources = [*tools.glob('*.py'), *tools.glob('*.mjs')]
        names = set()
        for source in sources:
            text = source.read_text(encoding='utf-8')
            names.update(re.findall(r"""['"](?:tools/probes/)?([\w-]+-native-probe\.js|admin-test-plot\.js)['"]""", text))
            names.update(re.findall(r"""['"]tools/probes/([\w-]+\.js)['"]""", text))
        self.assertIn('past-arrival-native-probe.js', names)
        for name in names:
            self.assertTrue((tools / 'probes' / name).is_file(), name)
