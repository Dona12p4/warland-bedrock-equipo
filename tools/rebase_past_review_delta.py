"""Rebase planned block changes on a CLOSED disposable DB copy, preserving edits.

Only cells changed by the planned delta are considered. A changed target cell is
a conflict; edits elsewhere in the same subchunk remain byte-identical in NBT.
"""
from pathlib import Path
import argparse,json,struct,zipfile
import numpy as np
import past_terrain as nbt
from past_scene_stage import unpack,pack

AIR=nbt.root('',{'name':(8,'minecraft:air'),'states':(10,{}),'version':(3,18168865)})
def signature(raw):
    _,v=nbt.NBT(raw).root();return (v['name'][1],json.dumps(v['states'][1],sort_keys=True))
def layer(layers,index):return layers[index] if index<len(layers) else [np.zeros(4096,dtype=np.uint32),[AIR]]

def rebase(records,source,out):
    _,table=nbt.NBT(records[b'DimensionNameIdTable']).root();dim=table['entries'][1][nbt.DIMENSION][1]
    result=[];conflicts=[];rebased=0
    with zipfile.ZipFile(source)as z:
        files=set(z.namelist())
        for name in sorted(files):
            if not name.startswith('after/'):continue
            sh=name.split('/')[1];short=bytes.fromhex(sh);key=short[:8]+struct.pack('<i',dim)+short[8:]
            base=z.read('before/'+sh) if 'before/'+sh in files else None;target=z.read(name);current=records.get(key)
            if base==current:result.append((sh,current,target));continue
            if current==target:continue
            sy,desired=unpack(target);old=unpack(base)[1]if base else [];now=unpack(current)[1]if current else []
            for li in range(max(len(old),len(desired))):
                oi,op=layer(old,li);di,dp=layer(desired,li);ni,npal=layer(now,li)
                os=list(map(signature,op));ds=list(map(signature,dp));ns=list(map(signature,npal))
                for i in range(4096):
                    before,after=os[int(oi[i])],ds[int(di[i])]
                    if before==after:continue
                    actual=ns[int(ni[i])]
                    if actual==after:continue
                    if actual!=before:conflicts.append({'subchunk':sh,'layer':li,'index':i,'before':before,'current':actual,'planned':after});continue
                    raw=dp[int(di[i])]
                    if raw not in npal:npal.append(raw);ns.append(after)
                    ni[i]=npal.index(raw)
                if li>=len(now):now.append([ni,npal])
            result.append((sh,current,pack(sy,now)));rebased+=1
    if conflicts:raise RuntimeError('Changed target cells require a new review: '+json.dumps(conflicts[:12]))
    with zipfile.ZipFile(out,'w',zipfile.ZIP_DEFLATED)as z:
        for sh,before,after in result:
            if before is not None:z.writestr('before/'+sh,before)
            z.writestr('after/'+sh,after)
    return {'subchunks':len(result),'rebasedSubchunks':rebased,'targetCellConflicts':0,'preservesUnrelatedCellEdits':True}

if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('--stage-db',type=Path,required=True);p.add_argument('--source',type=Path,required=True);p.add_argument('--out',type=Path,required=True);a=p.parse_args()
    root=Path(__file__).resolve().parents[1];assert a.stage_db.resolve().is_relative_to(root/'.local');assert not a.out.exists()
    DB=nbt.load_leveldb(root.parents[1]);db=DB(str(a.stage_db.resolve()))
    try:records=dict(db.items())
    finally:db.close()
    report=rebase(records,a.source,a.out);a.out.with_suffix('.json').write_text(json.dumps(report,indent=2),encoding='utf-8');print(json.dumps(report))
