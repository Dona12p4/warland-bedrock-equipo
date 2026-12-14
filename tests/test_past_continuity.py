import hashlib, json, subprocess, unittest
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
ASSET='packs/resource_packs/WARLAND_UmbralLoading_RP/animations/pasado_coloso.animation.json'
class PastContinuityTests(unittest.TestCase):
 def test_glance_then_lift_then_purple_particles(self):
  clip=json.loads((ROOT/ASSET).read_text(encoding='utf8'))['animations']['animation.warland.pasado.performance_v2']
  bones=clip['bones']
  glance=bones['head']['rotation']
  self.assertLess(glance['2.0'][1],-15)
  self.assertGreater(glance['4.0'][1],15)
  for name in ['right_upper_arm','right_forearm','right_hand']:
   track=bones[name]['rotation']
   self.assertTrue(all(v==track['0.0'] for k,v in track.items() if float(k)<=4),name)
  self.assertLess(bones['right_upper_arm']['rotation']['6.0'][0],-20)
  self.assertLess(bones['right_forearm']['rotation']['8.0'][0],-60)
  self.assertTrue(all(not any(v) for k,v in bones['r4_orb']['scale'].items() if float(k)<=7))
  self.assertEqual(min(map(float,clip['particle_effects'])),7.35)
 def test_music_lifecycle(self):
  subprocess.run(['node','tests/past_music_continuity.mjs'],cwd=ROOT,check=True,capture_output=True)
 def test_idle_and_approved_performance(self):
  new=json.loads((ROOT/ASSET).read_text(encoding='utf8'))['animations']
  # The trusted skeletal take is independent of the emitter artwork and JSON number types.
  performance=new['animation.warland.pasado.performance_v2']
  approved=next(iter(json.loads((ROOT/'assets/colossus-motion/approved.animation.json').read_text())['animations'].values()))
  self.assertEqual(performance['bones'],{k:v for k,v in approved['bones'].items() if k!='root'})
  self.assertEqual(performance['animation_length'],568/30)
  self.assertEqual([performance['particle_effects'][t]['effect'] for t in ['7.35','14.4','14.51']],['power','unfurl','bracer'])
  b=new['animation.warland.pasado.idle']['bones']
  self.assertGreater(max(v[1] for v in b['torso']['position'].values()),.1)
  self.assertLessEqual(max(v[1] for v in b['torso']['position'].values()),.2)
  self.assertEqual(b['torso']['position']['0.0'],b['torso']['position']['24.0'])
  for i in range(4):
   for joint in ['', '_mid','_tip']:
    left=b[f'left_finger{i}{joint}']['rotation'];right=b[f'right_finger{i}{joint}']['rotation']
    self.assertGreater(abs(right[2]),40);self.assertEqual(left,[right[0],-right[1],-right[2]])
 def test_heart_volume_tracks_player_slider_without_distance(self):
  s=json.loads((ROOT/'packs/resource_packs/WARLAND_UmbralLoading_RP/sounds/sound_definitions.json').read_text(encoding='utf8'))['sound_definitions']['warland.player.heart_break']
  self.assertEqual(s['category'],'player');self.assertFalse(s['sounds'][0]['is3D']);self.assertEqual(s['sounds'][0]['volume'],1)
