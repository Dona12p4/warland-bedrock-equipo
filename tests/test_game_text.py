"""Guard player-facing resources against a UTF-8/Windows-1252 round trip."""
import json
from pathlib import Path
import re
import unittest

ROOT = Path(__file__).resolve().parents[1]
BROKEN = re.compile(r'[\u00c2\u00c3\ufffd]|\u00e2[\u20ac\u0080]')


class GameTextTests(unittest.TestCase):
    def test_pack_text_and_builder_remain_utf8(self):
        paths = [p for p in (ROOT / 'packs').rglob('*')
                 if p.suffix in ('.js', '.json', '.lang', '.mcfunction')]
        paths.append(ROOT / 'tools/build_unified.py')
        for path in paths:
            with self.subTest(path=str(path.relative_to(ROOT))):
                text = path.read_text(encoding='utf-8-sig')
                if path.suffix == '.json':
                    text = json.dumps(json.loads(text), ensure_ascii=False)
                self.assertIsNone(BROKEN.search(text), 'Corrupt accented text or formatting code')


if __name__ == '__main__':
    unittest.main()
