"""Retouch the two R2 models, keeping their rig and motion tracks."""
import base64
import io
import json
import math
from pathlib import Path
from PIL import Image

HERE = Path(__file__).resolve().parent
PREVIOUS = HERE.parent/'revision_02'

def load(name):
    return json.loads((PREVIOUS/name).read_text())

def save(name, model):
    (HERE/name).write_text(json.dumps(model, separators=(',', ':')))

def reshape(part, center, size, rotation):
    part.update(origin=center, rotation=rotation)
    part['from'] = [round(c-s/2, 5) for c,s in zip(center,size)]
    part['to'] = [round(c+s/2, 5) for c,s in zip(center,size)]

def fix_claw():
    model = load('crustaceo.bbmodel')
    parts = {e['name']:e for e in model['elements']}
    # Both roof planes of the root and the first hook segment were at Y=16.8.
    parts['garfio_base']['to'][1] = 16.48
    # Fit the three bands to the tilted sheath, keeping clearance on all four faces.
    pitch = math.radians(-3)
    for i in range(3):
        dz = 1.8-i*3
        center = [24.3,15.1-dz*math.sin(pitch),-21.8+dz*math.cos(pitch)]
        reshape(parts[f'lanzador_anillo{i}'],center,[8.15,6.76,1.25],[-3,0,0])
    model['name'] = 'Crustáceo costero · R3'
    save('crustaceo.bbmodel',model)

# Each material has a shadow, midtone, light, and a small edge accent.
PALETTES = {
    'shell': ('#194a4c','#276869','#41837e','#88ad92'),
    'leather': ('#29232c','#48383c','#61494a','#8b6860'),
    'copper': ('#663f39','#9d6044','#bf8051','#dfab70'),
    'ivory': ('#967a53','#c8aa77','#e1c693','#f0dbb0'),
    'flax': ('#78623f','#a88d59','#c8b17c','#e4ce9f'),
    'metal': ('#253438','#405053','#55696a','#91a29a'),
}
def pigment(material,face,x,y,w,h):
    level = 2 if face=='up' else 0 if face=='down' else 1
    if material=='shell':
        if y in (h//2,h//2+1) and 1<x<w-2 and (x+2*y)%11<6: level=max(0,level-1)
        if (x+2*y)%23==3 and 2<x<w-2 and 1<y<h-2: level=min(3,level+1)
    elif material=='flax':
        level = (0,1,2,2,3,1)[(x+y//2)%6]
    elif material=='leather':
        level = (0,1,1,2,1,1)[(y+x//3)%6]
    elif material=='ivory':
        if 0<x<w//3 and y%5==2: level=max(0,level-1)
        if y==h-2 and x>w//2: level=3
    elif material=='copper' and (2*y+x)%13<2:
        level=min(3,level+1)
    if y==0 and face!='down': level=min(3,level+1)
    if y==h-1 and face!='up': level=max(0,level-1)
    if material=='shell' and face=='up' and w>=7:
        # Two patinated seams follow the shell plates; leave the centre quiet.
        seam=h//3+abs(2*x-(w-1))//3
        if 0<x<w-1 and y in (seam,seam+4): level=1
        if 0<x<w-1 and y==seam-1: level=3
        if x in (1,w-2) and y==h-3: return '#bb9566'
    if material=='shell' and face in ('west','east') and x in (2,w-3) and y==h//2:
        return '#be945f'
    return PALETTES[material][level]

def make_tool():
    model=load('gancho.bbmodel')
    # A single open hook above a compact reel. The grip alone meets the palm.
    spec={
        'mango': ((0,-.30,-.6),(2.45,6.5,2.3),(-14,0,0),'leather'),
        'caja': ((0,3.03,-2.30),(4.05,1.65,6.65),(0,0,0),'shell'),
        'guia': ((0,2.98,-5.42),(2.7,1.88,2.05),(0,0,0),'metal'),
        'eje': ((0,2.82,1.10),(5.02,1.28,1.28),(0,0,0),'copper'),
        'fibra_0': ((0,2.8,1.12),(3.35,3.04,3.04),(0,0,0),'flax'),
        'pestillo': ((0,.48,-2.48),(.8,1.85,1.04),(16,0,0),'copper'),
        'fibra': ((0,2.9,-6.6),(.56,.56,1),(0,0,0),'flax'),
        'raiz_1': ((.64,2.9,-7.54),(2.48,2.10,3.9),(0,-18,0),'copper'),
        'diente_largo': ((1.61,2.96,-10.03),(1.78,1.83,3.92),(0,-10,0),'ivory'),
        'curva': ((.91,3.02,-12.07),(1.67,1.58,3.90),(0,56,0),'ivory'),
        'punta': ((-1.23,3.08,-11.83),(1.08,1.20,3.06),(0,-36,0),'ivory'),
    }
    atlas = Image.new('RGBA',(128,128))
    cursor_x,cursor_y,row = 1,1,0
    ids=set()
    for e in model['elements']:
        if e['name'] not in spec: continue
        c,size,rot,mat = spec[e['name']]
        reshape(e,c,size,rot)
        ids.add(e['uuid'])
        a,b,d = size
        for face,wu,hu in [('north',a,b),('south',a,b),('up',a,d),('down',a,d),('west',d,b),('east',d,b)]:
            w,h = [max(2,round(v*2)) for v in (wu,hu)]
            if cursor_x+w+1>atlas.width:
                cursor_y+=row+2
                cursor_x,row=1,0
            assert cursor_y+h<atlas.height
            # Padded edges prevent unrelated islands bleeding into the silhouettes.
            for py in range(-1,h+1):
                for px in range(-1,w+1):
                    color=pigment(mat,face,max(0,min(px,w-1)),max(0,min(py,h-1)),w,h)
                    atlas.paste(color,(cursor_x+px,cursor_y+py,cursor_x+px+1,cursor_y+py+1))
            e['faces'][face]['uv']=[cursor_x,cursor_y,cursor_x+w,cursor_y+h]
            cursor_x+=w+2
            row=max(row,h)
    def prune(nodes):
        for node in nodes:
            if isinstance(node,dict):
                node['children']=[child for child in node['children'] if isinstance(child,dict) or child in ids]
                prune(node['children'])
    prune(model['outliner'])
    model['elements']=[e for e in model['elements'] if e['uuid'] in ids]
    image=io.BytesIO()
    atlas.save(image,format='PNG')
    (HERE/'gancho.png').write_bytes(image.getvalue())
    model['resolution']={'width':128,'height':128}
    model['textures'][0].update(name='gancho.png',width=128,height=128,uv_width=128,uv_height=128,
        source='data:image/png;base64,'+base64.b64encode(image.getvalue()).decode())
    model['name']='Gancho de muda · R3'
    save('gancho.bbmodel',model)

if __name__=='__main__':
    fix_claw()
    make_tool()
