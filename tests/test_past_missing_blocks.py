"""Closed-copy removal of legacy placeholders and portal overlay regressions."""
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'tools'))
import numpy as np
from past_missing_blocks import replace_missing, MISSING, PAST
from past_routes_terrain import key, layers, packed, tile


class PastCleanup(unittest.TestCase):
    def test_all_known_ids_and_negative_coordinates(self):
        cells = np.zeros((16,16,16),dtype=np.int16)
        cells[0,1,3]=1
        cells[15,2,4]=2
        fluid=np.zeros_like(cells)
        fluid[0,1,3]=1
        for name in sorted(MISSING):
            wall=tile('warland:paso_recuerdo_x',{'marker':(3,3)})
            raw=packed([(cells,[wall,tile(name),tile('korbon:valid_new_type')]),
                        (fluid,[tile('air'),tile('water')])],-3)
            k=key(PAST,-2,3,47,-3)
            result,counts,positions=replace_missing(k,raw)
            self.assertEqual(counts,{name:1})
            self.assertEqual(positions,{(-32,-47,51)})
            (a,p),(b,f)=list(layers(result))
            self.assertEqual(p[a[0,1,3]],tile('air'))
            self.assertEqual(p[a[15,2,4]],tile('korbon:valid_new_type'))
            self.assertEqual(p[a[0,0,0]],wall)
            self.assertEqual(f[b[0,1,3]],tile('water'))
            self.assertEqual(replace_missing(k,result)[0],result)

    def test_no_changes_outside_past_terrain(self):
        raw=packed([(np.zeros((16,16,16),dtype=np.int16),[tile('unknown')])],0)
        for k in [key(d,1,3,47,0) for d in (0,1,2,1001)]+[key(PAST,1,3,49),b'player']:
            self.assertEqual(replace_missing(k,raw),(raw,{},set()))
        clean,counts,_=replace_missing(key(PAST,1,3,47,0),raw)
        self.assertEqual(counts,{'minecraft:unknown':4096})
        self.assertEqual(next(layers(clean))[1],[tile('air')])

    def test_outside_has_no_second_membrane(self):
        code=(ROOT/'packs/behavior_packs/WARLAND_Lobby_BP/scripts/lobby-gates.js').read_text('utf8')
        self.assertNotIn('warland:gold_current',code)
        self.assertIn("spawnParticle('warland:gate_tienda'",code)
        self.assertIn("setTitle('WL_GATE|'",code)
        self.assertIn('t>=MARKET_HOLD',code)
