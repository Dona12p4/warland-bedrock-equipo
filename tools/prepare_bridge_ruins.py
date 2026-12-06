"""Build a terrain-only ruins delta from an exported CLOSED backup.

Never opens a client DB. All before-values remain in the archive so the guarded
installer can rebase unrelated edits and reject conflicting user changes.
"""
from pathlib import Path
import argparse,collections,hashlib,json,math,struct,zipfile
from prepare_past_review_terrain import Editor
from past_scene_stage import pack
import past_terrain as nbt

PASS={'minecraft:air','minecraft:vine','minecraft:glow_lichen','minecraft:fern','minecraft:short_grass','minecraft:tallgrass','minecraft:deadbush','minecraft:snow_layer'}
NATURAL={'air','stone','dirt','grass','grass_block','water','flowing_water','bubble_column','bedrock','sand','gravel','clay','mud','moss_block','sculk','light','light_block','lava','flowing_lava'}
PIECES=('planks','log','wood','slab','stairs','brick','glass','concrete','wool','terracotta','fence','wall','trapdoor','door','quartz','cobble','deepslate','blackstone','obsidian','glowstone','coal_block','gold_block','iron_block','leaves','vine','scaffolding','lantern','torch','smooth_stone','chain','bars')

def structural(name):
    short=name.removeprefix('minecraft:')
    return name.startswith('minecraft:') and short not in NATURAL and not short.startswith('light_block') and any(s in short for s in PIECES)

def prepare(source,routes_path,out):
    out.mkdir(parents=True,exist_ok=False)
    a=Editor(source);original=dict(a.records);routes=json.loads(routes_path.read_text(encoding='utf-8'))
    route=[tuple(p) for r in routes.values() for p in r]
    reserved={(x+dx,yy,z+dz) for x,y,z in route for dx in (-1,0,1) for dz in (-1,0,1) for yy in range(y-1,y+3)}
    entities=[]
    for key,value in a.records.items():
        if len(key)!=9 or key[8]!=49:continue
        r=nbt.NBT(value)
        while r.i<len(value):
            _,v=r.root()
            if all(k in v for k in ('x','y','z')):entities.append((tuple(v[k][1] for k in ('x','y','z')),v.get('id',(8,''))[1]))
    support={(x,y,z) for (x,ey,z),kind in entities for y in range(60,min(140,ey+2))}
    support.update((x+dx,y,z+dz) for (x,ey,z),kind in entities for dx in (-1,0,1) for dz in (-1,0,1) for y in range(ey-1,ey+2) if kind!='Campfire')
    def cave(x,y,z):return 338<=x<=369 and -758<=z<=-724
    def protected(x,y,z):return cave(x,y,z) or (x,y,z) in reserved or (x,y,z) in support
    changed=[];regions=collections.Counter();eligible=collections.Counter()
    for x in range(208,432):
      for z in range(-896,-656):
        tx,tz=(x-208)//16,(z+896)//16;cx=208+tx*16+6+(tz%3);cz=-896+tz*16+7+(tx%3)
        for y in range(65,136):
          name=a.name(x,y,z)
          if not structural(name) or protected(x,y,z):continue
          label='city';cut=False
          if 241<=x<=267 and -821<=z<=-796:
            label='house_253';cut=(y>=66 and x>=249 and z<=-801) or ((x-246)/3)**2+((z+809)/4)**2+((y-68)/4)**2<1
          elif 303<=x<=316 and -764<=z<=-750:
            label='statue_309';cut=y>=70 or (x>=310 and y>=66)
          elif 315<=x<=330 and -750<=z<=-735:
            label='statue_321';cut=(y>=68 and x>=320) or ((x-318)/3)**2+((z+743)/5)**2+((y-68)/4)**2<1
          elif 244<=x<=273 and -740<=z<=-713:
            label='portal_258';cut=(y>=99) or (y>=90 and x>=251) or (y>=70 and abs((x-255)*.6+(z+727))<4.5) or (y>=66 and x>=261 and z>=-729)
          else:
            # Broad coherent breaches instead of independent random holes.
            radius=5.5+((tx*3+tz)%4)*.7
            cut=((x-cx)/radius)**2+((z-cz)/(radius*.8))**2<1 and y>=66+((tx+tz)%3)
            cut=cut or (y>=76 and ((x-cx)*.55+(z-cz))>2 and (tx+tz)%3!=0)
          eligible[label]+=1
          if cut:
            a.set_block(x,y,z,'minecraft:air',label+'_collapsed');changed.append((x,y,z));regions[label]+=1
    # Remove small hanging details that lost their attachment in a breach.
    for _ in range(3):
      for x,y,z in tuple(changed):
        for dx,dy,dz in [(1,0,0),(-1,0,0),(0,1,0),(0,-1,0),(0,0,1),(0,0,-1)]:
          p=(x+dx,y+dy,z+dz);name=a.name(*p)
          if protected(*p) or not any(s in name for s in ('vine','lantern','torch','scaffolding')):continue
          if all(a.name(p[0]+xx,p[1]+yy,p[2]+zz) in PASS for xx,yy,zz in [(1,0,0),(-1,0,0),(0,1,0),(0,-1,0),(0,0,1),(0,0,-1)]):a.set_block(*p,'minecraft:air','unsupported_detail');changed.append(p)
    # A breach must not strand fragments in the air. Follow remaining solid
    # neighbours out of the removed surface; retain components reaching real
    # ground, the protected route/cave or a container support. Existing floating
    # features that do not touch this edit are outside this bounded correction.
    neighbours=[(1,0,0),(-1,0,0),(0,1,0),(0,-1,0),(0,0,1),(0,0,-1)]
    seen=set();anchored=set();floating=0
    def solid(p):
        name=a.name(*p)
        return name not in PASS|{'unloaded','minecraft:water','minecraft:flowing_water','minecraft:lava','minecraft:flowing_lava'} and not name.startswith('minecraft:light_block')
    seeds={ (x+dx,y+dy,z+dz) for x,y,z in changed for dx,dy,dz in neighbours }
    for seed in sorted(seeds):
        if seed in seen or not solid(seed):continue
        todo=[seed];seen.add(seed);part=[];supported=False
        while todo:
            p=todo.pop();part.append(p);x,y,z=p
            if y<=64 or protected(x,y,z) or not(208<x<431 and -896<z<-657 and y<136):
                supported=True;continue
            for dx,dy,dz in neighbours:
                q=(x+dx,y+dy,z+dz)
                if q in anchored:supported=True
                elif q not in seen and solid(q):seen.add(q);todo.append(q)
        if supported:anchored.update(part)
        else:
            for p in part:
                if structural(a.name(*p)) and not protected(*p):
                    a.set_block(*p,'minecraft:air','unsupported_fragment');changed.append(p);floating+=1
    # Low, supported rubble on real ground outside walking lanes. No floating
    # reconstruction pieces and no overwrites of water, containers or plants.
    rubble=[];used=set()
    for x,y,z in changed[::43]:
      xx,zz=x+(y%3)-1,z+((y//3)%3)-1
      if (xx,zz) in used:continue
      used.add((xx,zz))
      for yy in range(62,69):
        if protected(xx,yy,zz):continue
        below=a.name(xx,yy-1,zz)
        if a.name(xx,yy,zz)!='minecraft:air' or below in PASS|{'unloaded','minecraft:water','minecraft:flowing_water','minecraft:bubble_column'} or below.startswith('minecraft:light_block'):continue
        for dy in range(1+(x+z)%2):
          if a.name(xx,yy+dy,zz)=='minecraft:air' and not protected(xx,yy+dy,zz):a.set_block(xx,yy+dy,zz,'minecraft:cobbled_deepslate','supported_rubble');rubble.append([xx,yy+dy,zz])
        break
    for x,y,z in route:
        assert a.name(x,y,z) in PASS or a.name(x,y,z).startswith('minecraft:light_block'),('blocked feet',x,y,z)
        assert a.name(x,y+1,z) in PASS or a.name(x,y+1,z).startswith('minecraft:light_block'),('blocked head',x,y,z)
        assert a.name(x,y-1,z) not in {'minecraft:water','minecraft:flowing_water','minecraft:air'},('route floor',x,y,z)
    manifest=[]
    with zipfile.ZipFile(out/'delta.zip','w',zipfile.ZIP_DEFLATED) as dst,zipfile.ZipFile(out/'terrain-after.zip','w',zipfile.ZIP_DEFLATED) as full:
      for k,v in a.records.items():
        after=pack(*a.cache[k][:2]) if k in a.changed else v;full.writestr(k.hex(),after)
        if k in a.changed and after!=original[k]:
          assert len(k)==10 and k[8]==47 and struct.unpack('<b',k[9:])[0]<9
          dst.writestr('before/'+k.hex(),original[k]);dst.writestr('after/'+k.hex(),after)
          manifest.append({'key':k.hex(),'before':hashlib.sha256(original[k]).hexdigest(),'after':hashlib.sha256(after).hexdigest()})
    assert all(regions[k]>30 for k in ('house_253','statue_309','statue_321','portal_258')),dict(regions)
    report={'source':str(source),'counts':dict(a.counts),'removedByRegion':dict(regions),'eligibleByRegion':dict(eligible),'subchunks':manifest,'routeCellsVerified':len(set(route)),'protectedCave':[338,369,-758,-724],'blockEntitiesAndSupportsPreserved':True,'intactSetsPreserved':True,'inventoryRecordsInDelta':False,'officialModified':False,'rubble':rubble}
    (out/'report.json').write_text(json.dumps(report,indent=2),encoding='utf-8')
    print(json.dumps({k:report[k]for k in ('counts','removedByRegion','routeCellsVerified')}))

if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('--source',type=Path,required=True);p.add_argument('--routes',type=Path,required=True);p.add_argument('--out',type=Path,required=True);a=p.parse_args();prepare(a.source,a.routes,a.out)
