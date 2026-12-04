"""Install a verified fresh beta ONLY in the explicitly chosen client world.

Requires an already verified closed-world backup and a tested reset plan.
Never stops/starts BDS, writes a server world, or copies a lab database.
"""
from pathlib import Path
import argparse,datetime,json,shutil
from audit_pack_parity import hashes,audit,read
from client_world_guard import guard_client_world
from past_terrain import load_leveldb,digest_records
from fresh_beta import plan,reset_level
from install_unified_update import processes,write

def install(a):
    world=a.world.resolve();users=a.users.resolve();candidate=a.candidate.resolve();previous=a.previous.resolve()
    before_processes=guard_client_world(world,users)
    saved=read(a.backup_manifest);backup=Path(saved['backup']).resolve()
    if Path(saved['world']).resolve()!=world:raise RuntimeError('Backup belongs to another world')
    before_files=saved['beforeHashes']
    if hashes(world)!=before_files or hashes(backup/'world')!=before_files:raise RuntimeError('Closed backup no longer matches current client world')
    if (backup/'shared').exists():raise RuntimeError('This installation backup was already used')
    for report in a.native_reports:
        native=read(report)
        if not native['passed'] or not native['quitCorrectly'] or native['errors']:raise RuntimeError('Native validation is incomplete')
    baseline=audit(previous,users,[('client',world)])
    if not all(t['matchesCandidate'] for t in baseline['targets']):raise RuntimeError('Unexpected installed client baseline')
    expected=read(candidate/'consolidation.json')['outputHashes'];old=read(previous/'consolidation.json')['outputHashes']
    if set(old)-set(expected):raise RuntimeError('Removed pack files require separate migration')
    actual={f'{name}/{rel}':value for name in ['WARLAND_BP','WARLAND_RP'] for rel,value in hashes(candidate/name).items()}
    if actual!=expected:raise RuntimeError('Candidate hashes changed')
    shared=users/'Shared/games/com.mojang';registrations=[]
    for kind,name in [('behavior','WARLAND_BP'),('resource','WARLAND_RP')]:
        uid=read(candidate/name/'manifest.json')['header']['uuid']
        if uid!=read(previous/name/'manifest.json')['header']['uuid']:raise RuntimeError('Unexpected pack UUID change')
        locations=[p.parent for p in (shared/f'{kind}_packs').glob('*/manifest.json') if read(p)['header']['uuid']==uid]
        if len(locations)!=1 or hashes(locations[0])!=hashes(previous/name):raise RuntimeError('Unexpected Shared registration')
        registrations.append((locations[0],name))
    namespace=read(candidate/'WARLAND_BP/manifest.json')['header']['uuid']
    test_plan=read(a.reset_report);DB=load_leveldb(a.project.resolve())
    guard_client_world(world,users);db=DB(str(world/'db'))
    try:
        before=dict(db.items())
        if digest_records(before)!=test_plan['beforeDigest']:raise RuntimeError('Player or terrain data changed since reset was reviewed')
        delta,deleted,reset_report=plan(before,namespace)
        proposed={k:delta.get(k,v) for k,v in before.items() if k not in deleted}
        if digest_records(proposed)!=test_plan['afterDigest']:raise RuntimeError('Fresh beta plan differs from tested stage')
    finally:db.close()
    # Inspection can rewrite LevelDB housekeeping files; verify record identity
    # again before applying the prepared delta. The full original backup exists.
    for folder,name in registrations:
        guard_client_world(world,users);shutil.copytree(folder,backup/'shared'/name)
        if hashes(folder)!=hashes(backup/'shared'/name):raise RuntimeError('Shared backup verification failed')
    guard_client_world(world,users);db=DB(str(world/'db'))
    try:
        if digest_records(dict(db.items()))!=test_plan['beforeDigest']:raise RuntimeError('World changed before applying reset')
        db.put_batch(delta)
        for key in deleted:db.delete(key)
        after=dict(db.items())
        if digest_records(after)!=test_plan['afterDigest']:raise RuntimeError('Installed reset differs from reviewed delta')
        if set(after)!=set(before)-deleted or any(after[k]!=delta.get(k,v) for k,v in before.items() if k not in deleted):raise RuntimeError('Unrelated database records changed')
    finally:db.close()
    guard_client_world(world,users)
    level,fields=reset_level((backup/'world/level.dat').read_bytes())
    (world/'level.dat').write_bytes(level);(world/'level.dat_old').write_bytes(level)
    (world/'levelname.txt').write_text('WARLAND 3 BETA',encoding='utf-8')
    for kind,name in [('behavior','WARLAND_BP'),('resource','WARLAND_RP')]:
        guard_client_world(world,users);shutil.copytree(candidate/name,world/f'{kind}_packs'/name,dirs_exist_ok=True)
        h=read(candidate/name/'manifest.json')['header'];write(world/f'world_{kind}_packs.json',[{'pack_id':h['uuid'],'version':h['version']}])
    for folder,name in registrations:
        guard_client_world(world,users);shutil.copytree(candidate/name,folder,dirs_exist_ok=True)
        if hashes(folder)!=hashes(candidate/name):raise RuntimeError('Shared installation mismatch')
    final=audit(candidate,users,[('client',world)])
    if not all(t['matchesCandidate'] for t in final['targets']):raise RuntimeError('Client pack audit failed')
    unchanged=lambda data:{k:v for k,v in data.items() if not k.startswith(('db/','behavior_packs/','resource_packs/')) and k not in ('level.dat','level.dat_old','levelname.txt','world_behavior_packs.json','world_resource_packs.json')}
    if unchanged(hashes(world))!=unchanged(before_files):raise RuntimeError('Unexpected non-game file changes')
    after_processes=processes()
    servers_preserved=all(p in after_processes for p in before_processes if p['Name'].lower()=='bedrock_server.exe')
    if not servers_preserved:raise RuntimeError('An existing server process changed; inspect before reporting success')
    report={'installed':True,'destination':'normal_client_world','name':'WARLAND 3 BETA','world':str(world),
            'version':read(candidate/'consolidation.json')['version'],'candidate':str(candidate),'backup':str(backup),
            'clientMatchesCandidate':True,'sharedMatchesCandidate':True,'packFiles':len(expected),
            'serverUpdated':False,'serverProcessesPreserved':servers_preserved,'parityWithServer':False,
            'reset':reset_report,'untouchedDatabaseRecords':len(before)-len(delta)-len(deleted),
            'allOtherDatabaseRecordsIdentical':True,'levelFieldsChanged':sorted(fields),
            'clientVisualVerified':False,'worldOpenedInClient':False,'labDatabaseImported':False,
            'installedUtc':datetime.datetime.now(datetime.timezone.utc).isoformat()}
    write(a.report,report);print(json.dumps(report))

if __name__=='__main__':
    p=argparse.ArgumentParser()
    for name in ['world','users','candidate','previous','project','backup-manifest','reset-report','report']:
        p.add_argument('--'+name,required=True,type=Path)
    p.add_argument('--native-reports',required=True,nargs='+',type=Path)
    install(p.parse_args())
