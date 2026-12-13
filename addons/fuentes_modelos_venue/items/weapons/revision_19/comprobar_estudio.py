"""Pruebas de la propuesta aislada. No generan ni publican paquetes."""
from pathlib import Path
import json, math, unittest, hashlib, runpy
R=Path(__file__).resolve().parent
A=json.loads((R/'void_scythe.animation.json').read_text())['animations']
OLD=json.loads((R.parent/'revision_16/void_scythe.animation.json').read_text())['animations']
C=json.loads((R/'barrido.config.json').read_text())
K=json.loads((R/'barrido.json').read_text())
class Estudio(unittest.TestCase):
 def test_reposos_y_arte(self):
  for v in ['first','third']:
   n='animation.warland_venue.scythe.held_'+v+'_person';self.assertEqual(A[n],OLD[n])
  old=json.loads((R.parent/'revision_16/guadana.bbmodel').read_text());new=json.loads((R/'guadana.bbmodel').read_text())
  for k in ['elements','groups','outliner','textures','resolution']:self.assertEqual(old[k],new[k],k)
  self.assertEqual((R/'void_scythe.geo.json').read_bytes(),(R.parent/'revision_16/void_scythe.geo.json').read_bytes())
 def test_extremos_cero(self):
  for view in ['first','third']:
   bone=A['animation.warland_venue.scythe.attack_'+view+'_person']['bones']['scythe_pose']
   for channel in ['rotation','position']:
    keys=sorted(bone[channel].items(),key=lambda x:float(x[0]))
    self.assertEqual(list(map(float,keys[0][1]['post'])),[0,0,0]);self.assertEqual(list(map(float,keys[-1][1]['post'])),[0,0,0])
 def test_plano_horizontal_y_media_vuelta(self):
  g=runpy.run_path(str(R/'calcular_barrido.py'));pre=g['mul'](g['mat']([-95,45,115]),g['rx'](-125));base=[160.67,-74.25,79.02]
  bone=A['animation.warland_venue.scythe.attack_first_person']['bones']['scythe_pose']['rotation']
  samples=[]
  for key,value in sorted(bone.items(),key=lambda kv:float(kv[0])):
   tm=float(key)
   if .3<=tm<=.6:
    d=list(map(float,value['post']));m=g['mul'](pre,g['mat']([base[0]-d[0],base[1]-d[1],base[2]+d[2]]))
    # +X tras art es normal de hoja; +Z es eje del mango después de Rx45.
    normal=[row[0] for row in m];shaft=[row[2] for row in m]
    self.assertLess(abs(shaft[1]),.00001);self.assertGreater(normal[1],.99999)
    yaw=g['state'](tm,'fp')[1];expected=[-math.cos(yaw*g['D']),0,math.sin(yaw*g['D'])]
    for actual,want in zip(shaft,expected):self.assertLess(abs(actual-want),.001)
    samples.append(yaw)
  self.assertAlmostEqual(samples[0],0);self.assertAlmostEqual(samples[-1],180)
  self.assertTrue(all(b>=a for a,b in zip(samples,samples[1:])))
 def test_rotacion_exportada_sin_saltos(self):
  for view in ['first','third']:
   vals=A['animation.warland_venue.scythe.attack_'+view+'_person']['bones']['scythe_pose']['rotation'];keys=sorted(vals,key=float)
   for a,b in zip(keys,keys[1:]):
    self.assertLess(max(abs(float(x)-float(y)) for x,y in zip(vals[a]['post'],vals[b]['post'])),35)
 def test_propuesta_bp_limitada(self):
  previous=json.loads((R.parent/'revision_17/propuesta_item.json').read_text());new=json.loads((R/'propuesta_item.json').read_text())
  self.assertEqual(new['minecraft:item']['components']['minecraft:can_destroy_in_creative'],{'value':False});self.assertEqual(previous,new)
 def test_cooldown_y_fases(self):
  c=json.loads((R/'propuesta_item.json').read_text())['minecraft:item']['components']
  self.assertEqual(c['minecraft:cooldown']['duration'],c['minecraft:swing_duration']['value']);self.assertEqual(c['minecraft:cooldown']['duration'],.70)
  self.assertAlmostEqual(sum(C['phases'].values()),1);self.assertEqual(C['sweep_degrees'],180)
if __name__=='__main__':unittest.main()
