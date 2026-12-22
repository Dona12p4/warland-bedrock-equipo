from pathlib import Path
import json,struct,sys,unittest
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'tools'))
import remove_end_portals as cleanup
import past_terrain as nbt

def block(name):return nbt.root('',{'name':(8,name),'states':(10,{}),'version':(3,18090528)})

class BetaReadyTests(unittest.TestCase):
    def test_multi_layer_preserves_other_blocks_and_records(self):
        # Two actual portal blocks in a 1-bit storage; Nether layer is untouched.
        words=struct.pack('<I',3)+b'\0'*(128*4-4)
        palette=block('minecraft:stone')+block('minecraft:end_portal_frame')
        value=bytes([9,2,4,2])+words+struct.pack('<i',2)+palette+bytes([0])+block('minecraft:portal')
        key=struct.pack('<iiBB',4,-5,47,4)
        gateway=nbt.root('',{'id':(8,'EndGateway'),'x':(3,64)})
        chest=nbt.root('',{'id':(8,'Chest'),'Items':(9,(10,[{'Name':(8,'minecraft:diamond'),'Count':(1,64)}]))})
        bekey=struct.pack('<iiB',4,-5,49)
        before={key:value,bekey:gateway+chest,b'player_data':b'inventory',b'DimensionNameIdTable':b'kept'}
        delta,report=cleanup.plan(before)
        self.assertEqual(report['blocksRemoved'],{'minecraft:end_portal_frame':2})
        self.assertEqual(delta[bekey],chest)
        self.assertIn(block('minecraft:portal'),delta[key])
        self.assertEqual(set(delta),{key,bekey})
        self.assertEqual(cleanup.plan(before|delta)[0],{})

    def test_every_dimension_and_all_portal_types(self):
        for dim in (0,1,2,7):
            for name in cleanup.TARGETS:
                key=struct.pack('<ii',0,0)+(struct.pack('<i',dim) if dim else b'')+bytes([47,4])
                delta,report=cleanup.plan({key:bytes([9,1,4,0])+block(name)})
                self.assertEqual(report['blocksRemoved'][name],4096)
                self.assertIn(block('minecraft:air'),delta[key])

    def test_arrival_title_and_hud_ownership(self):
        policy=(ROOT/'packs/behavior_packs/WARLAND_Lobby_BP/scripts/arrival-policy.js').read_text()
        self.assertIn("text:'WARLAND 3'",policy)
        scripts=ROOT/'packs/behavior_packs/WARLAND_BP/scripts'
        guard=(scripts/'hud-timing.js').read_text()
        self.assertIn("cinematicTags.some(t=>p.hasTag(t))",guard)
        for tag in ('warland_lobby_cinematic','warland_lobby_gate','warland_lobby_arrival','warland_past_arrival','warland_past_film'):
            self.assertIn("'"+tag+"'",guard)
        for name in ('personal-hud.js','java-combat-visuals.js','discovery-hud.js','eclipse-hud.js'):
            script=(scripts/name).read_text()
            self.assertIn("inHudFilm(p)",script)
            self.assertIn("badgeSlot(",script)

if __name__=='__main__':unittest.main()
