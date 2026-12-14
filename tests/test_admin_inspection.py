import json
from pathlib import Path
import subprocess
import unittest

ROOT = Path(__file__).resolve().parents[1]

class Administration(unittest.TestCase):
    def test_roles_and_items(self):
        subprocess.run(['node', 'tests/admin_inspection.mjs'], cwd=ROOT, check=True)

    def test_private_boundaries(self):
        subprocess.run(['node','tests/selector-multiplayer.mjs'],cwd=ROOT,check=True)

    def test_grid(self):
        ui = json.loads((ROOT / 'packs/resource_packs/WARLAND_Cajero_RP/ui/warland_book.json').read_text(encoding='utf-8'))
        page = {k:v for c in ui['inspection']['controls'] for k,v in c.items()}
        self.assertEqual(page['slots']['factory'],{'name':'buttons','control_ids':{'button':'warland_book.inspect_entry'}})
        # Native coordinates are logical UI units, not screen pixels.
        for section in ('sheet','inspection','list','card','recipe'):
            frame=ui[section]['size']
            self.assertEqual(frame,[306,174])
            for entry in ui[section].get('controls',[]):
                key,control=next(iter(entry.items()))
                if control.get('anchor_from')!='top_left' or control.get('anchor_to')!='top_left':
                    continue
                for start,size,edge in zip(control.get('offset',[0,0]),control.get('size',[]),frame):
                    if type(start) is int and type(size) is int:
                        self.assertGreaterEqual(start,0,(section,key))
                        self.assertLessEqual(start+size,edge,(section,key))
        items=[next(iter(o.values())) for o in ui['inspect_entry']['controls']]
        self.assertEqual(len(items),14)
        for i in range(42):
            slot=items[i%9]
            self.assertIn('§'+str(i%9)+'§r',str(slot['bindings']))
            self.assertEqual(slot['offset'][0],123+18*(i%9))
            self.assertEqual(slot['offset'][1]+i*ui['inspect_entry']['size'][1],39+18*(i//9))
            x,y=slot['offset']
            sw,sh=ui['inspect_slot']['size']
            self.assertLessEqual(x+sw,ui['inspection']['size'][0])
            self.assertLessEqual(y+i*ui['inspect_entry']['size'][1]+sh,page['guide']['offset'][1])
        for i,name in enumerate(['Volver','Actualizar','Ender','Mochila','Detalles']):
            self.assertIn(name,str(items[i+9]['bindings']))
            self.assertIn('button.form_button_click',str(items[i+9]))
        self.assertEqual(page['slots']['collection_name'],'form_buttons')
        self.assertIn('#form_button_texture',str(ui['inspect_slot']))
        self.assertIn('button.form_button_click',str(ui['inspect_slot']))
        self.assertIn('WL @ ',str(ui['route']['controls'][0]))
        self.assertIn('hueco en tu mochila',str(ui['inspection']))
