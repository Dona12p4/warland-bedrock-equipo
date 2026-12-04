import json,subprocess,struct,unittest
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
class CinemaScreenTests(unittest.TestCase):
    def test_same_angle_glitch_and_immediate_reveal(self):
        subprocess.run(['node','tests/past_intro.mjs'],cwd=ROOT,check=True,capture_output=True)
    def test_spanish_and_formatting_survive_pack_preparation(self):
        script=(ROOT/'packs/behavior_packs/WARLAND_BP/scripts/past.js').read_text(encoding='utf-8')
        hud=(ROOT/'packs/resource_packs/WARLAND_UmbralLoading_RP/ui/hud_screen.json').read_text(encoding='utf-8')
        self.assertIn("p.sendMessage('\u00a77'+text)",script)
        self.assertIn('Misiones \u00a7f',hud)
        self.assertIn('cinem\u00e1tica',script)
        for text in (script,hud):
            self.assertNotIn('\u00c3',text)
            self.assertNotIn('\u00c2',text)
    def test_shore_and_recorded_clock(self):
        subprocess.run(['node','tests/cinema_screen.mjs'],cwd=ROOT,check=True,capture_output=True)
    def test_bounded_recorded_assets_and_single_ui_control(self):
        rp=ROOT/'packs/resource_packs/WARLAND_UmbralLoading_RP'
        files=sorted((rp/'textures/ui/colossus_video').glob('*.png'))
        self.assertEqual([p.name for p in files],[f'f{n:03}.png' for n in range(379)])
        self.assertLess(sum(p.stat().st_size for p in files),50*1024*1024)
        for p in files:self.assertEqual(struct.unpack('>II',p.read_bytes()[16:24]),(768,326))
        hud=json.loads((rp/'ui/hud_screen.json').read_text())
        panel=hud['root_panel']['modifications'][-1]['value'][0]['warland_recorded_colossus']
        self.assertEqual(len(panel['controls']),2)
        self.assertTrue(panel['controls'][1]['video']['keep_ratio'])
        self.assertEqual(panel['controls'][0]['backdrop']['size'],['100%','100%'])
    def test_ash_long_axis_follows_velocity(self):
        rp=ROOT/'packs/resource_packs/WARLAND_UmbralLoading_RP'
        for name in ('past_ash','past_ash_near'):
            c=json.loads((rp/f'particles/{name}.json').read_text())['particle_effect']['components']
            bill=c['minecraft:particle_appearance_billboard']
            self.assertEqual(bill['facing_camera_mode'],'direction_y')
            self.assertEqual(bill['direction']['mode'],'derive_from_velocity')
            self.assertLess(float(bill['size'][0].split()[0]),float(bill['size'][1].split()[0]))
            self.assertNotIn('minecraft:particle_initial_spin',c)
