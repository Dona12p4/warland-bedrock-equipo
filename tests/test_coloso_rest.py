import json
from pathlib import Path
import unittest
import subprocess

ROOT = Path(__file__).resolve().parents[1]
ASSET = ROOT / 'packs/resource_packs/WARLAND_UmbralLoading_RP/animations/pasado_coloso.animation.json'

class ColosoRestTests(unittest.TestCase):
    def test_preview_clock_continues_after_rising(self):
        subprocess.run(['node','--test','tests/coloso-rest-clock.test.mjs'],cwd=ROOT,check=True,capture_output=True)

    def test_hand_orientation_matches_approved_film(self):
        subprocess.run(['node','tests/coloso-hand-space.test.mjs'],cwd=ROOT,check=True,capture_output=True)

    def setUp(self):
        self.idle = json.loads(ASSET.read_text(encoding='utf8'))['animations']['animation.warland.pasado.idle']

    def test_no_duplicate_numeric_times_and_seamless_loop(self):
        for bone, channels in self.idle['bones'].items():
            for name, track in channels.items():
                if not isinstance(track, dict):
                    continue
                times = [float(k) for k in track]
                with self.subTest(bone=bone, channel=name):
                    self.assertEqual(len(times), len(set(times)), '0 and 0.0 must not coexist')
                    self.assertEqual(times, sorted(times))
                    self.assertEqual(times[0], 0)
                    self.assertEqual(times[-1], self.idle['animation_length'])
                    self.assertEqual(next(iter(track.values())), list(track.values())[-1])

    def test_weight_stays_planted_and_breath_has_no_rapid_reversals(self):
        b = self.idle['bones']
        for name in ['root','pelvis','left_thigh','right_thigh','left_calf','right_calf','left_foot','right_foot']:
            self.assertNotIn(name,b, 'No translation or rotation of the foot ancestor chain')
        points = list(b['torso']['position'].values())
        values = [p[1] for p in points]
        self.assertLessEqual(max(abs(y-x) for x,y in zip(values,values[1:])), .012)
        variation = sum(abs(y-x) for x,y in zip(values,values[1:]))
        self.assertLess(variation, 1.0, 'Three calm breaths; no hidden oscillation between samples')
        self.assertGreater(variation,.9)
        self.assertTrue(all(p[0] == p[2] == 0 for p in points))
        directions = [1 if y>x else -1 for x,y in zip(values,values[1:]) if abs(y-x)>1e-7]
        self.assertEqual(sum(x!=y for x,y in zip(directions,directions[1:])),5)

    def test_gaze_moves_slowly_and_holds_still(self):
        keys = self.idle['bones']['head']['rotation']
        values = [v[1] for v in keys.values()]
        self.assertLess(max(abs(y-x) for x,y in zip(values,values[1:])),.9)
        self.assertTrue(all(keys[f'{t/10:.1f}'][1] == -14 for t in range(70,96)))
        self.assertTrue(all(keys[f'{t/10:.1f}'][1] == 11 for t in range(180,201)))

    def test_proposal_uses_native_tracks_and_original_geometry(self):
        preview=json.loads((ROOT/'catalogo/coloso-reposo/model.json').read_text())
        proposal=preview['clips']['proposal']['data']
        # The preview also applies the separate native orb_hidden animation.
        del proposal['bones']['r4_orb']
        self.assertEqual(proposal,self.idle)
        native=next((ROOT/'packs/resource_packs/WARLAND_UmbralLoading_RP/models/entity').glob('*coloso*'))
        geometry=json.loads(native.read_text())['minecraft:geometry'][0]
        self.assertEqual(preview['geometry'],geometry)
