"""Pruebas de la propuesta aislada. No generan ni publican paquetes."""
from pathlib import Path
import json, math, unittest, hashlib, runpy
R=Path(__file__).resolve().parent
A=json.loads((R/'void_scythe.animation.json').read_text())['animations']
OLD=json.loads((R.parent/'revision_15/void_scythe.animation.json').read_text())['animations']
C=json.loads((R/'barrido.config.json').read_text())
K=json.loads((R/'barrido.json').read_text())
class Estudio(unittest.TestCase):
 def test_reposos_y_arte(self):
  for v in ['first','third']:
   n='animation.warland_venue.scythe.held_'+v+'_person';self.assertEqual(A[n],OLD[n])
  old=json.loads((R.parent/'revision_15/guadana.bbmodel').read_text());new=json.loads((R/'guadana.bbmodel').read_text())
  for k in ['elements','groups','outliner','textures','resolution']:self.assertEqual(old[k],new[k],k)
  self.assertEqual((R/'void_scythe.geo.json').read_bytes(),(R.parent/'revision_15/void_scythe.geo.json').read_bytes())
 def test_extremos_cero(self):
  for view in ['first','third']:
   bone=A['animation.warland_venue.scythe.attack_'+view+'_person']['bones']['scythe_pose']
   for channel in ['rotation','position']:
    keys=sorted(bone[channel].items(),key=lambda x:float(x[0]))
    self.assertEqual(list(map(float,keys[0][1])),[0,0,0]);self.assertEqual(list(map(float,keys[-1][1])),[0,0,0])
 def test_cruce_un_sentido_sin_adelantar_retorno(self):
  end=C['phases']['prepare']+C['phases']['sweep']
  k=[x for x in K[0]['keys'] if C['phases']['prepare']<=x['time']<=end]
  for a,b in zip(k,k[1:]):
   self.assertGreaterEqual(b['study_position'][0],a['study_position'][0]);self.assertLessEqual(b['study_roll'],a['study_roll'])
  hold=[x for x in K[0]['keys'] if end<=x['time']<=end+C['follow_through']]
  for k in hold:self.assertEqual(k['position'],hold[0]['position'])
 def test_rotacion_exportada_sin_saltos(self):
  for view in ['first','third']:
   vals=A['animation.warland_venue.scythe.attack_'+view+'_person']['bones']['scythe_pose']['rotation'];keys=sorted(vals,key=float)
   for a,b in zip(keys,keys[1:]):
    self.assertLess(max(abs(float(x)-float(y)) for x,y in zip(vals[a],vals[b])),35)
 def test_propuesta_bp_limitada(self):
  previous=json.loads((R.parents[3]/'addon/behavior_packs/items/void_scythe.json').read_text());new=json.loads((R/'propuesta_item.json').read_text())
  self.assertEqual(new['minecraft:item']['components'].pop('minecraft:can_destroy_in_creative'),{'value':False});self.assertEqual(previous,new)
 def test_cooldown_y_fases(self):
  c=json.loads((R/'propuesta_item.json').read_text())['minecraft:item']['components']
  self.assertEqual(c['minecraft:cooldown']['duration'],c['minecraft:swing_duration']['value']);self.assertEqual(c['minecraft:cooldown']['duration'],.70)
  self.assertAlmostEqual(sum(C['phases'].values()),1);self.assertLess(C['follow_through'],C['phases']['recover'])
if __name__=='__main__':unittest.main()
