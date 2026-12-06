"""Closed-world update: unified packs plus an explicitly bounded ruins delta.

Preflights on a verified disposable copy, backs up the complete world and Shared,
then checks EVERY unrelated DB record and every file outside packs/DB unchanged.
Does not start or stop Minecraft, BDS, or modify any other world.
"""
from pathlib import Path
from types import SimpleNamespace
import argparse, datetime, json, shutil
from audit_pack_parity import hashes,read,audit
from client_world_guard import guard_client_world
from install_client_pack_update import install as install_packs,protected
from install_unified_update import write,processes
from rebase_past_review_delta import rebase
from apply_past_review_delta import transform
import past_terrain as nbt

def install(a):
    root=Path(__file__).resolve().parents[1]
    world=a.world.resolve();users=a.users.resolve();stage=a.stage.resolve()
    assert stage.is_relative_to(root/'.local') and not stage.exists(),'Use a new disposable preflight directory'
    guard_client_world(world,users)
    original_files=hashes(world)
    shutil.copytree(world/'db',stage/'db')
    guard_client_world(world,users)
    assert hashes(world)==original_files and hashes(stage/'db')==hashes(world/'db'),'World changed during preflight copy'
    DB=nbt.load_leveldb(root.parents[1]);db=DB(str(stage/'db'))
    try:preflight_records=dict(db.items())
    finally:db.close()
    delta=stage/'verified-terrain-delta.zip'
    rebasing=rebase(preflight_records,a.delta.resolve(),delta)
    changes=transform(preflight_records,delta)
    assert changes,'Refuse repeated terrain installation'
    write(stage/'preflight.json',{'worldHashes':original_files,'delta':rebasing,'changedSubchunks':len(changes),'verified':True})
    guard_client_world(world,users)
    assert hashes(world)==original_files,'World changed after terrain review'
    pack_report=a.report.with_name('pack-installation.json')
    install_packs(SimpleNamespace(world=world,users=users,candidate=a.candidate,previous=a.previous,
        backup=a.backup,report=pack_report,native_reports=a.native_reports,removals=None))
    guard_client_world(world,users)
    assert hashes(world/'db')==hashes(a.backup/'world/db'),'DB changed after backup'
    db=DB(str(world/'db'));applied=False
    try:
        before=dict(db.items());assert before==preflight_records,'Record mismatch after backup'
        # No actor, player, block entity, account or world-setting key can enter
        # changes: transform validates dimension and subchunk tag for every key.
        try:
            for k,v in changes.items():db.put(k,v)
            after=dict(db.items())
            assert len(after)==len(before)+sum(k not in before for k in changes)
            assert all(after[k]==v for k,v in before.items() if k not in changes)
            assert all(after[k]==v for k,v in changes.items())
            applied=True
        except BaseException:
            for k in changes:
                if k in before:db.put(k,before[k])
                elif k in db:db.delete(k)
            assert dict(db.items())==before,'Rollback failed: retain backup and report immediately'
            raise
    finally:db.close()
    guard_client_world(world,users)
    def other_files(files):return {k:v for k,v in protected(files).items() if not k.startswith('db/')}
    assert other_files(hashes(world))==other_files(original_files),'A file outside packs/DB changed'
    result=audit(a.candidate.resolve(),users,[('client',world)])
    assert all(t['matchesCandidate'] for t in result['targets'])
    report={**read(pack_report),'terrainInstalled':applied,'terrainSubchunksChanged':len(changes),
        'databaseOpened':True,'databaseFilesIdentical':False,'allNonPackFilesIdentical':False,
        'unrelatedDatabaseRecordsIdentical':True,'preservedDatabaseRecords':len(before)-sum(k in before for k in changes),
        'allFilesOutsidePacksAndDatabaseIdentical':True,'rebase':rebasing,
        'playerRecordsInventoriesAccountsSeasonUnchanged':True,'worldClockUnchanged':True,
        'terrainDelta':str(delta),'serverUpdated':False,'clientVisualVerified':False}
    write(a.report,report);print(json.dumps(report))

if __name__=='__main__':
    p=argparse.ArgumentParser()
    for name in ['world','users','candidate','previous','delta','stage','backup','report']:p.add_argument('--'+name,type=Path,required=True)
    p.add_argument('--native-reports',type=Path,nargs='+',required=True);install(p.parse_args())
