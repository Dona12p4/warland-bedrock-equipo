from pathlib import Path
import hashlib,json,subprocess,sys,unittest
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'tools'))
from build_coloso_native_rise import sample,PREFIX

class ColosoNativeRiseTests(unittest.TestCase):
    def test_bridge_pose_and_lens_match(self):
        subprocess.run(['node','tests/coloso-handoff.test.mjs'],cwd=ROOT,check=True,capture_output=True)

    def test_shared_entity_lifecycle(self):
        subprocess.run(['node','tests/coloso-rise.test.mjs'],cwd=ROOT,check=True,capture_output=True)

    def test_supported_motion_is_transferred_exactly(self):
        source=json.loads((ROOT/'assets/colossus-rest/kneel-rise.animation.json').read_text())['animations'][PREFIX+'kneel_proposal']
        clips=json.loads((ROOT/'packs/resource_packs/WARLAND_UmbralLoading_RP/animations/pasado_coloso_rise.animation.json').read_text())['animations']
        rise=clips[PREFIX+'rise'];hold=clips[PREFIX+'kneel_hold'];rest=clips[PREFIX+'bridge_idle']
        for bone,ch in source['bones'].items():
            if bone=='r4_orb':continue
            for channel,tr in ch.items():
                default=[1,1,1] if channel=='scale' else [0,0,0]
                self.assertEqual(hold['bones'][bone][channel],sample(tr,0,default))
                for i in range(481):
                    for a,b in zip(sample(tr,i/60,default),sample(rise['bones'][bone][channel],i/60,default)):
                        self.assertAlmostEqual(a,b,places=5)
        for bone,ch in rise['bones'].items():
            for channel,tr in ch.items():
                default=[1,1,1] if channel=='scale' else [0,0,0]
                expected=sample(rest['bones'].get(bone,{}).get(channel),1.2,default)
                self.assertEqual(sample(tr,9.2,default),expected,(bone,channel))
        self.assertEqual(rise['animation_length'],9.2)
        self.assertEqual(rise['anim_time_update'],'variable.warland_rise_time')

    def test_performance_and_cinematic_path_unchanged(self):
        path='packs/resource_packs/WARLAND_UmbralLoading_RP/animations/pasado_coloso.animation.json'
        # Golden references from 7ffcd46, with the approved bridge radius,
        # music fade, shopping/leisure bounds and the 0.8.104 waiting area. Do not depend on local Git history.
        # Numeric keyframes may use 0, 0.0 or -0.0 for the same pose.
        shot=json.loads((ROOT/path).read_bytes(),parse_int=float,
                        parse_float=lambda x: float(x) or 0.0)['animations'][PREFIX+'performance_v2']
        effects=shot.pop('particle_effects')
        def digest(value):
            return hashlib.sha256(json.dumps(value,sort_keys=True,separators=(',',':')).encode()).hexdigest()
        self.assertEqual(digest(effects['14.533333333']),'3985be19c8a77ba987aaeff71797cb47be2e6103a91692beec4e7fa76b540ccd')
        self.assertEqual(digest(shot),'f75df487397eaea85eee65cb5f89b066c9e8e681838f6cb4568e69c64b92a212')
        scripts={
            # 0.8.127 adjusts ray entry at diagonal faces only. Keep the 0.6-block margin.
            'past-encounter.js':'66ed86c24343b643a1628963f1153c53ba49ab64ef52a8c17ce2a42b4e671ff1',
            'past-policy.js':'88bb91aedeb1919237cece273411a657216a274261f8fbe0c557fe3a3e68aa01',
            'past-music.js':'1a174ff52a079dab292b1d3a9dafb0f5c36814457012365625add1294c75e044',
        }
        for name,expected in scripts.items():
            data=(ROOT/'packs/behavior_packs/WARLAND_BP/scripts'/name).read_bytes()
            self.assertEqual(expected,hashlib.sha256(data.replace(b'\r\n',b'\n')).hexdigest(),name)

    def test_client_clock_has_full_frame_rate_and_reconnect_phase(self):
        d=json.loads((ROOT/'packs/resource_packs/WARLAND_UmbralLoading_RP/entity/pasado_coloso.entity.json').read_text())['minecraft:client_entity']['description']
        clock=' '.join(d['scripts']['pre_animation'])
        self.assertIn('query.delta_time',clock)
        self.assertIn("query.property('warland:rest_time')",clock)
        self.assertIn('math.max(variable.warland_rise_time + query.delta_time',clock)
        active=[next(iter(x)) for x in d['scripts']['animate']]
        self.assertEqual(active,['idle','kneel_hold','rise','bridge_idle','handoff','orb_hidden'])
        for fps in (20,30,60,120):
            t=0
            for frame in range(fps*3):
                server=(frame//(fps/4))/4
                t=min(9.2,max(t+1/fps,server))
            self.assertAlmostEqual(t,3,places=6)
