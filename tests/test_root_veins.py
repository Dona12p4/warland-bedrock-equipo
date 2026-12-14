import json,unittest,subprocess
from pathlib import Path

class Raices(unittest.TestCase):
 def test_season_and_geology(self):
  subprocess.run(['node','tests/root-veins.mjs'],check=True)

 def test_models(self):
  rp=Path('packs/resource_packs/WARLAND_Lobby_RP')
  bp=Path('packs/behavior_packs/WARLAND_BP')
  def parse(p):return json.loads(p.read_text(encoding='utf8'))
  for p in (bp/'blocks/raiz').glob('*.json'):
   block=parse(p)['minecraft:block']['components']
   model=parse(rp/'models/blocks'/f'{p.stem}.geo.json')['minecraft:geometry'][0]
   self.assertEqual(model['description']['identifier'],block['minecraft:geometry'])
   cubes=model['bones'][0]['cubes']
   hanging=p.stem in ('ambar_colgante','trenza_viva','barba_de_raiz','brote_de_cuna')
   for i,c in enumerate(cubes):
    for a in cubes[:i]:
     for axis in range(3):
      if any(min(c['origin'][j]+c['size'][j],a['origin'][j]+a['size'][j])<=max(c['origin'][j],a['origin'][j])+1e-6 for j in range(3) if j!=axis):continue
      for side in (0,1):
       if not hanging and axis==2 and side==1:continue # buried in full stone
       def coord(q):return q['origin'][axis]+side*q['size'][axis]
       self.assertGreaterEqual(abs(coord(c)-coord(a)),.125-1e-6,(p.name,i,axis,side))
   if p.stem in ('ambar_en_raiz','ambar_colgante'):
    entries=parse(bp/block['minecraft:loot'])['pools'][0]['entries']
    self.assertEqual(len(entries),5)
    self.assertEqual(entries[0]['conditions'],[{'condition':'match_tool','item':'minecraft:netherite_pickaxe'}])
   if hanging:
    self.assertFalse(block['minecraft:collision_box'])
    self.assertEqual(block['minecraft:light_dampening'],0)
    self.assertIn('minecraft:placement_filter',block)
    self.assertLess(block['minecraft:selection_box']['size'][0],16)
   else:self.assertEqual(cubes[0]['size'],[16,16,16])
   for c in cubes:
    if hanging:
     for i,lo in enumerate([-8,0,-8]):
      self.assertGreaterEqual(c['origin'][i],lo)
      self.assertLessEqual(c['origin'][i]+c['size'][i],lo+16)
    else:
     self.assertLessEqual(c['origin'][2],-8)
     self.assertGreaterEqual(c['origin'][2]+c['size'][2],-8)
    for face in c['uv'].values():
     self.assertIn(face['material_instance'],block['minecraft:material_instances'])
   self.assertTrue((bp/block['minecraft:loot']).is_file())
  for name in ['capucha','grebas','botas','coraza']:
   asset=name+'_raiz'
   item=parse(bp/'items'/f'{asset}.json')['minecraft:item']
   a=parse(rp/'attachables'/f'{asset}.json')['minecraft:attachable']['description']
   g=parse(rp/'models/entity'/f'{asset}.geo.json')['minecraft:geometry'][0]
   self.assertEqual(a['identifier'],item['description']['identifier'])
   self.assertEqual(a['geometry']['default'],g['description']['identifier'])
   self.assertTrue((rp/(a['textures']['default']+'.png')).exists())
