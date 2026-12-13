"""R2 de estudio. Derivar la silueta y pintar caras nuevas conservando el rig de R1."""
from pathlib import Path
import base64, copy, hashlib, json, math, random, uuid
from PIL import Image, ImageDraw
r=Path(__file__).resolve().parent
src=r.parent/'revision_01'
m=json.loads((src/'coloso_geoda.bbmodel').read_text())
cubes=m['elements']
template=copy.deepcopy(cubes[0])
group_ids={g['uuid']:g['name'] for g in m['groups']}
groups={}
def visit(nodes):
    for node in nodes:
        if isinstance(node,dict):
            groups[group_ids[node['uuid']]]=node['children']
            visit(node['children'])
visit(m['outliner'])
# Replace the regular rows of shell plates with an uninterrupted ribcage,
# raised withers and rounded haunches. Distinct underside leaves four legs readable.
remove={e['uuid'] for e in cubes if e['name'].startswith(('torso_core','belly','rump','lower_flank','flank_','back_plate','geode_skirt','ankle_')) or 'ankle_plate' in e['name']}
for children in groups.values():
    children[:]=[k for k in children if not isinstance(k,str) or k not in remove]
cubes[:]=[e for e in cubes if e['uuid'] not in remove]
def add(name,center,size,rot=(0,0,0),bone='body'):
    e=copy.deepcopy(template)
    e.update(name=name,uuid=str(uuid.uuid5(uuid.NAMESPACE_URL,'warland-geode-r2/'+name)),origin=center,rotation=rot)
    e['from']=[a-b/2 for a,b in zip(center,size)]
    e['to']=[a+b/2 for a,b in zip(center,size)]
    cubes.append(e)
    groups[bone].append(e['uuid'])
add('costillas',(0,39,3),(40,28,46))
add('pecho',(0,40,-17),(36,35,20),(-8,0,0))
add('vientre',(0,27,5),(30,13,38),(3,0,0))
add('cadera',(0,39,24),(35,28,24),(9,0,0))
add('grupa',(0,40,34),(28,21,13),(17,0,0))
for side in [-1,1]:
    s=side
    add(f'costado_{s}',(s*18.7,39,3),(7,24,38),(2,0,-s*8))
    add(f'escapula_{s}',(s*18.9,42,-17),(10,27,18),(-19,s*5,-s*11))
    add(f'anca_{s}',(s*17,37,25),(10,24,21),(14,-s*8,-s*12))
    add(f'pecho_bajo_{s}',(s*13,30,-19),(8,17,15),(-12,s*5,s*15))
    add(f'pabellon_{s}',(s*15.1,48,-31),(4.5,9,5),(-24,0,-s*28),'head')
# Set back the stone collar into the shoulders. Give the upper leg a slope.
for e in cubes:
    n=e['name']
    if n.startswith('geode_rim_'):
        for k in ('from','to','origin'):
            e[k][1]-=3
        e['from'][1]-=3
    if n.endswith('_upper'):
        s=1 if 'left' in n else -1
        e['rotation']=[-13 if 'front' in n else 19,s*3,-s*8]
    if n=='cranium':
        e['rotation']=[-9,0,0]
    if n.startswith('brow_'):
        e['rotation'][0]=-13
    if n.startswith('cheek_'):
        e['rotation'][0]=-15
    if n in ('nose_plate','muzzle','jaw'):
        e['to'][1]-=1
# Preserve crystal colors and the embedded reference-independent horn texture.
atlas=Image.new('RGBA',(512,512),(28,31,37,255))
atlas.paste(Image.open(src/'coloso_geoda.png'),(0,0))
colors={'torso':(58,65,73),'shoulder':(68,74,81),'belly':(45,48,58),'leg':(56,59,69),
        'joint':(41,43,52),'face':(63,67,75),'brow':(74,78,84),'snout':(50,53,61),
        'toe':(87,87,90),'rim':(57,75,82)}
def material(n):
    if n.startswith(('crystal','violet_matrix','geode_base','great_horn','small_horn','eye_','nostril','mouth_line')):return None
    if 'rim' in n:return 'rim'
    if n.startswith(('escapula','anca','cadera')):return 'shoulder'
    if n.startswith(('vientre','pecho_bajo')):return 'belly'
    if 'toe' in n:return 'toe'
    if any(k in n for k in ('sole','shin','neck')):return 'joint'
    if any(k in n for k in ('knee','upper')):return 'leg'
    if n.startswith(('brow','ear','pabellon')):return 'brow'
    if n in ('muzzle','jaw','nose_plate'):return 'snout'
    if n.startswith(('cranium','cheek')):return 'face'
    return 'torso'
def paint(n,mat,face,w,h):
    seed=int.from_bytes(hashlib.sha256((n+face).encode()).digest()[:4],'little')
    rng=random.Random(seed)
    im=Image.new('RGB',(w,h))
    # Hand-sized pigment clusters. Directional values carve a softer edge into each cuboid.
    flecks=Image.new('L',(w,h),128)
    d=ImageDraw.Draw(flecks)
    for _ in range(max(2,w*h//13)):
        x,y=rng.randrange(w),rng.randrange(h)
        d.rectangle((x,y,x+rng.randrange(1,5),y+rng.randrange(0,2)),fill=128+rng.choice([-5,-4,3,5]))
    side=face not in ('up','down')
    for y in range(h):
        v=(y+.5)/h
        for x in range(w):
            u=(x+.5)/w
            edge=min(u,1-u)
            tone=(7 if v<.22 else 2 if v<.53 else -3 if v<.78 else -7) if side else (4 if face=='up' else -5)
            tone+=(-4 if edge<.1 else 0)+flecks.getpixel((x,y))-128
            im.putpixel((x,y),tuple(c+tone for c in colors[mat]))
    d=ImageDraw.Draw(im)
    def shade(delta):return tuple(c+delta for c in colors[mat])
    if mat=='rim' and side and w>=5:
        x=w//2;d.line([(x,1),(x,h//2),(x-2,h//2+1),(x-2,h-1)], fill=shade(-17))
        d.line([(x+1,1),(x+1,h//2-1)],fill=shade(12))
    if mat in ('shoulder','face','leg') and side and w>7 and h>7:
        # Short folds follow muscles and cheeks. No outlined polygons on the hide.
        k=h*2//3
        d.line([(w//5,k),(w//2,k+1),(w*3//4,k-1)],fill=shade(-9))
        d.line([(w//4,k-1),(w//2,k)],fill=shade(-3))
    return im
faces=[]
for e in cubes:
    mat=material(e['name'])
    if mat is None:continue
    dx,dy,dz=[b-a for a,b in zip(e['from'],e['to'])]
    for face,(fw,fh) in zip(('north','south','east','west','up','down'),((dx,dy),(dx,dy),(dz,dy),(dz,dy),(dx,dz),(dx,dz))):
        w,h=max(1,round(fw*.74)),max(1,round(fh*.74))
        faces.append((h,w,e,mat,face))
x,y,row=257,1,0
for h,w,e,mat,f in sorted(faces,key=lambda k:-k[0]):
    if x+w+1>512:
        y+=row+2;x=257 if y<257 else 1;row=0
    assert y+h+1<=512
    atlas.paste(paint(e['name'],mat,f,w,h),(x,y))
    e['faces'][f]={'uv':[x,y,x+w,y+h],'texture':0}
    x+=w+2;row=max(row,h)
atlas.save(r/'coloso_geoda.png')
m['textures'][0].update(width=512,height=512,uv_width=512,uv_height=512,source='data:image/png;base64,'+base64.b64encode((r/'coloso_geoda.png').read_bytes()).decode())
m['resolution']={'width':512,'height':512}
m['name']='Coloso de Geoda R2'
(r/'coloso_geoda.bbmodel').write_text(json.dumps(m,separators=(',',':')))
assert m['animations']==json.loads((src/'coloso_geoda.bbmodel').read_text())['animations']
print(len(cubes),'cubos')
