"""R4 study: hand-authored pixel materials, per-face UV, unchanged cuboids/rig.

The user requested a Blockbench texture preview before integration. This script
emits texture and edit operations only; it never writes generated BP/RP.
"""
from pathlib import Path
from PIL import Image, ImageDraw
import base64, hashlib, json, math, random

ROOT = Path(__file__).resolve().parent
model = json.loads((ROOT / '../revision_03/herrero.bbmodel').read_text())
old = Image.open(ROOT / '../revision_03/herrero_atlas.png').convert('RGBA')
tiles = json.loads((ROOT / '../revision_01/materiales.json').read_text())['tiles']
lookup = {tuple(v): k for k, v in tiles.items()}
# Restrained four-tone ramps; details live on a 16-texel/block grid.
ramps = {
 'skin': ['#815a44','#9a6c51','#ad7d5f','#bc8e6c'],
 'hair': ['#30261f','#3b2e24','#48382a','#564332'],
 'leather': ['#432c22','#62402d','#805337','#a07049'],
 'leather_dark': ['#241f1d','#382a23','#50392a','#715039'],
 'apron': ['#342d25','#494033','#5b4d3a','#706047'],
 'trousers': ['#252923','#363c31','#48503f','#5c634d'],
 'boots': ['#27221e','#3b2c22','#523c2a','#6e5035'],
 'teal_cloth': ['#20433e','#2b6158','#3b7a6c','#52917e'],
 'violet_cloth': ['#342a43','#4e3c60','#655076','#7d648d'],
 'steel': ['#3d4447','#606c70','#839091','#adb5af'],
 'dark_steel': ['#282e30','#3f4b50','#596970','#7a898d'],
 'wood': ['#39291e','#5c3f29','#7b5735','#9d7446'],
 'teal': ['#17544e','#238d80','#49bfaa','#97e5cb'],
 'violet': ['#46275e','#744493','#a268c4','#cfa0e3'],
}
atlas = Image.new('RGBA', (512,512), (0,0,0,0))
ops=[];x=y=2;row_height=0;regions=[]

def paint(name, material, face, w, h, index):
    if material == 'face':
        # Keep the actual vanilla face (8 × 10), no invented eyes or HD features.
        u,v=tiles['face']
        return old.crop((u,v,u+8,v+10)).resize((w,h),Image.Resampling.NEAREST)
    palette=ramps[material];im=Image.new('RGBA',(w,h),palette[1]);d=ImageDraw.Draw(im)
    rng=random.Random(1904+index*43)
    # Sparse 2-pixel clusters, not per-pixel noise or smooth gradients.
    for _ in range(max(1,w*h//28)):
        a,b=rng.randrange(w),rng.randrange(h)
        d.rectangle((a,b,min(w-1,a+rng.choice([0,1])),min(h-1,b+1)),fill=palette[rng.choice([1,2,2])])
    if w>2:d.line((0,0,0,h-1),fill=palette[0]);d.line((w-1,0,w-1,h-1),fill=palette[2])
    if h>2:d.line((0,h-1,w-1,h-1),fill=palette[0])
    if material in ['steel','dark_steel']:
        d.line((0,0,w-1,0),fill=palette[3]);
        if h>3:d.line((1,1,max(1,w-2),1),fill=palette[2])
        if w>4 and h>2:d.point((w-2,h-2),fill=palette[0])
    elif material in ['teal_cloth','violet_cloth']:
        if w>=4:
            d.line((1,1,1,max(1,h-2)),fill=palette[2])
            d.line((w-2,max(1,h//3),w-2,h-2),fill=palette[0])
        if h>=5:d.line((0,h-2,w-1,h-2),fill=palette[2])
    elif material=='apron' and face=='north':
        # One stitched, worn leather apron, rather than a repeated flat crop.
        d.line((1,1,1,h-2),fill=palette[2]);d.line((w-2,1,w-2,h-2),fill=palette[2])
        if w>=7 and h>=12:
            d.rectangle((2,5,w-3,8),fill=palette[0]);d.line((2,5,w-3,5),fill=palette[2])
            d.line((2,6,2,8),fill=palette[1])
            d.line((2,h-3,3,h-3),fill=palette[3]);d.point((w-3,h-5),fill=palette[2])
    elif material=='boots' and h>=3:
        d.line((0,h-1,w-1,h-1),fill=palette[0])
        if face in ['north','south'] and w>=3:d.line((1,1,w-2,1),fill=palette[3])
    elif material=='hair':
        for a in range(1,w,3):d.line((a,1,a,min(h-1,3)),fill=palette[2])
    elif material=='wood' and h>=4:
        d.line((min(1,w-1),1,min(1,w-1),h-2),fill=palette[2])
    elif material in ['teal','violet']:
        d.point((0,0),fill=palette[3])
    return im

for index,e in enumerate(model['elements']):
    faces={}
    for face,f in e['faces'].items():
        u,v,u1,v1=f['uv'];material=lookup[(int(u),int(v))]
        w,h=max(1,round(abs(u1-u))),max(1,round(abs(v1-v)))
        if x+w+2>512:x=2;y+=row_height+2;row_height=0
        patch=paint(e['name'],material,face,w,h,index*6+len(faces));atlas.paste(patch,(x,y))
        faces[face]={**f,'uv':[x,y,x+w,y+h]}
        regions.append({'cube':e['name'],'face':face,'material':material,'uv':faces[face]['uv']})
        x+=w+2;row_height=max(row_height,h)
    ops.append({'op':'update_node','target':e['uuid'],'faces':faces})
assert y+row_height<512
atlas.save(ROOT/'herrero_atlas.png')
encoded='data:image/png;base64,'+base64.b64encode((ROOT/'herrero_atlas.png').read_bytes()).decode()
ops.insert(0,{'op':'update_texture','target':model['textures'][0]['uuid'],'name':'herrero_R4','source':encoded,'width':512,'height':512})
(ROOT/'textura.ops.json').write_text(json.dumps(ops)+'\n')
(ROOT/'textura_regiones.json').write_text(json.dumps({'palette':ramps,'density':'~16 texels/block; integer face patches, no smoothing','regions':regions,'sha256':hashlib.sha256((ROOT/'herrero_atlas.png').read_bytes()).hexdigest()},indent=2)+'\n')

