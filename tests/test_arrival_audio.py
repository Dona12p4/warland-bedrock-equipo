import json
from pathlib import Path
import shutil
import subprocess
import unittest

ROOT=Path(__file__).resolve().parents[1]
RP=ROOT/'packs/resource_packs/WARLAND_Lobby_RP'

class ArrivalAudioTests(unittest.TestCase):
 def test_two_arrangements_keep_existing_camera_and_finite_player_hide(self):
  result=subprocess.check_output(['node','--input-type=module','-e',"import {ARRIVAL_AUDIO,arrivalVariant} from './packs/behavior_packs/WARLAND_Lobby_BP/scripts/arrival-audio-policy.js';import {ARRIVAL} from './packs/behavior_packs/WARLAND_Lobby_BP/scripts/arrival-policy.js';console.log(JSON.stringify({variants:ARRIVAL_AUDIO,reveal:ARRIVAL.reveal,total:ARRIVAL.ticks,fallback:arrivalVariant('invalid')}));"],cwd=ROOT,text=True)
  d=json.loads(result);animations=json.loads((RP/'animations/arrival_player.json').read_text())['animations']
  self.assertEqual(d['fallback'],'reverse')
  self.assertEqual(d['variants']['reverse']['intro'],0)
  self.assertLessEqual(d['variants']['drama']['intro'],30)
  self.assertEqual(animations['animation.warland.arrival.hidden_intro']['animation_length'],(d['reveal']+d['variants']['drama']['intro'])/20)
  self.assertFalse(animations['animation.warland.arrival.hidden_intro']['loop'])
  self.assertEqual(d['total'],222,'Do not lengthen the approved descent to fit a 31-second track')

 def test_intro_covers_full_viewport_and_has_explicit_off_packet(self):
  hud=json.loads((ROOT/'packs/resource_packs/WARLAND_UmbralLoading_RP/ui/hud_screen.json').read_text())
  controls=[c for m in hud['root_panel']['modifications'] for c in m.get('value',[]) if isinstance(c,dict)]
  intro=next(c['warland_arrival_intro'] for c in controls if 'warland_arrival_intro' in c)
  self.assertEqual(intro['size'],['100%','100%'])
  self.assertEqual(intro['controls'][0]['black']['size'],['100%','100%'])
  visible=intro['bindings'][1]['source_property_name']
  self.assertEqual(visible,"(#hud_title_text_string = 'WL_ARRIVAL|INTRO')")
  self.assertGreater(intro['layer'],250)

 @unittest.skipUnless(shutil.which('ffprobe'),'FFprobe required for local prepared assets')
 def test_game_audio_durations_and_music_independence(self):
  definitions=json.loads((RP/'sounds/sound_definitions.json').read_text())['sound_definitions']
  for key,duration in [('reverse',8),('impact',3.1),('drama',12.3)]:
   with self.subTest(key=key):
    definition=definitions['warland.arrival.'+key];self.assertEqual(definition['category'],'ui')
    sound=definition['sounds'][0];self.assertFalse(sound['is3D']);self.assertFalse(sound['stream'])
    asset=RP/(sound['name']+'.ogg')
    if not asset.exists():self.skipTest('Run python tools/prepare_arrival_audio.py --download to materialize licensed assets locally')
    data=json.loads(subprocess.check_output(['ffprobe','-v','error','-show_entries','format=duration','-of','json',str(asset)]))
    self.assertAlmostEqual(float(data['format']['duration']),duration,delta=.03)
    self.assertLess(asset.stat().st_size,250000)
  self.assertNotIn('warland.arrival.wind_saved',definitions,'Deep wind is saved, not added without the user asking')

if __name__=='__main__':unittest.main()
