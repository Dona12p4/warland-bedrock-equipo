import json,subprocess,struct,unittest
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
class CinemaScreenTests(unittest.TestCase):
    def test_shore_recovery(self):
        subprocess.run(['node','tests/cinema_screen.mjs'],cwd=ROOT,check=True,capture_output=True)
    def test_native_actor_has_no_recorded_overlay(self):
        rp=ROOT/'packs/resource_packs/WARLAND_UmbralLoading_RP'
        files=sorted((rp/'textures/ui/colossus_video').glob('*.png'))
        self.assertEqual(files,[])
        hud=json.loads((rp/'ui/hud_screen.json').read_text())
        self.assertNotIn('warland_recorded_colossus',json.dumps(hud))
        self.assertIn('warland_past_frame',json.dumps(hud))
    def test_ash_long_axis_follows_velocity(self):
        rp=ROOT/'packs/resource_packs/WARLAND_UmbralLoading_RP'
        for name in ('past_ash','past_ash_near'):
            c=json.loads((rp/f'particles/{name}.json').read_text())['particle_effect']['components']
            bill=c['minecraft:particle_appearance_billboard']
            self.assertEqual(bill['facing_camera_mode'],'direction_y')
            self.assertEqual(bill['direction']['mode'],'derive_from_velocity')
            self.assertLess(float(bill['size'][0].split()[0]),float(bill['size'][1].split()[0]))
            self.assertNotIn('minecraft:particle_initial_spin',c)
