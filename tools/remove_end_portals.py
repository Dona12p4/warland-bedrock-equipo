"""Precise End portal delta for a CLOSED world, with a verified full backup.

Never regenerates chunks or changes inventories, players, Nether portals,
WARLAND rifts, other block entities, structures or dimension registrations.
"""
from pathlib import Path
import argparse, collections, hashlib, json, shutil, struct
import past_terrain as nbt
from install_unified_update import guard
from audit_pack_parity import hashes

TARGETS={'minecraft:end_portal','minecraft:end_portal_frame','minecraft:end_gateway'}

def clean_subchunk(data):
    r=nbt.NBT(data);version=r.num('B')
    if version not in (8,9):raise ValueError('Unsupported subchunk '+str(version))
    layers=r.num('B')
    if version==9:r.take(1)
    out=[data[:r.i]];removed=collections.Counter()
    for _ in range(layers):
        start=r.i;header=r.num('B');bits=header>>1
        if header&1:raise ValueError('Runtime palette in saved subchunk')
        if bits not in (0,1,2,3,4,5,6,8,16):raise ValueError('Unexpected bit width')
        targets={};words=b''
        if bits:
            per=32//bits;words=r.take(((4096+per-1)//per)*4);mask=(1<<bits)-1
        count=1 if bits==0 and data[r.i]==10 else r.num('i')
        out.append(data[start:r.i])
        for index in range(count):
            begin=r.i;name,value=r.root();block=value['name'][1]
            if block in TARGETS:
                targets[index]=block
                value['name']=(8,'minecraft:air');value['states']=(10,{})
                out.append(nbt.root(name,value))
            else:out.append(data[begin:r.i])
        # Most terrain contains no portals: decode block positions only when
        # a target palette is present, instead of 4096 iterations per layer.
        if targets:
            if not bits:removed[targets[0]]+=4096
            else:
                for i in range(4096):
                    word=struct.unpack_from('<I',words,(i//per)*4)[0]
                    index=(word>>((i%per)*bits))&mask
                    if index in targets:removed[targets[index]]+=1
    if r.i!=len(data):raise ValueError('Trailing subchunk bytes')
    return b''.join(out),removed

def clean_entities(data):
    r=nbt.NBT(data);parts=[];removed=0
    while r.i<len(data):
        start=r.i;_,value=r.root()
        if value.get('id',(0,''))[1] in ('EndGateway','EndPortal'):removed+=1
        else:parts.append(data[start:r.i])
    return b''.join(parts),removed

def plan(records):
    delta={};counts=collections.Counter();entities=0;subchunks=0
    for key,value in records.items():
        if len(key) not in (9,10,13,14):continue
        tag=key[8 if len(key) in (9,10) else 12]
        if tag==47 and len(key) in (10,14):
            updated,n=clean_subchunk(value);counts.update(n);subchunks+=1
        elif tag==49 and len(key) in (9,13):
            updated,n=clean_entities(value);entities+=n
        else:continue
        if updated!=value:delta[key]=updated
    return delta,{'blocksRemoved':dict(counts),'portalBlockEntitiesRemoved':entities,
                  'scannedSubchunks':subchunks,'changedRecords':len(delta)}

def apply(world,backup,server,project):
    world=world.resolve();backup=backup.resolve();guard(server.resolve())
    if not (world/'db/CURRENT').is_file():raise ValueError('Not a Bedrock world')
    if backup.exists() or world==backup or world in backup.parents:raise ValueError('Use a fresh external backup')
    before_files=hashes(world);shutil.copytree(world,backup)
    if hashes(backup)!=before_files or hashes(world)!=before_files:raise RuntimeError('Backup mismatch')
    guard(server.resolve());DB=nbt.load_leveldb(project);db=DB(str(world/'db'))
    try:
        before=dict(db.items());delta,report=plan(before)
        if delta:db.put_batch(delta)
        after=dict(db.items())
        if set(after)!=set(before):raise RuntimeError('Unexpected record keys')
        if any(after[k]!=delta.get(k,v) for k,v in before.items()):raise RuntimeError('Unrelated data changed')
        remaining,_=plan(after)
        if remaining:raise RuntimeError('End portal delta not idempotent')
        report.update(backup=str(backup),world=str(world),allOtherRecordsIdentical=True,
                      originalRecords=len(before),remainingEndPortals=0)
        return report
    finally:db.close()

if __name__=='__main__':
    p=argparse.ArgumentParser()
    for name in ('world','backup','server','project','report'):p.add_argument('--'+name,type=Path,required=True)
    a=p.parse_args();result=apply(a.world,a.backup,a.server,a.project)
    a.report.parent.mkdir(parents=True,exist_ok=True);a.report.write_text(json.dumps(result,indent=2),encoding='utf-8')
    print(json.dumps(result))
