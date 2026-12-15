"""Verify the journal's selected-item label without replacing global item tips."""
import json
from pathlib import Path
import re
import unittest

ROOT = Path(__file__).resolve().parents[1] / 'packs'
BP = ROOT / 'behavior_packs/WARLAND_BP'
HUD = ROOT / 'resource_packs/WARLAND_UmbralLoading_RP/ui/hud_screen.json'
CONTROL = 'item_name_text_root/item_text_aligner/item_text_control'


class HeldName(unittest.TestCase):
    def test_only_the_journal_uses_a_short_label(self):
        source = (BP / 'scripts/inventory-menu.js').read_text(encoding='utf8')
        tag = re.search(r"id: 'warland:administracion', name: '([^']+)'", source)[1]
        self.assertEqual(re.sub('§.', '', tag), 'WARLAND')
        hud = json.loads(HUD.read_text(encoding='utf8'))
        normal = hud[CONTROL + '/item_text_label']['modifications'][0]
        self.assertEqual((normal['array_name'], normal['operation']), ('bindings', 'insert_back'))
        selector = normal['value'][0]
        self.assertEqual(selector['target_property_name'], '#visible')
        self.assertEqual(selector['source_property_name'], f"((#text - '{tag}') = #text)")
        add = hud[CONTROL]['modifications'][0]
        self.assertEqual((add['array_name'], add['operation']), ('controls', 'insert_back'))
        short = add['value'][0]['wl_menu_name']
        self.assertEqual(short['text'], '§6WARLAND')
        self.assertEqual(short['alpha'], '@hud.anim_item_name_text_alpha_in')
        raw, other = short['bindings']
        self.assertEqual(raw['binding_name'], '$text_binding')
        self.assertEqual(raw['binding_name_override'], '#wl_held_text')
        self.assertEqual(other['target_property_name'], '#visible')
        self.assertEqual(other['source_property_name'], "(not " + selector['source_property_name'].replace('#text', '#wl_held_text') + ")")
        for title in ('WARLAND', '§6WARLAND', '§6WARLAND 3', '§6Warcoins · 15', 'Brújula', 'Disco de música'):
            self.assertNotIn(tag, title)
        item = json.loads((BP / 'items/administracion.json').read_text(encoding='utf8'))
        parts = item['minecraft:item']['components']
        self.assertEqual(parts['minecraft:interact_button'], 'Abrir menú')
        self.assertIn('warland:menu_use', parts)
