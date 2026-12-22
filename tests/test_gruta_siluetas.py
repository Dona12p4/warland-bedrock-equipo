"""Blocked journal icons must be readable without loading a habitat scene."""
from pathlib import Path
import re
import unittest

from PIL import Image

PACKS = Path(__file__).resolve().parents[1] / 'packs'
JOURNAL = PACKS / 'behavior_packs/WARLAND_BP/scripts/bitacora-guide.js'
ART = PACKS / 'resource_packs/WARLAND_Cajero_RP/textures/ui/bitacora'


class CreatureMasks(unittest.TestCase):
    def test_all_habitat_entries_have_distinct_mask_assets(self):
        ids = re.findall(r'textures/ui/grutas/([a-z_]+)', JOURNAL.read_text('utf-8'))
        self.assertTrue({'regente', 'pescador', 'mordebrote', 'sierpe',
                         'voltaica', 'candil', 'cascajo'}.issubset(ids))
        seen = set()
        for species in ids:
            with self.subTest(species=species):
                with Image.open(ART / f'locked_mob_{species}.png') as image:
                    self.assertEqual(image.size, (38, 38))
                    self.assertEqual(image.mode, 'RGBA')
                    alpha = image.getchannel('A')
                    self.assertEqual(alpha.getextrema(), (0, 255))
                    self.assertGreater(alpha.histogram()[255], 120)
                    self.assertNotIn(alpha.tobytes(), seen)
                    seen.add(alpha.tobytes())
                    colors = {color for _, color in image.getcolors()}
                    self.assertIn((24, 22, 36, 255), colors)
                    self.assertIn((255, 231, 175, 255), colors)

    def test_every_locked_creature_has_contrast(self):
        # A nonempty alpha mask alone disappears against the book background.
        icons = sorted(ART.glob('locked_mob_*.png'))
        self.assertIn(ART / 'locked_mob_fundidor.png', icons)
        for path in icons:
            with self.subTest(icon=path.name), Image.open(path) as icon:
                self.assertEqual(icon.size, (38, 38))
                counts = dict((color, n) for n, color in icon.convert('RGBA').getcolors(1444))
                self.assertGreaterEqual(counts.get((170, 143, 107, 255), 0), 20, 'missing outline')
                self.assertGreaterEqual(counts.get((255, 231, 175, 255), 0), 52, 'missing question mark')
                self.assertGreaterEqual(counts.get((24, 22, 36, 255), 0), 80, 'missing silhouette')
                x, y, right, bottom = icon.getchannel('A').getbbox()
                self.assertGreaterEqual(min(x, y, 38-right, 38-bottom), 1)
