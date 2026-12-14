import json, subprocess, sys, unittest
from pathlib import Path
from collections import deque
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'tools'))
from build_market_island import DEST, cells, edge, encode, GATE, legacy, upgrade
from build_market_sky import parts, bounds, model, shapes, blueprint
class MarketTests(unittest.TestCase):
 def test_sky_is_separate_and_repeatable(self):
  self.assertEqual((DEST.parents[2]/'scripts/market-sky.js').read_text(),blueprint())
  for name in shapes:
   self.assertEqual((DEST.parent/f'mercado_{name}.mcstructure').read_bytes(),model(name))
  from itertools import product
  seen=set()
  for name,blocks in parts():
   lo,hi=bounds(blocks)
   zone=set(product(*(range(a,b+1) for a,b in zip(lo,hi))))
   self.assertFalse(zone&seen,name)
   self.assertTrue(all(abs(x)>21 or abs(z)>16 for x,y,z in zone))
   self.assertTrue(all(-40<=x<40 and -40<=z<40 for x,y,z in zone))
   self.assertTrue(all(':' not in b and b not in ('air','barrier') for b in blocks.values()))
   self.assertTrue(any(b in ('shroomlight','sea_lantern') for b in blocks.values()))
   seen.update(zone)
  self.assertEqual(len(list(parts())),15)

 def test_sky_silhouettes_above_roofs_from_arrival(self):
  # Perspective along the -Z axis from the spawn pad. Count clear lines of sight.
  for name,blocks in list(parts())[:2]:
   visible=0
   for x,y,z in blocks:
    depth=10-z
    if abs(x)>depth or (y-1.65)/depth>.92:continue
    for i in range(1,28):
     row=10-i
     cx=round(x*i/depth)
     cy=int(1.65+(y+.5-1.65)*i/depth)
     if (cx,cy,row) in cells:break
    else:visible+=1
   self.assertGreater(visible,len(blocks)*.55,name)

 def test_structure_and_portal_access(self):
  self.assertEqual(DEST.read_bytes(),encode())
  # Inspect the actual collision map. Every route must use half-height rises at most.
  walk={}
  for x in range(-21,22):
   for z in range(-16,17):
    if not edge(x,z):continue
    self.assertIn((x,-1,z),cells)
    h=0
    for y in range(4):
     tile=cells.get((x,y,z),'air')
     if tile in ('barrier','dark_oak_fence'):h=None;break
     if tile not in ('air',GATE) and not tile.startswith('light_block_'):
      h=y+(.5 if tile.endswith('slab') else 1)
    if h is not None:walk[x,z]=h
  q=deque([(0,10)]);seen=set(q)
  while q:
   x,z=q.popleft()
   for pos in ((x+1,z),(x-1,z),(x,z+1),(x,z-1)):
    if pos not in seen and pos in walk and abs(walk[pos]-walk[x,z])<=.5:
     seen.add(pos);q.append(pos)
  for pt in [(-11,-3),(0,-3),(11,-3),(18,-2),(18,-3),(18,-1),(0,7)]:
   self.assertIn(pt,seen,pt)
 def test_gate_is_the_existing_passable_luminous_surface(self):
  block=json.loads((ROOT/'packs/behavior_packs/WARLAND_Lobby_BP/blocks/gates/tienda.json').read_text())['minecraft:block']
  self.assertEqual(GATE,block['description']['identifier'])
  self.assertFalse(block['components']['minecraft:collision_box'])
  self.assertGreater(block['components']['minecraft:light_emission'],0)
  self.assertFalse(any(v=='barrier' or 'light_block' in v for v in cells.values()))
  self.assertEqual(sum(t==GATE for t in cells.values()),15)
  for x in range(17,20):
   for z in range(-3,0):
    self.assertEqual(cells[x,0,z],'smooth_sandstone')
    for y in range(1,6):
     self.assertEqual(cells.get((x,y,z)),GATE if z==-2 else None)

 def test_upgrade_exact_and_no_change_outside_the_old_build(self):
  path=ROOT/'packs/behavior_packs/WARLAND_BP/scripts/market-upgrade.js'
  self.assertEqual(path.read_text(),upgrade())
  lines=upgrade().splitlines()
  palette=[x.removeprefix('minecraft:') for x in json.loads(lines[1].split('=',1)[1].strip(';'))]
  spans=json.loads(''.join(lines[2:]).split('=',1)[1].strip(';'))
  migrated=dict(legacy)
  for left,right,y,z,old,new in spans:
   for x in range(left,right+1):
    self.assertTrue(edge(x,z))
    self.assertEqual(migrated.get((x,y,z),'air'),palette[old])
    if palette[new]=='air':del migrated[x,y,z]
    else:migrated[x,y,z]=palette[new]
  self.assertEqual(migrated,cells)
  self.assertLess(len(spans),1300)

 def test_assets_resolve(self):
  base=ROOT/'packs/behavior_packs/WARLAND_BP'
  rp=ROOT/'packs/resource_packs/WARLAND_Lobby_RP'
  geo=json.loads((rp/'models/entity/mercado.geo.json').read_text())['minecraft:geometry']
  models={g['description']['identifier']:g['bones'][0]['cubes'] for g in geo}
  # Old identifiers stay registered for removing legacy entities after upgrade.
  self.assertEqual(len(models),9)
  for key,count in {'provisiones':4,'moneda':9,'salud':16,'estilo':19}.items():
   self.assertEqual(len(models['geometry.warland.mercado_'+key]),count)
  for f in (base/'entities/mercado').glob('*.json'):
   server=json.loads(f.read_text())['minecraft:entity']
   client=json.loads((rp/'entity/mercado'/(f.stem+'.entity.json')).read_text())['minecraft:client_entity']['description']
   self.assertEqual(server['description']['identifier'],client['identifier'])
   returning=f.stem=='retorno'
   tex=rp/(client['textures']['default']+('.tga' if returning else '.png'))
   self.assertTrue(tex.is_file())
   self.assertEqual(client['materials']['default'],'entity_emissive' if returning else 'entity_alphatest')
   if returning:
    data=tex.read_bytes()
    self.assertEqual(data[12:18],bytes([128,0,128,0,32,40]))
    self.assertEqual(len(data),18+128*128*4)
    colors=set()
    for y in range(44):
     for x in range(25):
      start=18+(y*128+x)*4
      blue,green,red,alpha=data[start:start+4]
      self.assertEqual(alpha,0)
      self.assertTrue(red>=green>blue)
      colors.add((red,green,blue))
    self.assertGreaterEqual(len(colors),4)
   for cube in models[client['geometry']['default']]:
    self.assertTrue(all(s>0 for s in cube['size']))
    for uv in cube['uv'].values():
     for i,v in enumerate(uv['uv']):
      self.assertTrue(0<=v<=256 and 0<=v+uv['uv_size'][i]<=256)
 def test_shopkeepers_rest_both_arms_at_their_sides(self):
  rp=ROOT/'packs/resource_packs/WARLAND_Lobby_RP'
  geo=json.loads((rp/'models/entity/mercado.geo.json').read_text())['minecraft:geometry']
  for name in ('salud','provisiones','estilo'):
   bone=next(m for m in geo if m['description']['identifier'].endswith('_'+name))['bones'][0]
   torso,head,left,right=bone['cubes'][:4]
   self.assertEqual(left['origin'][0]+left['size'][0],torso['origin'][0])
   self.assertEqual(right['origin'][0],torso['origin'][0]+torso['size'][0])
   for arm in [left,right]:
    x,y,z=arm['origin']
    w,h,d=arm['size']
    self.assertGreater(h,2*d)
    self.assertLessEqual(y+h,head['origin'][1])
    self.assertLessEqual(y,torso['size'][1]*.55)
    self.assertGreaterEqual(z,torso['origin'][2])
    self.assertLessEqual(z+d,torso['origin'][2]+torso['size'][2])
    self.assertNotIn('rotation',arm)

 def test_legacy_return_model_keeps_its_original_geometry(self):
  import math
  geom=json.loads((ROOT/'packs/resource_packs/WARLAND_Lobby_RP/models/entity/mercado.geo.json').read_text())
  body=next(g['bones'][0] for g in geom['minecraft:geometry'] if g['description']['identifier'].endswith('_retorno'))
  plane=next(b for b in body['cubes'] if b['size']==[50,88,4])
  self.assertEqual(plane['origin'],[-25,16,-2])
  self.assertEqual(body['pivot'],[0,0,0])
  # Historical asset only. No arch actor is spawned in the new island.
  theta=-math.radians(body['rotation'][1])
  self.assertAlmostEqual(-math.sin(.72)*math.cos(theta)-math.cos(.72)*math.sin(theta),0,places=4)
  pillars=[b for b in body['cubes'] if b['size']==[16,72,20]]
  self.assertEqual(len(pillars),2)
  self.assertEqual(sorted(b['origin'][0]+8 for b in pillars),[-33,33])
  for b in pillars:
   self.assertEqual(b['origin'][2]+10,0)
   self.assertNotIn('rotation',b)
 def test_map_policy_and_purchase_rules(self):
  subprocess.run(['node','--input-type=module','-e',"""
   import assert from 'node:assert/strict';
   import {inMarket,inPast,PAST} from './packs/behavior_packs/WARLAND_BP/scripts/past-policy.js';
   import {createAccount,marketPurchase} from './packs/behavior_packs/WARLAND_BP/scripts/warland3/domain.js';
   const player=(x,z,id=PAST.dimension)=>({location:{x,z},dimension:{id}});
   for(const x of [250,1274])assert(inPast(player(x,-783))&&!inMarket(player(x,-783)));
   assert(inMarket(player(4104,4114))&&!inPast(player(4104,4114)));
   assert(!inMarket(player(4104,4114,'minecraft:overworld')));
   const a=createAccount('1','Buyer',false,27),buy=(p,n,ref,free=false)=>marketPurchase(a,p,n,Date.now(),ref,free);
   assert.throws(()=>buy('trail',0,'one'));
   assert.throws(()=>buy('badge',-1,'x'));
   assert.throws(()=>buy('bad',1,'x'));
   buy('trail',24,'one');
   assert.throws(()=>buy('trail',0,'two',true));
   assert.throws(()=>buy('bread',4,'three'));
   buy('torch',3,'four');buy('bread',0,'five',true);
   assert.throws(()=>buy('bread',0,'five',true));
   assert.equal(a.balance,0);assert.equal(a.spentShop,27);assert.equal(a.pending.length,3);
  """],cwd=ROOT,check=True)
