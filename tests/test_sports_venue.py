"""Regression checks for the cross-pack UI and texture registries."""
from pathlib import Path
import sys
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'tools'))
from build_unified import combine_flipbooks, read, route_venue, write

RP = ROOT / 'packs/resource_packs'
CASH = RP / 'WARLAND_Cajero_RP/ui'
VENUE = RP / 'WARLAND_Venue_RP/ui'


class UnifiedAddons(unittest.TestCase):
    def test_route_preserves_cash_and_book(self):
        server = read(CASH / 'server_form.json')
        original = read(CASH / 'warland_book.json')
        with tempfile.TemporaryDirectory() as temp:
            dest = Path(temp)
            path = dest / 'ui/warland_book.json'
            write(path, original)
            combined = route_venue(dest, server, read(VENUE / 'server_form.json'))
            self.assertEqual(combined['main_screen_content'], server['main_screen_content'])
            self.assertIn('warland_venue_agenda', combined)
            controls = read(path)['route']['controls']
            self.assertEqual(controls[-1], {'venue@server_form.warland_venue_agenda': {}})
            key = 'normal@server_form.long_form'
            old = original['route']['controls']
            self.assertEqual([c for c in controls[:-1] if key not in c],
                             [c for c in old if key not in c])
            fallback = next(c[key] for c in controls if key in c)
            expression = next(b['source_property_name'] for b in fallback['bindings']
                              if b.get('target_property_name') == '#visible')
            for title in ('Agenda de Warland', 'Bestiario de Warland'):
                self.assertIn(title, expression)

    def test_keep_each_animated_tile_exactly_once(self):
        tiles = []
        for resource in sorted(RP.glob('*/textures/flipbook_textures.json')):
            tiles = combine_flipbooks(tiles, read(resource))
        self.assertTrue(tiles)
        self.assertEqual(len(tiles), len({v['atlas_tile'] for v in tiles}))
        self.assertEqual(combine_flipbooks(tiles, tiles), tiles)
        with self.assertRaises(ValueError):
            combine_flipbooks(tiles, [dict(tiles[0], ticks_per_frame=-1)])

    def test_imported_modules_are_registered_once(self):
        for kind, suffix in [('behavior','BP'), ('resource','RP')]:
            ids = [p['pack_id'] for p in read(ROOT/'pack-order'/f'world_{kind}_packs.json')]
            for addon in ['Sports','Venue']:
                source = ROOT / 'packs' / (kind + '_packs') / f'WARLAND_{addon}_{suffix}'
                header = read(source / 'manifest.json')['header']
                self.assertEqual(ids.count(header['uuid']), 1)
