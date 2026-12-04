import json,sys,tempfile,unittest
from pathlib import Path
from unittest.mock import patch
from types import SimpleNamespace
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'tools'))
import install_client_pack_update as updater
from audit_pack_parity import hashes

class ClientPackUpdateTests(unittest.TestCase):
    def test_only_packs_change_with_closed_backup_and_running_server(self):
        with tempfile.TemporaryDirectory() as td:
            root=Path(td);users=root/'Users';world=users/'one/games/com.mojang/minecraftWorlds/world'
            (world/'db').mkdir(parents=True);(world/'db/CURRENT').write_bytes(b'current');(world/'db/player-record').write_bytes(b'inventory and progress')
            (world/'level.dat').write_bytes(b'level and season');(world/'levelname.txt').write_text('WARLAND 3 BETA')
            previous=root/'old';candidate=root/'new'
            for stage,version in [(previous,[0,8,1]),(candidate,[0,8,2])]:
                for kind,name,uid in [('behavior','WARLAND_BP','bp'),('resource','WARLAND_RP','rp')]:
                    folder=stage/name;folder.mkdir(parents=True)
                    (folder/'manifest.json').write_text(json.dumps({'header':{'name':name,'uuid':uid,'version':version}}))
                    (folder/'content').write_text(str(version))
                (stage/'consolidation.json').write_text(json.dumps({'version':version,'modules':[],'outputHashes':{f'{name}/{rel}':v for name in ['WARLAND_BP','WARLAND_RP'] for rel,v in hashes(stage/name).items()}}))
            import shutil
            for kind,name,uid in [('behavior','WARLAND_BP','bp'),('resource','WARLAND_RP','rp')]:
                shutil.copytree(previous/name,world/f'{kind}_packs'/name)
                shutil.copytree(previous/name,users/f'Shared/games/com.mojang/{kind}_packs'/name)
                (world/f'world_{kind}_packs.json').write_text(json.dumps([{'pack_id':uid,'version':[0,8,1]}]))
            native=root/'native.json';native.write_text(json.dumps({'passed':True,'quitCorrectly':True,'errors':[]}))
            a=SimpleNamespace(world=world,users=users,candidate=candidate,previous=previous,backup=root/'backup',report=root/'installed.json',native_reports=[native])
            before=hashes(world);server={'Name':'bedrock_server.exe','ProcessId':42}
            with patch.object(updater,'guard_client_world',return_value=[server]),patch.object(updater,'processes',return_value=[server]):
                updater.install(a)
            self.assertEqual(hashes(a.backup/'world'),before)
            self.assertEqual(updater.protected(hashes(world)),updater.protected(before))
            self.assertTrue(json.loads(a.report.read_text())['serverProcessesPreserved'])
            self.assertFalse(json.loads(a.report.read_text())['playerReset'])

    def test_open_client_guard_prevents_backup_or_mutation(self):
        with tempfile.TemporaryDirectory() as td:
            root=Path(td);a=SimpleNamespace(world=root/'world',users=root/'Users',candidate=root/'candidate',previous=root/'previous',backup=root/'backup')
            with patch.object(updater,'guard_client_world',side_effect=RuntimeError('Minecraft is open')):
                with self.assertRaisesRegex(RuntimeError,'Minecraft is open'):updater.install(a)
            self.assertFalse(a.backup.exists())

