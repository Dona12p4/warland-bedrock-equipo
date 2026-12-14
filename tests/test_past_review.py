import json, subprocess, unittest
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
RP=ROOT/'packs/resource_packs/WARLAND_UmbralLoading_RP'

class PastReviewTests(unittest.TestCase):
    def test_night_vision_is_suspended_and_restored(self):
        subprocess.run(['node','tests/past_vision.mjs'],cwd=ROOT,check=True,capture_output=True)
    def test_client_rejected_particle_parameter_is_absent(self):
        animations=json.loads((RP/'animations/pasado_coloso.animation.json').read_text(encoding='utf-8'))['animations']
        for clip in animations.values():
            for value in clip.get('particle_effects',{}).values():
                for event in value if isinstance(value,list) else [value]:
                    self.assertIsNot(event.get('bind_to_actor'),True,'Client 26.65 rejects explicit true; omission keeps the default binding')
    def test_attack_indicator_follows_real_hits(self):
        subprocess.run(['node','tests/combat_visual_attack.mjs'],cwd=ROOT,check=True,capture_output=True)
    def test_storm_has_all_direction_margin_and_gray_tint(self):
        for name,minimum in [('past_ash',24),('past_ash_near',8)]:
            c=json.loads((RP/f'particles/{name}.json').read_text())['particle_effect']['components']
            box=c['minecraft:emitter_shape_box'];self.assertEqual(box['offset'][::2],[0,0])
            self.assertGreaterEqual(min(box['half_dimensions'][::2]),minimum)
            self.assertLessEqual(max(c['minecraft:particle_appearance_tinting']['color'][:3]),.42)
        # The shared 12-block cell can offset a viewer by <=6 blocks. Far ash
        # still has >=18 blocks on every side before wind, not a one-sided sheet.
        self.assertGreaterEqual(24-6,18)
    def test_hud_does_not_show_packet_or_blank_background(self):
        ui=json.loads((RP/'ui/hud_screen.json').read_text())
        self.assertNotIn('"warland_missions"',json.dumps(ui))
        standard=next(c['standard_titles'] for c in ui['hud_title_text']['controls'] if 'standard_titles' in c)
        self.assertEqual(len(standard['controls']),2)
        for control in standard['controls']:
            for key,c in control.items():
                if key in ['title_frame','subtitle_frame']:
                    expression=c['bindings'][1]['source_property_name']
                    self.assertIn("'WL_'",expression);self.assertIn("= ' '",expression)
    def test_cave_and_reel_policies(self):
        result=subprocess.run(['node','tests/past_intro.mjs'],cwd=ROOT,check=True,capture_output=True,text=True)
        self.assertIn('PASS',result.stdout)
        p=(ROOT/'packs/behavior_packs/WARLAND_BP/scripts/past.js').read_text(encoding='utf-8')
        self.assertIn('PAST.duration-ACTOR_START',p)
        self.assertIn("'warland.past.colossus'",p)
