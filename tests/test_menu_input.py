from pathlib import Path
import json, subprocess, unittest
ROOT=Path(__file__).resolve().parents[1]
class MenuInputTests(unittest.TestCase):
    def test_journal_calendar_pace_and_mission_order(self):
        subprocess.run(['node',str(ROOT/'tests/book_flow.mjs')],check=True)

    def test_input_and_form_lifecycle(self):
        subprocess.run(['node',str(ROOT/'tests/menu_input.mjs')],check=True)

    def test_all_menu_items_are_non_consumable_and_touch_usable(self):
        for name in ['administracion','menu','misiones','territorios','corazones']:
            with self.subTest(name=name):
                item=json.loads((ROOT/f'packs/behavior_packs/WARLAND_BP/items/{name}.json').read_text(encoding='utf-8'))
                c=item['minecraft:item']['components']
                self.assertNotIn('minecraft:food',c)
                self.assertNotIn('minecraft:use_modifiers',c)
                self.assertNotIn('minecraft:use_animation',c)
                self.assertEqual(c['warland:menu_use'],{})
                self.assertTrue(c['minecraft:interact_button'])
                self.assertEqual(c['minecraft:max_stack_size'],1)
