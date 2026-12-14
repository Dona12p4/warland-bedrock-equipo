from pathlib import Path
import json, unittest

ROOT=Path(__file__).resolve().parents[1]/'packs'
BP=ROOT/'behavior_packs'
RP=ROOT/'resource_packs'

class UmbralGuideTests(unittest.TestCase):
    def test_residents(self):
        text=(BP/'WARLAND_Dark_BP/scripts/void-config.js').read_text(encoding='utf8')
        choices=json.loads(text[text.index('{'):text.rindex('}')+1])['population']['selectedHabitats']
        types=set()
        for row in choices.values():
            self.assertEqual(100,sum(row['weights'].values()))
            types.update(row['weights'])
            types.update(m[0] for m in row['minimums'])
        self.assertEqual({s for s in types if s.endswith('_creeper')},{'warland:'+n+'_creeper' for n in ['ghost','magma','sculk']})
        self.assertIn('warland:thermal_creeper_prototype',types)

    def test_spawn_rules(self):
        for kind,tag in [('ender','warped_forest'),('magma','nether_wastes'),('mummy','desert'),('skeleton','overworld')]:
            file=BP/'WARLAND_SelectedCreepers_BP/spawn_rules'/(kind+'_creeper.json')
            rules=json.loads(file.read_bytes())['minecraft:spawn_rules']['conditions']
            for rule in rules:
                tags={t['value'] for t in rule['minecraft:biome_filter']['all_of'] if t.get('operator','==')=='=='}
                self.assertIn(tag,tags)
                self.assertEqual('warland_overworld_difficulty' in tags,kind in ['mummy','skeleton'])

    def test_elbows(self):
        a=json.loads((RP/'WARLAND_Shadow_RP/animations/shadow_boss.animation.json').read_bytes())['animations']
        for attack,which in [('attack',['right']),('attack_left',['left']),('attack_double',['right','left']),('attack_thrust',['right','left'])]:
            clip=a['animation.warland.shadow_boss.'+attack]
            for side in which:
                curve=clip['bones'][side+'_forearm']['rotation']
                self.assertEqual(curve['0'],[0,0,0])
                self.assertEqual(curve[str(clip['animation_length'])],[0,0,0])
                self.assertLess(min(v[0] for v in curve.values()),-55)
                self.assertTrue(any(-18 < v[0] < -3 for v in curve.values()))

    def test_visible_names(self):
        guide=(BP/'WARLAND_BP/scripts/bitacora-guide.js').read_text(encoding='utf8')
        for loc in ['es_ES','es_MX','en_US']:
            all_lang='\n'.join(p.read_text(encoding='utf-8-sig') for p in RP.glob('*/texts/'+loc+'.lang'))
            for id,title in [('rastreador_prototype','Cucaracha Umbral'),('apagavelas_prototype','Espectro'),('garganta_abierta_prototype','Aullador'),('coloso_pasivo','Titán')]:
                self.assertIn('entity.warland:'+id+'.name='+title,all_lang)
                self.assertIn("'warland:"+id+"','"+title+"'",guide)
