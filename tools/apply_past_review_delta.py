"""Apply a verified ruins subchunk delta to a stopped, disposable stage.

The CLI deliberately rejects installed worlds. A future official installation
must first use the closed-world guard and a complete verified backup.
"""
from pathlib import Path
import argparse, hashlib, json, struct, zipfile
import past_terrain as nbt

def transform(records,delta):
    _,table=nbt.NBT(records[b'DimensionNameIdTable']).root()
    dim=table['entries'][1][nbt.DIMENSION][1];assert dim>=1000
    changes={};conflicts=[]
    with zipfile.ZipFile(delta) as z:
        for name in z.namelist():
            if not name.startswith('after/'):continue
            short=bytes.fromhex(name.split('/')[1]);assert len(short)==10 and short[8]==47
            x,zpos=struct.unpack('<ii',short[:8]);assert 8<=x<=31 and -60<=zpos<=-37
            key=short[:8]+struct.pack('<i',dim)+short[8:]
            previous=z.read('before/'+short.hex()) if 'before/'+short.hex() in z.namelist() else None
            current=records.get(key);replacement=z.read(name)
            if current==replacement:continue
            if current!=previous:conflicts.append(short.hex())
            else:changes[key]=replacement
    if conflicts:raise RuntimeError('Terrain changed since planning; rebase these subchunks before installing: '+','.join(conflicts[:20]))
    return changes

def apply_stage(world,delta,root):
    world=world.resolve();assert world.is_relative_to((root/'.local').resolve()),'Only disposable local stages'
    from install_unified_update import processes
    assert not any(str(world.parent.parent).lower() in str(p).lower() for p in processes() if p['Name'].lower()=='bedrock_server.exe'),'Stage may be running'
    DB=nbt.load_leveldb(root.parents[1]);db=DB(str(world/'db'))
    try:
        before=dict(db.items());changes=transform(before,delta)
        for k,v in changes.items():db.put(k,v)
        after=dict(db.items())
        assert len(after)==len(before)+sum(k not in before for k in changes)
        assert all(after[k]==v for k,v in before.items() if k not in changes)
        assert all(after[k]==v for k,v in changes.items())
        report={'stage':str(world),'changedSubchunks':len(changes),'otherRecordsPreserved':len(before)-sum(k in before for k in changes),'allOtherRecordsIdentical':True,'officialModified':False}
    finally:db.close()
    (world.parent/'terrain-application.json').write_text(json.dumps(report,indent=2),encoding='utf-8');print(json.dumps(report))

if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('--world',required=True,type=Path);p.add_argument('--delta',required=True,type=Path);a=p.parse_args();apply_stage(a.world,a.delta,Path(__file__).resolve().parents[1])
