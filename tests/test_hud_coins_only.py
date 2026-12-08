import json, subprocess, unittest
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]

class CoinsOnlyTests(unittest.TestCase):
 def test_lifecycle_preserves_titles_and_restores_balance(self):
  subprocess.run(['node','tests/personal_hud.mjs'],cwd=ROOT,check=True,capture_output=True)
 def test_whole_panel_hides_for_each_cinematic_phase(self):
  ui=json.loads((ROOT/'packs/resource_packs/WARLAND_UmbralLoading_RP/ui/hud_screen.json').read_text(encoding='utf-8'))
  controls=[v for m in ui['root_panel']['modifications'] for v in m.get('value',[]) if isinstance(v,dict)]
  hud=next(v['warland_personal_hud'] for v in controls if 'warland_personal_hud' in v)
  row=next(v['row'] for v in hud['controls'] if 'row' in v)
  self.assertEqual([list(v)[0] for v in row['controls']],['warcoins'])
  self.assertEqual(hud['anchor_to'],'top_right')
  expr=hud['bindings'][1]['source_property_name']
  # Evaluate the shipped JSON UI expression, including its substring removal.
  class Text(str):
   def __sub__(self,other):return Text(self.replace(other,''))
  code=expr.replace('#hud_title_text_string','title').replace(' = ',' == ')
  for packet in ['WL_PAST|FILM','WL_PAST|VIDEO','WL_PAST|ARRIVAL','WL_ARRIVAL|INTRO','WL_ARRIVAL|SCENE','WL_ARRIVAL|BETA','WL_DEVOUR|ON','WL_HEART|F00|','WL_HEART|F59|']:
   self.assertFalse(eval(code,{'__builtins__':{}},{'title':Text(packet)}),packet)
  for packet in ['','WL_PAST|OFF','WL_ARRIVAL|OFF','WL_DEVOUR|OFF','WL_HEART|OFF|','WL_HUD|K1|12345','WL_ATK|50']:
   self.assertTrue(eval(code,{'__builtins__':{}},{'title':Text(packet)}),packet)
  self.assertNotIn('warland_missions',json.dumps(ui))
