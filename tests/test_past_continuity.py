import json, subprocess, unittest
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
ASSET='packs/resource_packs/WARLAND_UmbralLoading_RP/animations/pasado_coloso.animation.json'
class PastContinuityTests(unittest.TestCase):
 def test_music_lifecycle(self):
  subprocess.run(['node','tests/past_music_continuity.mjs'],cwd=ROOT,check=True,capture_output=True)
 def test_idle_and_approved_performance(self):
  old=json.loads(subprocess.check_output(['git','show','483d8c4:'+ASSET],cwd=ROOT))['animations']
  new=json.loads((ROOT/ASSET).read_text(encoding='utf8'))['animations']
  self.assertEqual(old['animation.warland.pasado.performance_v2'],new['animation.warland.pasado.performance_v2'])
  b=new['animation.warland.pasado.idle']['bones']
  self.assertGreater(max(v[1] for v in b['torso']['position'].values()),.8)
  self.assertEqual(b['torso']['position']['0.0'],b['torso']['position']['8.0'])
  for i in range(4):
   for joint in ['', '_mid','_tip']:
    left=b[f'left_finger{i}{joint}']['rotation'];right=b[f'right_finger{i}{joint}']['rotation']
    self.assertGreater(abs(right[2]),40);self.assertEqual(left,[right[0],-right[1],-right[2]])
 def test_heart_volume_tracks_player_slider_without_distance(self):
  s=json.loads((ROOT/'packs/resource_packs/WARLAND_UmbralLoading_RP/sounds/sound_definitions.json').read_text(encoding='utf8'))['sound_definitions']['warland.player.heart_break']
  self.assertEqual(s['category'],'player');self.assertFalse(s['sounds'][0]['is3D']);self.assertEqual(s['sounds'][0]['volume'],1)
