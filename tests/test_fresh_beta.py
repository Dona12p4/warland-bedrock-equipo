import sys,json,unittest,tempfile
from pathlib import Path
from unittest.mock import patch
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'tools'))
import fresh_beta as fresh
from past_terrain import root,NBT
from client_world_guard import guard_client_world

class FreshBetaTests(unittest.TestCase):
    def test_clear_progress_but_preserve_map_and_namespace(self):
        props={'warland:p_1':(8,'{}'),'warland3:account_1':(8,'{}'),'warland:t_t':(8,'{}'),
               'warland3:transaction_1':(8,'{}'),'warland:cash_lobby_atm':(8,'keep'),
               'wl_umbral_generated':(1,1),'warland:lobby_edits_0':(8,'[1]')}
        before={b'DynamicProperties':root('',{'namespace':(10,props),'other':(10,{'kept':(8,'yes')})}),
                b'~local_player':b'old inventory',b'player_uuid':b'old inventory2',b'scoreboard':b'old scores',
                b'DimensionNameIdTable':b'keep dimensions',b'map_1':b'keep map',b'terrain':b'keep terrain'}
        delta,deleted,report=fresh.plan(before,'namespace')
        self.assertEqual(deleted,{b'~local_player',b'player_uuid',b'scoreboard'})
        self.assertEqual(set(delta),{b'DynamicProperties'})
        after=NBT(delta[b'DynamicProperties']).root()[1];p=after['namespace'][1]
        self.assertEqual(p['wl_umbral_generated'],(1,1));self.assertEqual(p['warland:cash_lobby_atm'],(8,'keep'))
        self.assertEqual(after['other'][1]['kept'],(8,'yes'))
        self.assertIsNone(json.loads(p['warland:beta_season'][1])['startedAt'])
        self.assertEqual(p[fresh.FLAG],(1,1));self.assertEqual(p['warland:beta_free_shop'],(1,0))
        self.assertEqual(report['removedAccounts'],1)
        with self.assertRaises(ValueError):fresh.plan(before|delta,'namespace')

    def test_currency_only_inside_container(self):
        diamond={'Name':(8,'minecraft:diamond'),'Count':(1,8),'Slot':(1,1)}
        value={'Items':(9,(10,[{'Name':(8,'warland:warcoin'),'Count':(1,32),'Slot':(1,0)},diamond]))}
        self.assertEqual(fresh.clear_currency(value),32)
        self.assertEqual(value['Items'][1][1][1],diamond)
        self.assertEqual(value['Items'][1][1][0]['Count'],(1,0))

    def test_native_world_guard_rejects_a_server_directory(self):
        with self.assertRaises(RuntimeError):guard_client_world(Path('/server/worlds/test'),Path('/Minecraft/Users'))

    def test_client_guard_keeps_independent_server_online(self):
        with tempfile.TemporaryDirectory() as folder:
            users=Path(folder)/'Users';world=users/'owner/games/com.mojang/minecraftWorlds/test'
            (world/'db').mkdir(parents=True);(world/'db/CURRENT').write_text('manifest');(world/'level.dat').write_bytes(b'level')
            server={'Name':'bedrock_server.exe','ProcessId':7,'ExecutablePath':str(Path(folder)/'independent/bedrock_server.exe')}
            with patch('client_world_guard.processes',return_value=[server]):self.assertEqual(guard_client_world(world,users),[server])
            with patch('client_world_guard.processes',return_value=[server,{'Name':'Minecraft.Windows.exe'}]):
                with self.assertRaises(RuntimeError):guard_client_world(world,users)

if __name__=='__main__':unittest.main()
