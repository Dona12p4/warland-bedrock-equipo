import json
from pathlib import Path
import shutil
import subprocess
import unittest

ROOT = Path(__file__).resolve().parents[1]
RP = ROOT / 'packs/resource_packs/WARLAND_Lobby_RP'

class ArrivalTests(unittest.TestCase):
    def test_scene_clock_is_independent_of_interval_parity(self):
        subprocess.run(['node', 'tests/arrival-clock.test.mjs'], cwd=ROOT, check=True)

    @unittest.skipUnless(shutil.which('node'), 'Node is needed for the JavaScript policy checks')
    def test_spawn_policy(self):
        subprocess.run(['node', 'tests/arrival-policy.test.mjs'], cwd=ROOT, check=True, capture_output=True)

    def test_particle_assets_and_budget(self):
        effects = list((RP / 'particles').glob('arrival_*.json'))
        self.assertEqual(len(effects), 9)
        total = 0
        for file in effects:
            effect = json.loads(file.read_text(encoding='utf-8'))['particle_effect']
            self.assertEqual(effect['description']['identifier'], 'warland:' + file.stem)
            texture = effect['description']['basic_render_parameters']['texture']
            self.assertTrue((RP / (texture + '.png')).is_file(), texture)
            c = effect['components']
            # Sparks live .85 s and re-emit every .6 s: at most two bursts overlap.
            total += c['minecraft:emitter_rate_instant']['num_particles'] * (2 if file.stem in ('arrival_lightning','arrival_vortex_sparks') else 1)
            self.assertLessEqual(c['minecraft:particle_lifetime_expression']['max_lifetime'], 6)
            self.assertIn('minecraft:particle_motion_parametric', c)
            self.assertNotIn('minecraft:emitter_rate_steady', c)
        self.assertLessEqual(total, 512, 'Conservative peak per arrival, including overlapping spiral bursts')

    def test_sky_billboards_are_visible_and_spiral_is_local_to_cloud_emitter(self):
        bolt=json.loads((RP/'particles/arrival_lightning.json').read_text())['particle_effect']['components']
        self.assertEqual(bolt['minecraft:particle_appearance_billboard']['facing_camera_mode'],'lookat_xyz')
        for name in ('vortex','vortex_sparks'):
            effect=json.loads((RP/f'particles/arrival_{name}.json').read_text())['particle_effect']['components']
            self.assertNotIn('variable.arrival_cloud_y',effect['minecraft:particle_motion_parametric']['relative_position'][1], 'Emitter is already at cloud height; do not add height twice')
            self.assertNotIn('minecraft:emitter_lifetime_looping',effect)
        sparks=json.loads((RP/'particles/arrival_vortex_sparks.json').read_text())['particle_effect']['components']
        self.assertLessEqual(sparks['minecraft:particle_lifetime_expression']['max_lifetime'],1)
        self.assertIn('variable.arrival_phase',sparks['minecraft:particle_motion_parametric']['relative_position'][0])
        core=json.loads((RP/'particles/arrival_core.json').read_text())['particle_effect']['components']
        self.assertIn('variable.arrival_height',core['minecraft:particle_motion_parametric']['relative_position'][1])

    def test_hidden_player_expires_and_restores_head_and_attachments(self):
        animations = json.loads((RP / 'animations/arrival_player.json').read_text())['animations']
        hidden = animations['animation.warland.arrival.hidden']
        restore = animations['animation.warland.arrival.restore']
        self.assertFalse(hidden['loop'], 'A script failure must not leave an endless invisible player')
        policy = subprocess.run(['node', '--input-type=module', '-e', "import {ARRIVAL} from './packs/behavior_packs/WARLAND_Lobby_BP/scripts/arrival-policy.js';console.log(ARRIVAL.reveal/20)"], cwd=ROOT, capture_output=True, text=True, check=True)
        self.assertEqual(hidden['animation_length'], float(policy.stdout))
        for bone in ('root', 'head', 'body', 'cape', 'leftItem', 'rightItem'):
            self.assertEqual(hidden['bones'][bone]['scale'], 0, bone)
            self.assertEqual(restore['bones'][bone]['scale'], 1, bone)

    def test_wind_sound_resource_is_local_and_finite(self):
        definitions=json.loads((RP/'sounds/sound_definitions.json').read_text())['sound_definitions']
        sound=definitions['warland.arrival.wind']['sounds'][0]
        path=RP/(sound['name']+'.ogg')
        self.assertEqual(path.read_bytes()[:4],b'OggS')
        self.assertLess(path.stat().st_size,100_000)
        self.assertFalse(sound['stream'])

if __name__ == '__main__':
    unittest.main()
