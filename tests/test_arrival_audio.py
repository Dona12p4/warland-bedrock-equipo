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
  self.assertEqual(d['variants']['drama']['intro'],124)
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
  self.assertEqual(visible,"((#hud_title_text_string = 'WL_ARRIVAL|INTRO') or (#hud_title_text_string = 'WL_ARRIVAL|INTRO_DEATH'))")
  self.assertGreater(intro['layer'],250)

 def test_logo_follows_per_title_alpha_only(self):
  hud=json.loads((ROOT/'packs/resource_packs/WARLAND_UmbralLoading_RP/ui/hud_screen.json').read_text())
  controls=[c for m in hud['root_panel']['modifications'] for c in m.get('value',[]) if isinstance(c,dict)]
  self.assertNotIn('arrival-beta-emblem',str(controls))
  title=hud['hud_title_text']
  self.assertEqual(title['alpha'],'@hud.anim_title_text_alpha_in')
  self.assertTrue(title['propagate_alpha'])
  contents={key:value for c in title['controls'] for key,value in c.items()}
  logo=contents['warland_arrival_intro_logo']
  graphic=contents['warland_arrival_emblem']
  self.assertLessEqual(float(logo['size'][0][:-1]),45)
  self.assertLessEqual(logo['max_size'][0],300);self.assertTrue(logo['keep_ratio'])
  self.assertLessEqual(float(graphic['size'][0][:-1]),40);self.assertLessEqual(graphic['max_size'][0],260)
  self.assertTrue(graphic['propagate_alpha'])
  self.assertEqual(logo['texture'],graphic['controls'][0]['logo']['texture'])
  for panel,packet in [(logo,'INTRO'),(graphic,'BETA')]:
   self.assertEqual(panel['bindings'][1]['source_property_name'],f"(#hud_title_text_string = 'WL_ARRIVAL|{packet}')")
   self.assertNotIn('alpha',panel)
  standard=contents['standard_titles']
  self.assertNotIn('alpha',standard)
  for panel in [standard]+[next(iter(c.values())) for c in standard['controls']]:
   expression=next(b['source_property_name'] for b in panel['bindings'] if b.get('target_property_name')=='#visible')
   self.assertEqual(expression.count('('),expression.count(')'),expression)
   self.assertIn("#hud_title_text_string - 'WL_'",expression)

 def test_arrival_emblem_uses_readable_transparent_png(self):
  from PIL import Image
  root=ROOT/'packs/resource_packs/WARLAND_UmbralLoading_RP'
  hud=json.loads((root/'ui/hud_screen.json').read_text(encoding='utf8'))
  def find(o):
   if isinstance(o,dict):
    if 'warland_arrival_emblem' in o:return o['warland_arrival_emblem']
    for value in o.values():
     result=find(value)
     if result:return result
   elif isinstance(o,list):
    for value in o:
     result=find(value)
     if result:return result
  emblem=find(hud);self.assertEqual(emblem['controls'][0]['logo']['type'],'image')
  image=Image.open(root/(emblem['controls'][0]['logo']['texture']+'.png'))
  self.assertEqual(image.mode,'RGBA');self.assertEqual(image.getextrema()[3],(0,255))
  self.assertGreater(image.width,1000);self.assertGreater(image.width/image.height,2.8);self.assertLess(image.width/image.height,3.2)

 @unittest.skipUnless(shutil.which('ffprobe'),'FFprobe required for local prepared assets')
 def test_game_audio_durations_and_music_independence(self):
  definitions=json.loads((RP/'sounds/sound_definitions.json').read_text())['sound_definitions']
  for key,duration in [('reverse',8),('impact',3.1),('drama',17.3)]:
   with self.subTest(key=key):
    definition=definitions['warland.arrival.'+key];self.assertEqual(definition['category'],'ui')
    sound=definition['sounds'][0];self.assertFalse(sound['is3D']);self.assertFalse(sound['stream'])
    asset=RP/(sound['name']+'.ogg')
    if not asset.exists():self.skipTest('Run python tools/prepare_arrival_audio.py --download to materialize licensed assets locally')
    data=json.loads(subprocess.check_output(['ffprobe','-v','error','-show_entries','format=duration','-of','json',str(asset)]))
    self.assertAlmostEqual(float(data['format']['duration']),duration,delta=.03)
    self.assertLess(asset.stat().st_size,400000)
  self.assertNotIn('warland.arrival.wind_saved',definitions,'Deep wind is saved, not added without the user asking')

if __name__=='__main__':unittest.main()
