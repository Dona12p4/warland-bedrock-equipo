"""Prepare bounded ruins edits from a CLOSED terrain export, never a live world.

Keeps the intact sets, inventories and container records. Emits exact before/after
subchunks for guarded installation; the source zip is never overwritten.
"""
from pathlib import Path
import argparse, collections, hashlib, json, math, struct, zipfile
import numpy as np
from past_escape_routes import Terrain, AIR, WATER
from past_scene_stage import pack
import past_terrain as nbt

class Editor(Terrain):
    def __init__(self, source):
        super().__init__(source); self.changed=set(); self.counts=collections.Counter()
    def set_block(self,x,y,z,name,kind):
        key=struct.pack('<iiBb',x//16,z//16,47,y//16)
        if key not in self.records:
            raw=nbt.root('',{'name':(8,'minecraft:air'),'states':(10,{}),'version':(3,18168865)})
            self.records[key]=pack(y//16,[[np.zeros(4096,dtype=np.uint32),[raw]]])
        k,i,sy,layers,defs=self.cell(x,y,z)
        before=self.name(x,y,z)
        if before==name:return
        block={'name':(8,name),'states':(10,{}),'version':defs[0][int(layers[0][0][i])].get('version',(3,18168865))}
        raw=nbt.root('',block);ids,pal=layers[0]
        if raw not in pal:pal.append(raw);defs[0].append(block)
        ids[i]=pal.index(raw);self.changed.add(k);self.counts[kind]+=1

def prepare(source,out):
    out.mkdir(parents=True,exist_ok=False);a=Editor(source);original=dict(a.records)
    # Break a diagonal roof/upper-storey section, leaving a readable ruin rather
    # than recolouring an intact house. Containers and the enclosure are excluded.
    materials={'diorite','polished_diorite','oak_stairs','oak_slab','oak_planks','stripped_oak_log','oak_log','glass','glass_pane'}
    removed=[]
    for x in range(207,220):
        for z in range(-856,-837):
            for y in range(64,76):
                name=a.name(x,y,z)
                if name.removeprefix('minecraft:') not in materials:continue
                collapse=((x-214)/5.5)**2+((y-71)/6.5)**2+((z+849)/4.8)**2
                breach=((x-210)/2.3)**2+((y-67)/3.8)**2+((z+845)/2.8)**2
                if collapse<1 or breach<1:
                    a.set_block(x,y,z,'minecraft:air','house_removed');removed.append([x,y,z])
                elif collapse<1.4 and y<73:
                    a.set_block(x,y,z,'minecraft:cobbled_deepslate','house_scorched')
    assert len(removed)>50,'Expected damaged roof and wall not found'
    # Supported fallen masonry: only air, never an item/container/plant overwrite.
    for x,z,h in [(215,-850,2),(216,-850,1),(216,-849,2),(214,-849,1),(213,-848,1),(210,-845,2),(211,-845,1)]:
        for y in range(62,70):
            if a.name(x,y,z)=='minecraft:air' and a.name(x,y-1,z) not in AIR|WATER|{'unloaded'}:
                for yy in range(y,y+h):
                    if a.name(x,yy,z)=='minecraft:air':a.set_block(x,yy,z,'minecraft:cobbled_deepslate','supported_rubble')
                break
    # The existing opaque roof blocks skylight but has open sides through which
    # the vanilla sun is visible. Seal only exterior empty air, behind the fog.
    # This local night enclosure does not alter global time or the intact set.
    edge=set([(x,z)for x in range(128,512)for z in [-960,-577]]+[(x,z)for z in range(-960,-576)for x in [128,511]])
    for x,z in sorted(edge):
        for y in range(40,241):
            if a.name(x,y,z) in {'minecraft:air','unloaded'}:a.set_block(x,y,z,'minecraft:black_concrete','sky_boundary')
    manifest=[]
    with zipfile.ZipFile(out/'delta.zip','w',zipfile.ZIP_DEFLATED)as z:
        for k in sorted(a.changed):
            after=pack(*a.cache[k][:2]);before=original.get(k)
            z.writestr('after/'+k.hex(),after)
            if before is not None:z.writestr('before/'+k.hex(),before)
            manifest.append({'key':k.hex(),'before':hashlib.sha256(before).hexdigest() if before else None,'after':hashlib.sha256(after).hexdigest()})
    report={'source':str(source),'dimension':nbt.DIMENSION,'counts':dict(a.counts),'subchunks':manifest,'removedHouseBlocks':removed,'officialModified':False,'intactSetsModified':False,'clockModified':False}
    (out/'report.json').write_text(json.dumps(report,indent=2),encoding='utf-8')
    print(json.dumps({'counts':dict(a.counts),'subchunks':len(manifest)}))

if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('--source',type=Path,required=True);p.add_argument('--out',type=Path,required=True);a=p.parse_args();prepare(a.source,a.out)
