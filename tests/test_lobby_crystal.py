import hashlib,unittest,sys,subprocess,json
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1];sys.path.insert(0,str(ROOT/'tools'))
from prepare_lobby_crystal import geometry,core

class CrystalTests(unittest.TestCase):
 def test_seven_stages_safe_and_vanilla(self):
  counts=[]
  for day in range(1,8):
   blocks=geometry(day);counts.append(len(blocks))
   for (x,y,z),name in blocks.items():
    self.assertTrue(core(x,y,z));self.assertGreater(abs(x),2);self.assertGreater(abs(z),2)
    self.assertFalse(abs(x)<=3 and abs(z)<=3 and y<=12)
    self.assertTrue(name.startswith('minecraft:'));self.assertNotIn('stairs',name)
   self.assertGreater(sum(v=='minecraft:white_stained_glass'for v in blocks.values()),200)
   self.assertIn('minecraft:sea_lantern',blocks.values())
  self.assertGreater(counts[0],counts[-1])
 def test_runtime_preserves_progress_and_player_edits(self):
  p=subprocess.run(['node',str(ROOT/'tests/lobby_crystal.mjs')],capture_output=True,text=True)
  self.assertEqual(p.returncode,0,p.stdout+p.stderr)
 def test_central_light_survives_every_day(self):
  for day in range(1,8):
   for name in ['lobby_light','lobby_light_inner','lobby_birth']:
    p=ROOT/f'packs/resource_packs/WARLAND_Lobby_RP/particles/{name}_d{day}.json'
    if not p.exists():continue
    c=json.loads(p.read_text())['particle_effect']['components']['minecraft:particle_appearance_tinting']['color'][3]
    self.assertGreater(float(c.rsplit('*',1)[1]),0)
 def test_old_timeline_row_identity_unchanged(self):
  current=(ROOT/'packs/behavior_packs/WARLAND_Lobby_BP/scripts/timeline-data.js').read_bytes()
  # Reference 3eece27. Compare the normalized bytes even in a shallow checkout.
  self.assertEqual(hashlib.sha256(current.replace(b'\r\n',b'\n')).hexdigest(),
                   '5994d86dd41b2c97864ecd68c4bb08676a5a3acb0cb6cb6f03d7717c1e2166f8')

if __name__=='__main__':unittest.main()
