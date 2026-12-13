"""Render inventory sprites from the approved hook mesh and embedded R3 atlas."""
import base64
import io
import json
import math
import sys
from pathlib import Path

from PIL import Image

def rotate(point, angles):
    x, y, z = point
    for axis, angle in enumerate(angles):
        c, s = math.cos(math.radians(angle)), math.sin(math.radians(angle))
        if axis == 0: y, z = y*c-z*s, y*s+z*c
        if axis == 1: x, z = x*c+z*s, -x*s+z*c
        if axis == 2: x, y = x*c-y*s, x*s+y*c
    return x, y, z

def sprite(elements, atlas):
    # Each face is affine in the orthographic thumbnail; sample the original UV islands.
    faces = {'north':(1,0,3,2),'south':(4,5,6,7),'west':(0,4,7,3),
             'east':(5,1,2,6),'up':(3,7,6,2),'down':(0,1,5,4)}
    quads = []
    for e in elements:
        a,b = e['from'], e['to']
        vertices = [(a[0],a[1],a[2]),(b[0],a[1],a[2]),(b[0],b[1],a[2]),(a[0],b[1],a[2]),
                    (a[0],a[1],b[2]),(b[0],a[1],b[2]),(b[0],b[1],b[2]),(a[0],b[1],b[2])]
        view=[]
        for v in vertices:
            local=rotate([v[i]-e['origin'][i] for i in range(3)], e['rotation'])
            view.append(rotate([local[i]+e['origin'][i] for i in range(3)],(0,55,0)))
        view=[rotate(v,(57,0,-22)) for v in view]
        for key,ix in faces.items():
            quads.append(([view[i] for i in ix], e['faces'][key]['uv'],key))
    vx=[p[0] for q,_,_ in quads for p in q];vy=[p[1] for q,_,_ in quads for p in q]
    scale=29/max(max(vx)-min(vx),max(vy)-min(vy))
    cx=(min(vx)+max(vx))/2;cy=(min(vy)+max(vy))/2
    zbuffer=[-math.inf]*1024
    image=Image.new('RGBA',(32,32))
    for points,(u0,v0,u1,v1),key in quads:
        p,q,_,r=points
        ax,ay,az=[q[i]-p[i] for i in range(3)]
        bx,by,bz=[r[i]-p[i] for i in range(3)]
        det=ax*by-ay*bx
        if abs(det)<1e-7: continue
        for py in range(32):
            for px in range(32):
                x,y=cx+(px-15.5)/scale-p[0], cy-(py-15.5)/scale-p[1]
                u,v=(x*by-y*bx)/det,(ax*y-ay*x)/det
                if not (0<=u<1 and 0<=v<1):continue
                idx=py*32+px;depth=p[2]+u*az+v*bz
                if depth<zbuffer[idx]:continue
                zbuffer[idx]=depth
                tx=min(u1-1,int(u0+u*(u1-u0)));ty=min(v1-1,int(v0+(1-v)*(v1-v0)))
                rgb=atlas.getpixel((tx,ty))
                light={'up':1.13,'down':.83,'west':.91,'east':1,'north':.97,'south':1.05}[key]
                image.putpixel((px,py),(*[min(255,round(c*light)) for c in rgb[:3]],255))
    return image

def main(source,output):
    model=json.loads(source.read_text())
    atlas=Image.open(io.BytesIO(base64.b64decode(model['textures'][0]['source'].split(',')[1]))).convert('RGBA')
    tip=next(g for g in model['groups'] if g['name']=='cabezal')
    def find(nodes):
        for node in nodes:
            if not isinstance(node,dict):continue
            if node['uuid']==tip['uuid']:return set(node['children'])
            match=find(node['children'])
            if match:return match
    ids=find(model['outliner'])
    for item,elements in [('molt_hook',model['elements']),('molt_claw',[e for e in model['elements'] if e['uuid'] in ids])]:
        sprite(elements,atlas).save(output/('warland_venue_'+item+'.png'))

if __name__=='__main__':main(Path(sys.argv[1]),Path(sys.argv[2]))
