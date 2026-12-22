import json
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
            write(dest/'ui/_ui_defs.json',read(CASH/'_ui_defs.json'))
            combined = route_venue(dest, server, read(VENUE / 'server_form.json'))
            self.assertEqual(read(path),original)
            self.assertEqual(read(dest/'ui/_ui_defs.json')['ui_defs'].count('ui/warland_team_palette.json'),1)
            self.assertEqual(read(dest/'ui/warland_team_palette.json')['namespace'],'warland_team_palette')
            self.assertEqual(str(combined['warland_ui_router']).count('@warland_team_palette.warland_team_palette'),1)
            ids=combined['main_screen_content']['controls'][0]['server_form_factory']['control_ids']
            self.assertEqual(ids, {'long_form':'@server_form.warland_ui_router','custom_form':'@warland_cash.dispatch'})
            self.assertIn('warland_venue_agenda', combined)
            routes=json.dumps(combined['warland_ui_router']['controls'],ensure_ascii=False)
            self.assertIn('normal@warland_book.route',routes)
            self.assertIn('venue_agenda@server_form.warland_venue_agenda',routes)
            self.assertNotIn('warland_experiencias_cuaderno',routes)
            for title in ('Agenda de Warland','Bestiario de Warland','Maestría de Warland','[WLUI1|venue|agenda]','[WLUI1|warland_ui|demo]'):
                self.assertIn(title, routes)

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
