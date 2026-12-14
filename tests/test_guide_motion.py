import subprocess
from pathlib import Path
import unittest
import json
from PIL import Image

ROOT=Path(__file__).resolve().parents[1]

class GuideMotionTests(unittest.TestCase):
    def test_private_pulses_follow_route_at_multiple_frame_rates(self):
        result=subprocess.run(['node','tests/past_guide_motion.mjs'],cwd=ROOT,capture_output=True,text=True)
        self.assertEqual(result.returncode,0,result.stdout+result.stderr)
        self.assertIn('PASS',result.stdout)

    def test_real_lighting_lifecycle_and_preservation(self):
        result=subprocess.run(['node','tests/past_path_lighting.mjs'],cwd=ROOT,capture_output=True,text=True)
        self.assertEqual(result.returncode,0,result.stdout+result.stderr)
        self.assertIn('PASS',result.stdout)

    def test_guide_texture_is_white_with_correct_uv_and_alpha(self):
        resource=ROOT/'packs/resource_packs/WARLAND_UmbralLoading_RP'
        for name in ('past_path_light','past_path_trail'):
            e=json.loads((resource/f'particles/{name}.json').read_text())['particle_effect']
            image=Image.open(resource/(e['description']['basic_render_parameters']['texture']+'.png')).convert('RGBA')
            uv=e['components']['minecraft:particle_appearance_billboard']['uv']
            self.assertEqual(image.size,(uv['texture_width'],uv['texture_height']))
            colors=[p for p in image.get_flattened_data() if p[3]>50]
            self.assertTrue(colors)
            self.assertTrue(all(min(p[:3])>=240 for p in colors),'Purple halo cannot become white from a white multiplier')
            self.assertEqual(image.getpixel((0,0))[3],0,'No opaque particle square')
