import json
import re
import sys
import unittest
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'tools'))
from build_guide_recipes import OUT,guide_recipes

def layout_cycles(book):
    # Hidden branches are also instantiated by the server_form factory.
    # A 100%c size reads its direct children, which may in turn refer to
    # the parent in that same axis. Follow the dynamic factory templates too.
    errors=[]
    def scan(node,path):
        children=[(name,child) for entry in node.get('controls',[]) for name,child in entry.items()]
        for ref in node.get('factory',{}).get('control_ids',{}).values():
            if ref.startswith('warland_book.'):
                children.append((ref,book[ref.split('.')[-1]]))
        for axis,size in enumerate(node.get('size',[])[:2]):
            if '%c' not in str(size):
                continue
            for name,child in children:
                value=child.get('size',['100%','100%'])[axis]
                if re.search(r'%(?!c)',str(value)):
                    errors.append((path,name,axis))
        for row in node.get('controls',[]):
            for name,child in row.items():
                scan(child,path+'/'+name)
    for name,node in book.items():
        if isinstance(node,dict):
            scan(node,name)
    return errors

class GuideReferences(unittest.TestCase):
    def test_no_button_depends_on_its_own_size(self):
        book=json.loads((ROOT/'packs/resource_packs/WARLAND_Cajero_RP/ui/warland_book.json').read_text(encoding='utf8'))
        self.assertEqual(layout_cycles(book),[])
        # Reintroduce each of the three old state images as a negative control.
        link=book['reference_entry']['controls'][0]['placement']['controls'][-1]['run']['controls'][-1]['link']
        for state in ('rest','over','down'):
            next(entry[state] for entry in link['controls'] if state in entry)['size']=['100%','100%']
        self.assertEqual(layout_cycles(book),[('reference_entry/placement/run/link',s,0) for s in ('rest','over','down')])

    def test_link_widths_use_fixed_pixels(self):
        book=json.loads((ROOT/'packs/resource_packs/WARLAND_Cajero_RP/ui/warland_book.json').read_text(encoding='utf8'))
        link=book['reference_entry']['controls'][0]['placement']['controls'][-1]['run']['controls'][-1]['link']
        cells=link['controls'][0]['underline']['controls']
        self.assertEqual(len(cells),8)
        for i,letter in enumerate('ghijmnpq'):
            piece=cells[i]['line_'+letter]
            self.assertEqual(piece['size'],[1<<i,1])
            self.assertIn('§'+letter,str(piece['bindings']))

    def test_ingredients_come_from_current_recipes(self):
        self.assertEqual(OUT.read_text(encoding='utf8'),guide_recipes())
        recipes=json.loads(guide_recipes().split('=',1)[1].split(';',1)[0])
        self.assertEqual(len(recipes),26)
        for metal,center in [('light','echo_shard'),('dark','wither_rose')]:
            product='warland_meteor:'+metal+'_ingot'
            raw='warland_meteor:raw_'+metal+'_ingot'
            self.assertEqual(recipes[product],[raw])
            self.assertCountEqual(recipes[raw],['warland_meteor:fragment','minecraft:'+center])

    def test_reference_route_is_distinct_from_team_editor(self):
        book=json.loads((ROOT/'packs/resource_packs/WARLAND_Cajero_RP/ui/warland_book.json').read_text(encoding='utf8'))
        routes={name:obj for route in book['route']['controls'] for name,obj in route.items()}
        for key,tag in [('editor','WL + '),('reference','WL ~ '),('recipe','WL % '),('card','WL * ')]:
            match=routes[key+'@warland_book.'+key]['bindings'][1]['source_property_name']
            self.assertIn(tag,match)
        self.assertTrue(any('reading@common.scrolling_panel' in c for c in book['reference']['controls']))
        self.assertNotIn('reading@common.scrolling_panel',str(book['recipe']))
        self.assertEqual(book['recipe']['controls'][-1]['cells']['factory']['control_ids']['button'],'warland_book.diagram_entry')
        diagram=book['diagram_entry']
        self.assertNotIn("'type': 'label'",str(diagram))
        fields={k:v for c in diagram['controls'] for k,v in c.items()}
        for n in range(9):
            slot=fields['g'+str(n)]
            self.assertEqual(slot['offset'],[30+n%3*36,40+n//3*36-(3+n)])
        for role,slot in fields.items():
            if role in ('method','station','alternate','fuel') or role.endswith('_static'):
                self.assertEqual(slot['type'],'panel')
                self.assertNotIn('button_mappings',slot)
                self.assertIn('#form_button_texture',str(slot))
                if role.endswith('_static'):
                    self.assertEqual(slot['offset'],fields[role[:-7]]['offset'])
                    self.assertEqual(slot['size'],fields[role[:-7]]['size'])
                continue
            self.assertIn('button.menu_select',str(slot))
            self.assertIn('button.menu_ok',str(slot))
            self.assertIn('button.form_button_click',str(slot))
            self.assertIn('collection_details',str(slot))
            self.assertIn('#form_button_texture',str(slot))
        link=json.dumps(book['reference_entry'])
        self.assertIn('underline',link)
        self.assertNotIn('button_rest',link)
        self.assertIn('button.form_button_click',link)
        self.assertIn('button.menu_select',link)
        self.assertIn('button.menu_ok',link)
        self.assertIn('collection_details',link)
