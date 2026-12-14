import json, subprocess, unittest
from pathlib import Path

BP=Path('packs/behavior_packs/WARLAND_BP')
RP=Path('packs/resource_packs/WARLAND_Lobby_RP')
def read(p):
    return json.loads(p.read_text(encoding='utf8'))

class Forja(unittest.TestCase):
    def test_calendar_and_existing_terrain(self):
        subprocess.run(['node','tests/forge.mjs'],check=True)

    def test_materials_and_recipes(self):
        atlas=read(RP/'textures/item_texture.json')['texture_data']
        terrain=read(RP/'textures/terrain_texture.json')['texture_data']
        for ore,raw,unit,needed in [('brasa','brasa_en_bruto','lingote_brasa',[]),('eco','geoda_eco','prisma_eco',['amethyst_shard']),('corona','opalo_corona','sello_corona',['gold_ingot']*2)]:
            name='veta_'+ore
            block=read(BP/'blocks/forja'/f'{name}.json')['minecraft:block']
            c=block['components']
            self.assertEqual(block['description']['identifier'],'warland:'+name)
            self.assertNotEqual(c.get('minecraft:collision_box'),False)
            path=terrain[c['minecraft:material_instances']['*']['texture']]['textures']
            self.assertTrue((RP/(path+'.png')).is_file())
            drops=read(BP/c['minecraft:loot'])['pools'][0]['entries']
            self.assertEqual({d['name'] for d in drops},{'warland:'+raw})
            rank=['brasa','eco','corona'].index(ore)
            self.assertEqual([d['conditions'][0]['item'] for d in drops],['warland:pico_'+m for m in ['raiz','brasa','eco','corona'][rank:]])
            self.assertNotIn('functions',drops[0])
            for d in drops[1:]:self.assertEqual(d['functions'],[{'function':'set_count','count':2}])
            for code in [raw,unit]:
                item=read(BP/'items'/f'{code}.json')['minecraft:item']
                self.assertEqual(item['description']['identifier'],'warland:'+code)
                self.assertTrue((RP/(atlas[code]['textures']+'.png')).is_file())
            r=read(BP/'recipes'/f'{unit}.json')
            if not needed:
                f=r['minecraft:recipe_furnace']
                self.assertEqual((f['input'],f['output']),('warland:'+raw,'warland:'+unit))
                self.assertCountEqual(f['tags'],['furnace','blast_furnace'])
            else:
                f=r['minecraft:recipe_shapeless']
                self.assertCountEqual([a['item'] for a in f['ingredients']],['warland:'+raw]+['minecraft:'+x for x in needed])
                self.assertEqual(f['result'],{'item':'warland:'+unit,'count':1})

    def test_wearables(self):
        atlas=read(RP/'textures/item_texture.json')['texture_data']
        for name,helm in [('brasa','casco'),('eco','yelmo'),('corona','diadema')]:
            for number,kind in enumerate([helm,'coraza','grebas','botas']):
                key=kind+'_'+name
                it=read(BP/'items'/f'{key}.json')['minecraft:item']
                c=it['components']
                self.assertEqual(c['minecraft:max_stack_size'],1)
                self.assertEqual(c['minecraft:wearable']['protection'],[3,8,6,3][number])
                self.assertEqual(c['minecraft:durability']['max_durability'],[407,592,555,481][number])
                self.assertTrue((RP/(atlas[key]['textures']+'.png')).is_file())
                attach=read(RP/'attachables'/f'{key}.json')['minecraft:attachable']['description']
                self.assertEqual(attach['identifier'],it['description']['identifier'])
                tex=(RP/(attach['textures']['default']+'.png')).read_bytes()
                self.assertEqual(tex[16:24],bytes.fromhex('0000008000000080'))
                g=read(RP/'models/entity'/f'{key}.geo.json')['minecraft:geometry'][0]
                self.assertEqual(attach['geometry']['default'],g['description']['identifier'])
                self.assertEqual({b['name'] for b in g['bones']},[{'head'},{'body','leftArm','rightArm'},{'rightLeg','leftLeg'},{'rightLeg','leftLeg'}][number])
                for bone in g['bones']:
                    for box in bone['cubes']:
                        self.assertGreater(min(box['size']),0)
                        self.assertEqual(len(box['uv']),6)
                        if key=='yelmo_eco':
                            x=box['origin'][0]
                            self.assertLessEqual(max(abs(x),abs(x+box['size'][0])),4.8)
                        for face in box['uv'].values():
                            for origin,size in zip(face['uv'],face['uv_size']):
                                self.assertGreaterEqual(origin,0)
                                self.assertLessEqual(origin+size,128)
