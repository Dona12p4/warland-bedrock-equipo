"""Extinguish the ruined set in a CLOSED terrain ZIP, preserving intact sets.

No client DB is opened. The exact before/after delta can be conflict-checked by
the existing installer. Walking light is supplied only along the active route.
"""
from pathlib import Path
import argparse, collections, copy, hashlib, json, struct, zipfile
from prepare_past_review_terrain import Editor
from past_scene_stage import pack
import past_terrain as nbt

AIR='minecraft:air'
REPLACE={name:AIR for name in ('torch','soul_torch','redstone_torch','unlit_redstone_torch','lantern','soul_lantern','end_rod','glow_lichen','fire','soul_fire','portal','amethyst_cluster','small_amethyst_bud','medium_amethyst_bud','large_amethyst_bud','brown_mushroom','cave_vines_body_with_berries','cave_vines_head_with_berries')}
REPLACE.update({name:'minecraft:blackstone' for name in ('glowstone','sea_lantern','shroomlight','pearlescent_froglight','ochre_froglight','verdant_froglight','lit_redstone_lamp')})
REPLACE.update({'magma':'minecraft:basalt','lava':'minecraft:obsidian','flowing_lava':'minecraft:obsidian','crying_obsidian':'minecraft:obsidian'})

def darkened(block):
    short=block['name'][1].removeprefix('minecraft:');states=block['states'][1]
    target=REPLACE.get(short)
    if short.startswith('light_block_'):target=AIR
    if target:
        return {'name':(8,target),'states':(10,{}),'version':block.get('version',(3,18168865))}
    result=copy.deepcopy(block)
    if short in ('campfire','soul_campfire') and not states.get('extinguished',(1,0))[1]:
        result['states'][1]['extinguished']=(1,1)
    elif (short=='candle' or short.endswith('_candle') or short.endswith('_candle_cake')) and states.get('lit',(1,0))[1]:
        result['states'][1]['lit']=(1,0)
    elif short in ('lit_furnace','lit_blast_furnace','lit_smoker'):
        result['name']=(8,'minecraft:'+short.removeprefix('lit_'))
    else:return None
    return result

def prepare(source,out):
    out.mkdir(parents=True,exist_ok=False);a=Editor(source);original=dict(a.records);edits=[]
    for key in a.records:
        if len(key)!=10:continue
        cx,cz,tag,sy=struct.unpack('<iiBb',key)
        # Only the enclosed ruined city. Intact exploration is +1024 X and
        # intact cinema is +256 Y; neither range intersects this box.
        if tag!=47 or not(8<=cx<32 and -60<=cz<-36 and 2<=sy<15):continue
        _,_,_,layers,defs=a.cell(cx*16,sy*16,cz*16)
        for layer,((ids,palette),blocks) in enumerate(zip(layers,defs)):
            for old,block in list(enumerate(blocks)):
                new=darkened(block)
                if new is None:continue
                positions=(ids==old).nonzero()[0]
                if not len(positions):continue
                raw=nbt.root('',new)
                if raw not in palette:palette.append(raw);blocks.append(new)
                replacement=palette.index(raw)
                for i in positions:
                    at=[cx*16+int(i)//256,sy*16+int(i)%16,cz*16+(int(i)%256)//16]
                    if not 40<=at[1]<=240:continue
                    ids[i]=replacement;a.changed.add(key);a.counts[block['name'][1]]+=1
                    edits.append({'at':at,'layer':layer,'before':block['name'][1],'after':new['name'][1]})
    manifest=[]
    with zipfile.ZipFile(out/'delta.zip','w',zipfile.ZIP_DEFLATED)as delta,zipfile.ZipFile(out/'terrain-after.zip','w',zipfile.ZIP_DEFLATED)as full:
        for key,value in a.records.items():
            after=pack(*a.cache[key][:2]) if key in a.changed else value;full.writestr(key.hex(),after)
            if key not in a.changed:continue
            delta.writestr('before/'+key.hex(),original[key]);delta.writestr('after/'+key.hex(),after)
            manifest.append({'key':key.hex(),'before':hashlib.sha256(original[key]).hexdigest(),'after':hashlib.sha256(after).hexdigest()})
    assert edits and all(len(bytes.fromhex(m['key']))==10 for m in manifest)
    report={'source':str(source),'counts':dict(a.counts),'subchunks':manifest,'edits':edits,'officialModified':False,'intactSetsPreserved':True,'blockEntityRecordsPreserved':True,'inventoryRecordsInDelta':False,'illumination':'Only temporary active-route light blocks are added at runtime; no static gate lights.'}
    (out/'report.json').write_text(json.dumps(report,indent=2),encoding='utf-8')
    print(json.dumps({'changedBlocks':len(edits),'changedSubchunks':len(manifest),'counts':dict(a.counts)}))

if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('--source',type=Path,required=True);p.add_argument('--out',type=Path,required=True);a=p.parse_args();prepare(a.source,a.out)
