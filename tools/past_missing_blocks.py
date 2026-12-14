"""Remove confirmed orphan block types from a closed El Pasado staging copy only."""
from collections import Counter
from pathlib import Path
import hashlib
import json
import struct

import numpy as np
from past_routes_terrain import Map, PAST, layers, packed, tile
from past_terrain import NBT

# BDS BlockTypes did not register these historical IDs. The block API still
# returns the old string even when clients draw the "unknown" cube.
LEGACY = frozenset(json.loads(Path(__file__).with_name('past_missing_ids.json').read_text('utf8')))
PLACEHOLDERS = frozenset(('minecraft:unknown','minecraft:info_update','minecraft:info_update2'))
MISSING = LEGACY | PLACEHOLDERS
PREFIX = struct.pack('<iB', PAST, 47)
HINTS = tuple(prefix.encode() for prefix in sorted({s.split(':')[0]+':' for s in LEGACY}|PLACEHOLDERS))


def is_target(key, value):
    return len(key)==14 and key[8:13]==PREFIX and any(prefix in value for prefix in HINTS)


def replace_missing(key, value):
    if not is_target(key, value):
        return value, Counter(), set()
    cx,cz,_,_,sy = struct.unpack('<iiiBb', key)
    original = list(layers(value))
    result = []
    stats = Counter()
    positions = set()
    for cells, palette in original:
        ids = [block['name'][1] for block in palette]
        remove = {i for i, name in enumerate(ids) if name in MISSING}
        if not remove:
            result.append((cells, palette))
            continue
        keep = [i for i in range(len(palette)) if i not in remove]
        target = [palette[i] for i in keep]
        air = next((i for i, p in enumerate(target) if p['name'][1]=='minecraft:air'), None)
        if air is None:
            air = len(target)
            target.append(tile('air'))
        index = np.full(len(ids),air,dtype=np.int16)
        for i,old in enumerate(keep):
            index[old] = i
        for i in remove:
            coords = np.argwhere(cells==i)
            if len(coords):
                stats[ids[i]] += len(coords)
                positions.update((cx*16+x,sy*16+y,cz*16+z) for x,y,z in coords.tolist())
        result.append((index[cells],target))
    if not stats:
        return value, stats, positions
    encoded = packed(result,sy)
    # Independent validation of every position, all states and both fluid layers.
    check = list(layers(encoded))
    assert len(check)==len(original)
    for (old,oldpal),(new,newpal) in zip(original,check):
        for i,item in enumerate(oldpal):
            ix = np.unique(new[old==i])
            if not len(ix):
                continue
            assert len(ix)==1
            block = newpal[ix[0]]
            if item['name'][1] in MISSING:
                assert block['name'][1]=='minecraft:air'
            else:
                assert block==item
    return encoded, stats, positions


def audit_or_apply(project, stage, registry_report, apply=False):
    # Refuse live worlds, including the permanent BDS, and incomplete registry data.
    stage = Path(stage).resolve()
    assert stage.is_relative_to(Path('.local').resolve()) and (stage/'.warland-past-stage').is_file()
    result = registry_report['menuResult']
    assert registry_report['passed'] and registry_report['quitCorrectly'] and result['passed']
    assert set(result['missing'])==LEGACY and len(LEGACY)==27
    assert all(result['samples'].get(name)==name for name in LEGACY)
    m = Map(stage,project)
    stats=Counter()
    positions=set()
    updates={}
    count=0
    try:
        for k,v in m.db.items():
            if len(k)!=14 or k[8:13]!=PREFIX:continue
            count+=1
            data,n,pos=replace_missing(k,v)
            if n:
                stats.update(n)
                positions.update(pos)
                updates[k]=data
        assert count>0
        # Do not orphan a live block inventory or remove a sign or command.
        for cx,cz in {(x//16,z//16) for x,_,z in positions}:
            data=m.get(struct.pack('<iiiB',cx,cz,PAST,49)) or b''
            reader=NBT(data)
            while reader.i<len(data):
                _,entity=reader.root()
                point=tuple(entity.get(a,(0,None))[1] for a in 'xyz')
                if point in positions:
                    raise ValueError(('Review associated block entity first',point,entity.get('id')))
        if apply and updates:
            m.db.put_batch(updates)
            assert all(m.get(k)==v for k,v in updates.items())
        return dict(dimension=PAST,scanned=count,blocks=sum(stats.values()),subchunks=len(updates),
                    counts=dict(sorted(stats.items())),applied=apply,
                    patches={k.hex():hashlib.sha256(v).hexdigest() for k,v in updates.items()})
    finally:
        m.close()


def verify_copies(project, original, destination, report):
    # The whole key set and every unrelated value must match. In particular
    # this verifies player records, inventories, all other dimensions and tags.
    before=Map(Path(original),project)
    after=Map(Path(destination),project)
    reviewed=0
    changed={}
    try:
        for key,old in before.db.items():
            new=after.get(key)
            expected,counts,_=replace_missing(key,old)
            assert new==expected,key.hex()
            if counts:
                changed[key.hex()]=hashlib.sha256(new).hexdigest()
                assert not replace_missing(key,new)[1]
            reviewed+=1
        assert changed==report['patches'] and reviewed==sum(1 for _ in after.db.items())
        return dict(records=reviewed,modified=len(changed),identical=reviewed-len(changed),onlyPast=True)
    finally:
        before.close()
        after.close()
