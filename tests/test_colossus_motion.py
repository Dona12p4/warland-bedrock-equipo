import hashlib,json,subprocess,sys,tempfile,unittest
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'tools'))
from install_client_pack_update import checked_removals,retire_files
RP=ROOT/'packs/resource_packs/WARLAND_UmbralLoading_RP'
def read(p):return json.loads(p.read_text(encoding='utf-8'))
class ColossusMotionTests(unittest.TestCase):
    def test_exact_approved_channels_and_hard_snap(self):
        reference=next(iter(read(ROOT/'assets/colossus-motion/approved.animation.json')['animations'].values()))
        clip=read(RP/'animations/pasado_coloso.animation.json')['animations']['animation.warland.pasado.performance_v2']
        expected={k:v for k,v in reference['bones'].items() if k!='root'}
        self.assertEqual(clip['bones'],expected)
        self.assertEqual(clip['animation_length'],568/30)
        self.assertNotIn('anim_time_update',clip)
        self.assertEqual(clip['loop'],'hold_on_last_frame')
        events=clip['particle_effects']['14.533333333'];self.assertEqual(len(events),10)
        self.assertTrue(all(not e['bind_to_actor'] for e in events))
        geometry=read(RP/'models/entity/pasado_coloso.geo.json')['minecraft:geometry'][0]
        locators={n for b in geometry['bones'] for n in b.get('locators',{})}
        self.assertTrue(all(e['locator'] in locators for e in events))
        self.assertEqual(len(geometry['bones']),56)
        self.assertEqual(sum(len(b.get('cubes',[])) for b in geometry['bones']),1877)
        self.assertFalse(next(b for b in geometry['bones'] if b['name']=='r4_orb').get('cubes'))
        render=next(iter(read(RP/'render_controllers/pasado_coloso.json')['render_controllers'].values()))
        self.assertIn('14.533333333',render['part_visibility'][0]['*'])
        particles=read(RP/'particles/past_departure_piece.json')['particle_effect']['components']
        count=particles['minecraft:emitter_rate_instant']['num_particles']*len(events)
        self.assertGreaterEqual(count,1000)
        self.assertLessEqual(count,1500,'Bound the single shared burst for the mobile renderer')
    def test_departure_remains_visible_after_control_returns(self):
        result=subprocess.run(['node','tests/colossus_departure.mjs'],cwd=ROOT,capture_output=True,text=True)
        self.assertEqual(result.returncode,0,result.stdout+result.stderr)
        self.assertIn('PASS',result.stdout)
    def test_client_clock_real_expression(self):
        source=(ROOT/'packs/behavior_packs/WARLAND_BP/scripts/past.js').read_text(encoding='utf-8')
        self.assertIn("actor.playAnimation('animation.warland.pasado.performance_v2'",source)
    def test_retirement_is_exact_and_cannot_escape_pack(self):
        with tempfile.TemporaryDirectory() as td:
            folder=Path(td);data=b'old-frame';sha=hashlib.sha256(data).hexdigest()
            old={'WARLAND_RP/frame.png':sha};manifest=folder/'removed.json';manifest.write_text(json.dumps(old))
            self.assertEqual(checked_removals(old,{},manifest),set(old))
            with self.assertRaises(RuntimeError):checked_removals(old,{},None)
            bad={'WARLAND_RP/../world/level.dat':sha};manifest.write_text(json.dumps(bad))
            with self.assertRaises(RuntimeError):checked_removals(bad,{},manifest)
            (folder/'frame.png').write_bytes(data);(folder/'keep.dat').write_bytes(b'keep')
            retire_files(folder,'WARLAND_RP',set(old),old)
            self.assertFalse((folder/'frame.png').exists());self.assertEqual((folder/'keep.dat').read_bytes(),b'keep')
