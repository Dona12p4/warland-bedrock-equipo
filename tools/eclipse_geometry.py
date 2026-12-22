"""Bedrock surface spacing for the four Eclipse cabinets, in model pixels."""
import math
from itertools import combinations
from pathlib import Path
import json

def parts(model):
    # Each group is in its own local coordinates. The tilted tray, including
    # all 12 sectors, shares one moving frame. A reel tile wraps out of view.
    for bone in model['bones']:
        name=bone['name']
        frame='tray' if bone.get('parent')=='atril' else name if name.startswith('cinta') else 'base'
        for i,cube in enumerate(bone.get('cubes',[])):
            yield frame,name,i,cube

def projection(c,axis):
    angle=math.radians(c.get('rotation',[0,0,0])[1])
    cx,cz=(c['origin'][i]+c['size'][i]/2 for i in (0,2))
    u,v=math.cos(angle),math.sin(angle)
    if 'pivot' in c:
        x,_,z=c['pivot']
        cx,cz=x+(cx-x)*u+(cz-z)*v,z-(cx-x)*v+(cz-z)*u
    a,b=axis
    middle=a*cx+b*cz
    radius=(abs(a*u-b*v)*c['size'][0]+abs(a*v+b*u)*c['size'][2])/2
    return middle-radius,middle+radius

def overlaps(a,b,axis):
    if axis==1:
        for c in [a,b]:
            t=math.radians(c.get('rotation',[0,0,0])[1])
            for direction in [(math.cos(t),-math.sin(t)),(math.sin(t),math.cos(t))]:
                r,s=projection(a,direction),projection(b,direction)
                if min(r[1],s[1])-max(r[0],s[0])<.0001:return False
        return True
    if a.get('rotation') or b.get('rotation'):return False
    for j in range(3):
        if j==axis:continue
        lo=max(c['origin'][j] for c in [a,b])
        hi=min(c['origin'][j]+c['size'][j] for c in [a,b])
        if hi-lo<.0001:return False
    return True

def shared(first,second):
    group,_,_,a=first
    other,_,_,b=second
    if group!=other:return
    for k in [1,0,2]:
        for side in (0,1):
            if abs(a['origin'][k]+side*a['size'][k]-b['origin'][k]-side*b['size'][k])<.0001 and overlaps(a,b,k):
                yield k,side

def conflicts(model):
    return sum(1 for a,b in combinations(parts(model),2) for _ in shared(a,b))

def finish(model):
    previous=[]
    for part in parts(model):
        cube=part[-1]
        # Keep atlas samples away from the unrelated colour on the next tile.
        for uv in cube['uv'].values():
            if uv['uv_size']==[16,16]:
                uv['uv']=[n+2 for n in uv['uv']];uv['uv_size']=[12,12]
        # Recess only the face that fights for the same depth. The opposite
        # face, pivots, motion, gameplay anchors and collision never move.
        for _ in range(20):
            clash=next((c for prev in previous for c in shared(part,prev)),None)
            if not clash:break
            k,side=clash
            delta=min(.035,cube['size'][k]/8)
            if not side:cube['origin'][k]=round(cube['origin'][k]+delta,6)
            cube['size'][k]=round(cube['size'][k]-delta,6)
        previous.append(part)
    assert conflicts(model)==0

def seal_cabinets(directory):
    for f in sorted(directory.glob('eclipse_*.geo.json')):
        obj=json.loads(f.read_text(encoding='utf8'))
        model=obj['minecraft:geometry'][0]
        before=conflicts(model)
        finish(model)
        print(f.stem,before,'->',conflicts(model))
        f.write_text(json.dumps(obj,ensure_ascii=False,separators=(',',':'))+'\n',encoding='utf8',newline='\n')

if __name__=='__main__':
    seal_cabinets(Path(__file__).resolve().parents[1]/'packs/resource_packs/WARLAND_UmbralLoading_RP/models/entity')
