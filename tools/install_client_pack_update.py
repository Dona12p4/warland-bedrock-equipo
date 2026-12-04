"""Pack-only update of a CLOSED normal client world; never opens a database.

Requires exact installed baseline and successful native reports. Backups and
file verification include DB/level/player state. Existing BDS stays online.
"""
from pathlib import Path, PurePosixPath
import argparse,datetime,json,shutil,hashlib
from audit_pack_parity import hashes,audit,read
from client_world_guard import guard_client_world
from install_unified_update import processes,write

def protected(files):
    return {k:v for k,v in files.items() if not k.startswith(('behavior_packs/','resource_packs/'))
            and k not in ('world_behavior_packs.json','world_resource_packs.json')}

def checked_removals(old,expected,manifest):
    removed=set(old)-set(expected)
    approved=read(manifest) if manifest else {}
    if set(approved)!=removed or any(approved[k]!=old[k] for k in removed):
        raise RuntimeError('File removals require their exact old hashes in an explicit migration')
    for key in removed:
        path=PurePosixPath(key)
        if path.is_absolute() or '..' in path.parts or len(path.parts)<2 or path.parts[0] not in ('WARLAND_BP','WARLAND_RP'):
            raise RuntimeError('Invalid pack removal path')
    return removed

def retire_files(folder,name,removed,old):
    for key in sorted(removed):
        part=PurePosixPath(key)
        if part.parts[0]!=name:continue
        target=(folder/Path(*part.parts[1:])).resolve()
        if not target.is_relative_to(folder.resolve()) or not target.is_file() or hashlib.sha256(target.read_bytes()).hexdigest()!=old[key]:
            raise RuntimeError('Retired file changed after backup: '+key)
        target.unlink()

def install(a):
    world=a.world.resolve();users=a.users.resolve();candidate=a.candidate.resolve();previous=a.previous.resolve()
    backup=a.backup.resolve()
    if backup.exists() or backup.is_relative_to(world) or world.is_relative_to(backup):raise RuntimeError('Use a new separate backup directory')
    before_processes=guard_client_world(world,users)
    for report in a.native_reports:
        native=read(report)
        if not native['passed'] or not native['quitCorrectly'] or native['errors']:raise RuntimeError('Native checks are incomplete')
    old=read(previous/'consolidation.json')['outputHashes'];expected=read(candidate/'consolidation.json')['outputHashes']
    removed=checked_removals(old,expected,getattr(a,'removals',None))
    for stage in (previous,candidate):
        audit(stage,users,[])  # Validate every candidate file against its manifest.
    if not all(t['matchesCandidate'] for t in audit(previous,users,[('client',world)])['targets']):raise RuntimeError('Client baseline changed')
    shared=users/'Shared/games/com.mojang';registrations=[]
    for kind,name in [('behavior','WARLAND_BP'),('resource','WARLAND_RP')]:
        h=read(candidate/name/'manifest.json')['header'];old_h=read(previous/name/'manifest.json')['header']
        if h['uuid']!=old_h['uuid'] or h['version']==old_h['version']:raise RuntimeError('Unexpected UUID or repeated update')
        locations=[p.parent for p in (shared/f'{kind}_packs').glob('*/manifest.json') if read(p)['header']['uuid']==h['uuid']]
        if len(locations)!=1 or hashes(locations[0])!=hashes(previous/name):raise RuntimeError('Shared baseline changed')
        registrations.append((locations[0],name))
    before_files=hashes(world)
    guard_client_world(world,users);shutil.copytree(world,backup/'world')
    if hashes(world)!=before_files or hashes(backup/'world')!=before_files:raise RuntimeError('World backup mismatch')
    for folder,name in registrations:
        guard_client_world(world,users);shutil.copytree(folder,backup/'shared'/name)
        if hashes(folder)!=hashes(backup/'shared'/name):raise RuntimeError('Shared backup mismatch')
    write(backup/'verification.json',{'world':str(world),'worldHashes':before_files,'previous':str(previous),'candidate':str(candidate),'verified':True})
    for kind,name in [('behavior','WARLAND_BP'),('resource','WARLAND_RP')]:
        guard_client_world(world,users)
        if protected(hashes(world))!=protected(before_files):raise RuntimeError('World state changed before update')
        shutil.copytree(candidate/name,world/f'{kind}_packs'/name,dirs_exist_ok=True)
        retire_files(world/f'{kind}_packs'/name,name,removed,old)
        h=read(candidate/name/'manifest.json')['header'];write(world/f'world_{kind}_packs.json',[{'pack_id':h['uuid'],'version':h['version']}])
    for folder,name in registrations:
        guard_client_world(world,users);shutil.copytree(candidate/name,folder,dirs_exist_ok=True)
        retire_files(folder,name,removed,old)
        if hashes(folder)!=hashes(candidate/name):raise RuntimeError('Shared verification failed')
    final=audit(candidate,users,[('client',world)])
    if not all(t['matchesCandidate'] for t in final['targets']):raise RuntimeError('Final client verification failed')
    if protected(hashes(world))!=protected(before_files):raise RuntimeError('Data outside packs changed')
    after_processes=processes()
    preserved=all(p in after_processes for p in before_processes if p['Name'].lower()=='bedrock_server.exe')
    if not preserved:raise RuntimeError('Existing BDS process changed')
    report={'installed':True,'world':str(world),'candidate':str(candidate),'backup':str(backup),
            'version':read(candidate/'consolidation.json')['version'],'packFiles':len(expected),'retiredPackFiles':len(removed),
            'clientMatchesCandidate':True,'sharedMatchesCandidate':True,'databaseOpened':False,
            'databaseFilesIdentical':True,'allNonPackFilesIdentical':True,'playerReset':False,
            'serverUpdated':False,'serverProcessesPreserved':preserved,'parityWithServer':False,
            'clientVisualVerified':False,'installedUtc':datetime.datetime.now(datetime.timezone.utc).isoformat()}
    write(a.report,report);print(json.dumps(report))

if __name__=='__main__':
    p=argparse.ArgumentParser()
    for name in ['world','users','candidate','previous','backup','report']:p.add_argument('--'+name,required=True,type=Path)
    p.add_argument('--native-reports',required=True,nargs='+',type=Path)
    p.add_argument('--removals',type=Path)
    install(p.parse_args())
