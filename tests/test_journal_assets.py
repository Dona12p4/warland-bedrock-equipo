"""Client resource checks that headless Bedrock cannot do."""
from pathlib import Path
import json
import unittest
from PIL import Image

ROOT = Path(__file__).resolve().parents[1] / 'packs'
RP = ROOT / 'resource_packs'
ART = RP / 'WARLAND_Cajero_RP'
LOBBY = RP / 'WARLAND_Lobby_RP'
HUD = RP / 'WARLAND_UmbralLoading_RP'
BP = ROOT / 'behavior_packs'

def load(path):
    return json.loads(path.read_text(encoding='utf8'))

def first(row):
    return next(iter(row.values()))

class JournalResources(unittest.TestCase):
    def test_classic_inventory_sprites(self):
        names={'Apagavelas':['peto_del_osario'],'Lobby':[],'Venue':[]}
        for material,hat in [('raiz','capucha'),('brasa','casco'),('eco','yelmo'),('corona','diadema')]:
            names['Lobby'].extend(piece+'_'+material for piece in (hat,'coraza','grebas','botas'))
        for suit in ('astral_light','astral_dark','geode','chitin'):
            names['Venue'].extend('warland_meteor_'+suit+'_'+piece for piece in ('helmet','chestplate','leggings','boots'))
        unique=set()
        for name,pieces in names.items():
            pack=RP/('WARLAND_'+name+'_RP')
            atlas=load(pack/'textures/item_texture.json')['texture_data']
            for piece in pieces:
                rel=atlas[piece]['textures']
                self.assertEqual(rel,'textures/items/'+piece)
                with Image.open(pack/(rel+'.png')) as image:
                    self.assertEqual(image.size,(16,16))
                    self.assertEqual(image.mode,'RGBA')
                    self.assertEqual({color[3] for _,color in image.getcolors()},{0,255})
                    self.assertLessEqual(len(image.getcolors()),8)
                    self.assertEqual(image.getpixel((0,0))[3],0)
                    unique.add(image.tobytes())
        self.assertEqual(len(unique),33)

    def test_market_routes_and_native_indices(self):
        ui=load(ART/'ui/warland_book.json')
        routes={k:v for d in ui['route']['controls'] for k,v in d.items()}
        for key,tag in [('shop','WL $ '),('purchase','WL ! ')]:
            self.assertIn(tag,str(routes['normal@server_form.long_form']))
            self.assertIn(tag,str(routes[key+'@warland_book.'+key]))
        for stall in ('Salud','Provisiones','Estilo'):
            self.assertIn('WL $ '+stall,str(ui['shop']))
        self.assertEqual(ui['offer']['size'][1],40)
        self.assertIn('#form_button_texture',str(ui['offer']))
        self.assertIn('Cerrar',str(ui['offer']))
        yes,no=map(first,ui['buy']['controls'])
        self.assertIn('Confirmar',str(yes['bindings']))
        self.assertIn('Cancelar',str(no['bindings']))
        self.assertEqual(yes['offset'][1],0)
        self.assertEqual(no['offset'][1],-1)
        for control in (yes,no):
            self.assertIn('button.form_button_click',str(control))
        self.assertIn('Saldo final', (BP/'WARLAND_BP/scripts/market-sales.js').read_text(encoding='utf8'))

    def test_withdrawal_on_short_screens(self):
        cash = load(ART / 'ui/warland_cash.json')

        def children(node):
            return {name: value for entry in node['controls'] for name, value in entry.items()}

        for variant in ('withdraw', 'withdraw_compact'):
            with self.subTest(variant=variant):
                panel = cash[variant]
                width, height = panel['size']
                self.assertLessEqual(width, 320)
                self.assertLessEqual(height, 180)
                controls = children(panel)
                for name, part in controls.items():
                    x, y = part['offset']
                    w, h = part['size']
                    self.assertTrue(0 <= x < x+w <= width and 0 <= y < y+h <= height, name)
                field = first(controls['form_input']['controls'][0])
                self.assertEqual(field['collection_index'], 0)
                self.assertEqual(children(controls['balance'])['text']['collection_index'], 1)
                occupied = []
                for name in ['close', 'deposit_tab', 'withdraw_tab', 'form_input', 'confirm'] + [
                        'snapshot_' + str(i) for i in range(36)]:
                    item = controls[name]
                    x, y = item['offset']
                    w, h = item['size']
                    for a, b, c, d in occupied:
                        self.assertTrue(x+w <= a or x >= c or y+h <= b or y >= d, name)
                    occupied.append((x, y, x+w, y+h))
                for i in range(36):
                    slot = children(controls['snapshot_' + str(i)])
                    image, = slot['icon']['controls']
                    self.assertEqual(list(image), ['image@warland_cash.snapshot_sprite'])
                    icon = first(image)
                    self.assertEqual(icon['$snapshot_index'], 2 + 3*i)
                    count = children(slot['count'])['quantity']
                    # The third label is reserved for the localized name.
                    self.assertEqual(icon['collection_index'], 2 + 3*i)
                    self.assertEqual(count['collection_index'], 3 + 3*i)
                    self.assertGreaterEqual(count['size'][0], 12)
                    self.assertGreaterEqual(count['size'][1], 10)

    def test_inventory_sprite_layers(self):
        cash = load(ART / 'ui/warland_cash.json')
        book = load(ART / 'ui/warland_book.json')
        cell = next(c['item'] for c in book['inspect_slot']['controls'] if 'item' in c)
        for panel, collection in ((cell, 'form_buttons'), (cash['snapshot_sprite'], 'custom_form')):
            images = {k: v for row in panel['controls'] for k, v in row.items()}
            self.assertEqual(set(images), {'paper', 'frame', 'still'})
            for image in images.values():
                self.assertEqual(image['bindings'][0]['binding_collection_name'], collection)
                if collection == 'custom_form':
                    self.assertEqual(image['collection_index'], '$snapshot_index')
                else:
                    self.assertNotIn('collection_index', image)
            self.assertNotIn('uv_size', images['still'])
            self.assertEqual(images['frame']['uv'], [0, 0])
            self.assertEqual(images['frame']['uv_size'], [16, 16])
            match = images['frame']['bindings'][-1]['source_property_name']
            self.assertIn('textures/blocks/sea_lantern', match)
            self.assertIn('textures/blocks/portal', match)
            self.assertEqual(images['still']['bindings'][-1]['source_property_name'], '(not ' + match + ')')
            self.assertIn('textures/ui/loom_banner_empty', str(images['paper']['bindings']))
            self.assertLess(images['paper']['layer'], images['still']['layer'])
            self.assertTrue((ART / (images['paper']['texture'] + '.png')).is_file())

    def test_deposit_slot_mapping_and_short_screen(self):
        cash = load(ART / 'ui/warland_cash.json')

        def children(node):
            return {name: value for entry in node['controls'] for name, value in entry.items()}

        for variant in ('deposit', 'deposit_compact'):
            with self.subTest(variant=variant):
                panel = cash[variant]
                width, height = panel['size']
                self.assertLessEqual(width, 320)
                self.assertLessEqual(height, 180)
                parts = children(panel)
                occupied = []
                for name, part in parts.items():
                    x, y = part['offset']
                    w, h = part['size']
                    self.assertTrue(0 <= x < x+w <= width and 0 <= y < y+h <= height, name)
                    if name in ('bg', 'header', 'balance_frame'):
                        continue
                    for a, b, c, d in occupied:
                        self.assertTrue(x+w <= a or x >= c or y+h <= b or y >= d, name)
                    occupied.append((x, y, x+w, y+h))
                for section, collection, cols, rows in (
                        ('deposit_grid', 'container_items', 4, 4),
                        ('player_grid', 'inventory_items', 9, 3),
                        ('hotbar', 'hotbar_items', 9, 1)):
                    grid = parts[section]
                    template = cash[grid['grid_item_template'].split('.')[-1] + '@common.container_item']
                    self.assertEqual(grid['collection_name'], collection)
                    self.assertEqual(template['$item_collection_name'], collection)
                    self.assertEqual(grid['grid_dimensions'], [cols, rows])
                    a, b = template.get('size', [18, 18])
                    self.assertEqual(grid['size'], [cols*a, rows*b])
                for name, slot in (('confirm', 16), ('withdraw_tab', 17),
                                   ('instruction', 24), ('balance', 25)):
                    item = first(parts[name]['controls'][0])
                    self.assertEqual(item['collection_index'], slot)
                    self.assertEqual(item['size'][0], parts[name]['size'][0])
                    if slot < 24:
                        self.assertEqual(item['size'], parts[name]['size'])
                tab = children(parts['withdraw_tab'])['action']
                self.assertEqual(children(tab)['press']['size'], tab['size'])

    def test_modal_routing_excludes_vanilla_and_cash_from_team(self):
        # Evaluate the actual simple subtraction bindings in the generated RP.
        cash=load(ART/'ui/warland_cash.json')
        def allows(node,title):
            import re
            match=next(b['source_property_name'] for b in node['bindings'] if b.get('target_property_name')=='#visible')
            inverse=match.startswith('(not ')
            if inverse:match=match[5:-1]
            key=re.fullmatch(r"\(\(#title_text - '([^']+)'\) = #title_text\)",match).group(1)
            return (title.replace(key,'')==title)!=inverse
        a,b=cash['dispatch']['controls']
        other=a['other']
        for pocket in (False,True):
            for title,want in [('WL_TEAM|Nuevo equipo','team'),('WL_TEAM|Renombrar equipo','team'),
                    ('WL_TEAM|Añadir color','team'),('WL_CASH_WITHDRAW','cash_compact' if pocket else 'cash'),
                    ('WL_VALUE|Intervalo en horas · 1–720','amount'),('Programación · Meteorito','standard'),('Nuevo equipo','standard'),('Otra ventana','standard')]:
                visible=[]
                if allows(b['team@warland_book.name_editor'],title):visible.append('team')
                if allows(other,title):
                    for row in other['controls']:
                        key,definition=next(iter(row.items()))
                        if key=='input_choice':
                            if allows(definition,title):
                                for option in definition['controls']:
                                    branch,node=next(iter(option.items()))
                                    if allows(node,title):visible.append(branch.split('@')[0])
                            continue
                        name,target=key.split('@')
                        if definition.get('ignored')==('$pocket_screen' if pocket else '(not $pocket_screen)'):continue
                        node=definition if name=='standard' else cash[target.split('.')[-1]]
                        if allows(node,title):visible.append(name)
                self.assertEqual(visible,[want],(title,pocket))

    def test_reader_offer_three_lines(self):
        # A title and a wrapped price occupy three 10-unit Mojangles lines.
        ui=load(ART/'ui/warland_book.json')
        hit=first(ui['reader_option']['controls'][0])
        caption=next(c['caption'] for c in hit['controls'] if 'caption' in c)
        self.assertGreaterEqual(caption['size'][1],3*10*caption['font_scale_factor'])
        self.assertGreaterEqual(caption['offset'][1],0)
        self.assertLessEqual(caption['offset'][1]+caption['size'][1],hit['size'][1])

    def test_reader_fits_desktop_scroll(self):
        # On desktop the 276 unit panel leaves 265 for the scrolling content.
        ui=load(ART/'ui/warland_book.json')
        fields={k:v for row in ui['reader_body']['controls'] for k,v in row.items()}
        wrapper=ui['reader_option']
        hit=first(wrapper['controls'][0])
        for part in [hit,wrapper,ui['reader_body'],*fields.values()]:
            self.assertLessEqual(part['offset'][0]+part['size'][0],265)
        for child in hit['controls']:
            obj=first(child)
            self.assertLessEqual(obj['offset'][0]+obj['size'][0],hit['size'][0])
        self.assertEqual(fields['options']['factory']['control_ids']['button'],'warland_book.reader_option')

    def test_layout(self):
        ui = load(ART / 'ui/warland_book.json')
        self.assertNotIn('name_input@common.text_edit_box',ui)
        router=load(ART/'ui/server_form.json')['main_screen_content']['controls'][0]['server_form_factory']['control_ids']
        self.assertEqual(router['custom_form'],'@warland_cash.dispatch')
        self.assertIn('standard@server_form.custom_form',str(load(ART/'ui/warland_cash.json')['dispatch']))
        self.assertNotIn('swatch',ui)
        self.assertNotIn('Elige el color',str(ui))
        self.assertNotIn('Tinta ',str(ui))
        self.assertIn('Elegir color',str(ui['name_editor']))
        stats = [first(s) for s in ui['action']['controls'] if next(iter(s)).startswith('stat')]
        self.assertEqual(len(stats), 6)
        positions = [(s['offset'][0], s['offset'][1]+i+9) for i,s in enumerate(stats)]
        self.assertEqual(len(set(positions)), 6)
        self.assertTrue(all(43<=y<=110 for x,y in positions))
        self.assertIn('rows@common.scrolling_panel',str(ui['list']))
        self.assertEqual(ui['scroll_rows']['factory']['control_ids']['button'],'warland_book.entry')
        self.assertIn('button.form_button_click',str(ui['entry']))
        self.assertNotIn('server_form.generated_contents',str(ui['name_editor']))
        field=ui['team_field@common.text_edit_box']
        self.assertNotIn('NumberChars',str(field))
        self.assertEqual(field['$text_edit_box_grid_collection_name'],'custom_form')
        self.assertEqual(field['$text_edit_box_content_binding_name'],'#custom_input_text')
        self.assertEqual(str(ui['name_editor']).count('input@warland_book.team_field'),1)
        prompt=next(c['field'] for c in ui['name_editor']['controls'] if 'field' in c)
        self.assertEqual(prompt['controls'][0]['input@warland_book.team_field']['collection_index'],0)
        self.assertEqual(prompt['anchor_from'],'top_left')
        self.assertLessEqual(prompt['offset'][1]+prompt['size'][1],137)
        routes=load(ART/'ui/warland_cash.json')['dispatch']['controls']
        self.assertEqual(len(routes),2)
        fallback,team=routes[0]['other'],routes[1]['team@warland_book.name_editor']
        self.assertFalse(fallback['visible'])
        self.assertFalse(team['visible'])
        match=fallback['bindings'][-1]['source_property_name']
        self.assertEqual(match,"((#title_text - 'WL_TEAM|') = #title_text)")
        self.assertEqual(team['bindings'][-1]['source_property_name'],'(not '+match+')')
        self.assertNotIn('server_form.custom_form',str(ui['name_editor']))
        self.assertEqual(str(routes).count('standard@server_form.custom_form'),1)
        generic=fallback['controls'][0]['input_choice']
        standard=generic['controls'][0]['standard@server_form.custom_form']
        amount=generic['controls'][1]['amount@warland_book.value_editor']
        self.assertFalse(standard['visible'])
        self.assertFalse(amount['visible'])
        rule=standard['bindings'][-1]['source_property_name']
        self.assertEqual(rule,"((#title_text - 'WL_VALUE|') = #title_text)")
        self.assertEqual(amount['bindings'][-1]['source_property_name'],'(not '+rule+')')
        self.assertEqual(str(ui['value_editor']).count('button.submit_custom_form'),2)
        self.assertFalse(generic['visible'])
        self.assertEqual(generic['bindings'][-1]['source_property_name'],"((#title_text - 'WL_CASH_WITHDRAW') = #title_text)")
        self.assertIn("(#title_text - 'WL_TEAM|')",str(ui['name_editor']))
        self.assertEqual(str(ui['name_editor']).count('button.submit_custom_form'),2)
        self.assertIn('Eliminar',str(ui['action']))
        entry=ui['entry']['controls'][1]['zone']
        delete=entry['controls'][1]['delete']
        self.assertGreaterEqual(delete['offset'][0],103)
        self.assertLessEqual(delete['offset'][0]+delete['size'][0],168)
        actions={k:v for child in ui['action']['controls'] for k,v in child.items()}
        self.assertNotIn("'Eliminar'",str(actions['primary']))
        direct=actions['delete_plot']
        self.assertIn("'Eliminar'",str(direct['bindings']))
        self.assertEqual(direct['offset'][1],-6)
        primary=direct['controls'][1]['hit']
        self.assertEqual(primary['offset'][0]+primary['size'][0],292)
        for hit in (primary,delete):
            self.assertIn('button.form_button_click',str(hit))
            self.assertLessEqual(max(hit['size']),20)
            self.assertNotIn('label',str(hit))
            self.assertEqual([next(iter(c)) for c in hit['controls']],['rest','over','down'])
            for state in hit['controls']:
                icon=first(state)
                self.assertEqual(icon['texture'],'textures/ui/bitacora/close')
                self.assertLessEqual(max(icon['size']),16)
                self.assertGreater(icon['color'][0],max(icon['color'][1:]))
        self.assertNotIn('color',ui['sheet']['controls'][3]['close']['controls'][-1]['quit'])
        self.assertIn('button.submit_custom_form',str(ui['name_editor']))
        self.assertNotIn('warland.libro.',str(ui))
        for child in ui['recipe']['controls']:
            name,node=next(iter(child.items()))
            if name.startswith('sheet_'):
                with Image.open(ART/(node['texture']+'.png')) as frame:
                    self.assertEqual(frame.size,(306,174))
        self.assertNotIn('label',str(ui['recipe']))
        item = load(BP / 'WARLAND_BP/items/administracion.json')['minecraft:item']['components']
        self.assertIn('warland_bitacora',str(item['minecraft:icon']))
        icon = load(ART / 'textures/item_texture.json')['texture_data']['warland_bitacora']['textures']
        self.assertEqual(icon,'textures/ui/bitacora/stick')
        self.assertTrue((ART / (icon+'.png')).exists())

    def test_creature_strips(self):
        art=ART / 'textures/ui/bitacora'
        frames=load(ART/'ui/warland_book.json')['motion']
        strips=list(art.glob('motion_*.png'))
        self.assertEqual(len(strips),26)
        for strip in strips:
            for prefix in ['mob_', 'locked_mob_']:
                with Image.open(art / strip.name.replace('motion_',prefix)) as poster:
                    self.assertIsNotNone(poster.getbbox(), strip)
        for file in strips:
            with Image.open(file) as im:
                w=frames['frame_step']
                self.assertGreaterEqual(w,96)
                self.assertLessEqual(im.width,2048)
                if file.stem=='motion_ghostskull':self.assertGreater(im.getpixel((w//2,int(.7*w)))[0],60)
                self.assertEqual(im.size,(frames['frame_count']*w,w))
                a=[im.crop((x,0,x+w,w)) for x in range(0,im.width,w)]
                self.assertTrue(all(p.getbbox() for p in a),file)
                self.assertGreater(len(set(p.tobytes() for p in a)),4,file)

    def test_mob_hurt(self):
        table={k:t['events'] for f in RP.glob('*/sounds.json') for k,t in load(f)['entity_sounds']['entities'].items()}
        self.assertEqual(table['warland:thermal_creeper_prototype']['hurt']['sound'],'mob.creeper.say')
        self.assertEqual(table['warland:rastreador_prototype']['hurt']['sound'],'mob.spider.say')
        self.assertEqual(len([m for m,d in table.items() if m.startswith('warland:') and 'hurt' in d]),14)
    def test_screens(self):
        ui = load(HUD / 'ui/hud_screen.json')
        self.assertIn("- 'WL_GATE|'", json.dumps(ui))
        self.assertEqual(ui['wl_gate_frames']['frame_count'],32)
        self.assertEqual(ui['wl_gate_frames']['frame_step'],48)
        def walk(v):
            if isinstance(v,dict):
                if v.get('texture','').endswith('arrival-beta-emblem'):
                    yield v
                for child in v.values(): yield from walk(child)
            if isinstance(v,list):
                for child in v: yield from walk(child)
        self.assertEqual([node['uv_size'] for node in walk(ui)], [[2172,449]]*2)
        self.assertTrue((HUD / 'sounds/warland/past_cave_rumble.ogg').stat().st_size>1000)

    def test_portal_fills_screen_per_frame(self):
        ui = load(HUD / 'ui/hud_screen.json')
        controls = ui['root_panel']['modifications'][0]['value']
        gates = {key:obj for row in controls for key,obj in row.items() if key.startswith('wl_gate_')}
        for name in ('tienda','juegos','mundo','reserva'):
            for level in range(3):
                gate = gates[f'wl_gate_{name}{level}']
                self.assertIs(gate.get('keep_ratio'), False)
                self.assertEqual(gate['size'], ['100%','100%'])
                self.assertEqual(gate['uv_size'], [48,32])
                self.assertEqual(gate['uv'], '@hud.wl_gate_frames')

    def test_portal_assets(self):
        geo = load(LOBBY / 'models/blocks/portal.geo.json')['minecraft:geometry']
        for key,axis in zip(['tienda','juegos','mundo','reserva'], 'zxzx'):
            c = load(BP / f'WARLAND_Lobby_BP/blocks/gates/{key}.json')['minecraft:block']['components']
            self.assertFalse(c['minecraft:collision_box'])
            self.assertFalse(c['minecraft:selection_box'])
            shape = next(g for g in geo if g['description']['identifier']==c['minecraft:geometry'])
            self.assertEqual(shape['bones'][0]['cubes'][0]['size'], [4,16,16] if axis=='x' else [16,16,4])
            for ending,dims in [('',(16,512)),('_veil',(48*32,32))]:
                with Image.open(LOBBY / f'textures/blocks/wl_gate_{key}{ending}.png') as img:
                    self.assertEqual(img.size, dims)
                    self.assertLess(max(img.getextrema()[3]),255)
