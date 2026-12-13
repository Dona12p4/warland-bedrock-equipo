"""Autoría reproducible de geometría/atlas; aplica operaciones mediante Blockbench MCP.

Solo recursos visuales. No contiene lógica del addon ni modifica referencias.
"""
from pathlib import Path
import json
import math
import random
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
rng = random.Random(31901)
SIZE = 144
FACES = ['north', 'east', 'south', 'west', 'up', 'down']
OFF = {f: ((i % 3) * SIZE, (i // 3) * SIZE) for i, f in enumerate(FACES)}

# Volumen de 9 bloques, asimetría leve en los tres ejes y base estable.
cells = set()
for iy in range(9):
    for iz in range(9):
        for ix in range(9):
            x, y, z = ix - 4, iy - 4, iz - 4
            r = ((x - .13 * math.sin(y)) / 4.35) ** 2
            r += ((y + .07 * z) / 4.4) ** 2 + ((z + .14 * math.cos(y)) / 4.2) ** 2
            if r <= 1:
                cells.add((ix, iy, iz))

def h(x, y, z=0, salt=0):
    n = (int(x)*73856093) ^ (int(y)*19349663) ^ (int(z)*83492791) ^ (salt*1376312589)
    n = ((n ^ (n >> 13)) * 1274126177) & 0xffffffff
    return (n & 65535) / 65535

# Semillas de fractura 3D: las grietas continúan entre caras del volumen.
seeds = []
for i in range(42):
    a = i * 2.39996323
    v = 1 - 2 * (i + .5) / 42
    r = math.sqrt(1 - v*v)
    seeds.append((62*r*math.cos(a), 72 + 62*v, 62*r*math.sin(a)))

def surface_point(face, u, v):
    a, b = min(8, int(u)//16), min(8, int(v)//16)
    if face in ('north', 'south'):
        ix, iy = a, 8-b
        matches = [q[2] for q in cells if q[0] == ix and q[1] == iy]
        z = ((min(matches) if face == 'north' else max(matches)+1)*16-72) if matches else 0
        return u-72, 144-v, z
    if face in ('east', 'west'):
        iz, iy = a, 8-b
        matches = [q[0] for q in cells if q[2] == iz and q[1] == iy]
        x = ((max(matches)+1 if face == 'east' else min(matches))*16-72) if matches else 0
        return x, 144-v, u-72
    ix, iz = a, b
    matches = [q[1] for q in cells if q[0] == ix and q[2] == iz]
    y = ((max(matches)+1 if face == 'up' else min(matches))*16) if matches else 72
    return u-72, y, v-72

def stone(p, kind=0):
    x,y,z = p
    coarse = h(x//4, y//3, z//4, 5)
    medium = h(x//2, y//2, z//2, 7)
    fine = h(x, y, z, 9)
    lamina = math.sin(y*.58 + math.sin(z*.21)*1.6 + math.sin(x*.19))
    val = int((coarse-.5)*16 + (medium-.5)*10 + (fine-.5)*7 + lamina*3)
    base = (31, 27, 40) if not kind else (9, 5, 17)
    if kind:
        val = int(val*.72)
        if coarse > .78 and medium > .58:
            val += 11
    return tuple(max(3, min(255, c+int(val*w))) for c,w in zip(base,(.85,.65,1)))

def astral(p):
    d = sorted((sum((p[k]-s[k])**2 for k in range(3)), i) for i,s in enumerate(seeds))
    (d1,i),(d2,j) = d[:2]
    # Distancia a la bisectriz entre placas, en píxeles, sin suavizado.
    sep = math.sqrt(sum((seeds[i][k]-seeds[j][k])**2 for k in range(3)))
    gap = (d2-d1)/(2*sep)
    band = (min(i,j)*13+max(i,j)*29) % 11
    noise = h(int(p[0])//2,int(p[1])//2,int(p[2])//2,11)
    gap += (noise-.5)*.8
    cyan = band in (1,8)
    base = stone(p)
    if gap < .50:
        return (190,252,245) if cyan else (226,192,255)
    if gap < 1.2:
        return (68,224,227) if cyan else (169,100,233)
    if gap < 2.0:
        return (29,118,145) if cyan else (102,54,152)
    if gap < 3.3:
        return tuple(int(c*.6 + v*.4) for c,v in zip(base, (25,71,83) if cyan else (75,43,108)))
    return base

atlas = Image.new('RGBA', (512,512), (0,0,0,0))
for face in FACES:
    ox,oy = OFF[face]
    for v in range(SIZE):
        for u in range(SIZE):
            atlas.putpixel((ox+u,oy+v), (*astral(surface_point(face,u+.5,v+.5)),255))

# Piezas de corteza: ocho muestras distintas de roca, sin fotos ni suavizado.
for tile in range(8):
    ox,oy = tile*48,304
    for v in range(48):
        for u in range(48):
            col = stone((u+tile*59,v,tile*17),1 if tile<5 else 0)
            # Bordes erosionados, no un bisel continuo de aspecto plástico.
            if (u<2 or v<2) and h(u//3,v//2,tile,19)>.32:
                col = tuple(c+8 for c in col)
            atlas.putpixel((ox+u,oy+v),(*col,255))
for v in range(16):
    for u in range(64):
        cyan = u>=32
        edge = min(u%32,31-u%32,v,15-v)
        pal = [(48,102,126),(54,186,201),(165,246,242)] if cyan else [(74,43,112),(159,94,221),(228,191,255)]
        atlas.putpixel((u,368+v),(*pal[min(2,edge//2)],255))
atlas.save(ROOT/'textures/meteorito_astral.png')

ops = [
    {'op':'set_model_properties','model_identifier':'warland_meteor.meteorito_astral','resolution':{'width':512,'height':512}},
    {'op':'add_group','name':'raiz','origin':[0,0,0]},
    {'op':'add_group','name':'cuerpo','origin':[0,72,0],'parent':'raiz'},
]

def projected_faces(fr,to):
    x1,y1,z1=fr; x2,y2,z2=to
    rects = {
        'north':[x1+72,144-y2,x2+72,144-y1],
        'south':[x2+72,144-y2,x1+72,144-y1],
        'east':[z1+72,144-y2,z2+72,144-y1],
        'west':[z2+72,144-y2,z1+72,144-y1],
        'up':[x1+72,z1+72,x2+72,z2+72],
        'down':[x1+72,z2+72,x2+72,z1+72],
    }
    return {f:{'uv':[r[0]+OFF[f][0],r[1]+OFF[f][1],r[2]+OFF[f][0],r[3]+OFF[f][1]],'texture':'astral_atlas'} for f,r in rects.items()}

# Fusión de celdas contiguas: la silueta conserva sus escalones de un bloque.
rows=[]
for iy in range(9):
    for iz in range(9):
        xs=sorted(q[0] for q in cells if q[1]==iy and q[2]==iz)
        if xs:
            rows.append((min(xs),max(xs)+1,iy,iz))
for i,(lo,hi,iy,iz) in enumerate(rows):
    fr=[lo*16-72,iy*16,iz*16-72]; to=[hi*16-72,(iy+1)*16,(iz+1)*16-72]
    ops.append({'op':'add_cube','name':f'masa_{i:02}','from':fr,'to':to,'parent':'cuerpo','box_uv':False,'faces':projected_faces(fr,to)})

# Placas adheridas: selección espaciada para que se lean grietas entre ellas.
dirs = {'north':(0,0,-1),'south':(0,0,1),'east':(1,0,0),'west':(-1,0,0),'up':(0,1,0),'down':(0,-1,0)}
candidates=[]
for cell in sorted(cells):
    for face,n in dirs.items():
        if tuple(cell[k]+n[k] for k in range(3)) not in cells and face!='down':
            pos=[cell[0]*16-64,cell[1]*16+8,cell[2]*16-64]
            axis=next(k for k in range(3) if n[k])
            pos[axis]+=n[axis]*8
            if 14<pos[1]<137:
                candidates.append((face,pos,n))
rng.shuffle(candidates)
chosen=[]
for face,pos,n in candidates:
    if all(sum((pos[k]-p[k])**2 for k in range(3))>20**2 for _,p,_ in chosen):
        chosen.append((face,pos,n))
    if len(chosen)==43:
        break
for i,(face,pos,n) in enumerate(chosen):
    axis=next(k for k in range(3) if n[k])
    size=[rng.choice([12,14,16,18]),rng.choice([12,14,16]),rng.choice([12,14,16,18])]
    size[axis]=rng.choice([7,8,10])
    center=[pos[k]+n[k]*(size[axis]/2-3) for k in range(3)]
    fr=[round(center[k]-size[k]/2,2) for k in range(3)]; to=[round(center[k]+size[k]/2,2) for k in range(3)]
    tile=i%8; ox=tile*48; oy=304
    faces={}
    for f in FACES:
        w,hv=(size[0],size[1]) if f in ('north','south') else ((size[2],size[1]) if f in ('east','west') else (size[0],size[2]))
        u=(i*7)%18; v=(i*11)%18
        faces[f]={'uv':[ox+u,oy+v,ox+u+w,oy+v+hv],'texture':'astral_atlas'}
    ops.append({'op':'add_cube','name':f'placa_{i:02}_{face}','from':fr,'to':to,'parent':'cuerpo','box_uv':False,'faces':faces})

# Tres luces discretas hundidas en la corteza. Su pulso no deforma la roca.
glints=[]
for f,u,v in [('north',55,61),('east',74,73),('up',55,71)]:
    options=[]
    for dv in range(-24,25):
        for du in range(-24,25):
            p=surface_point(f,u+du+.5,v+dv+.5)
            c=astral(p)
            if max(c)>200:
                options.append((du*du+dv*dv,p))
    _,p=min(options)
    n=dirs[f]
    p=[p[k]+n[k]*.1 for k in range(3)]
    glints.append((*p,f))
for i,(x,y,z,f) in enumerate(glints):
    name=f'pulso_{i}'
    ops.append({'op':'add_group','name':name,'parent':'cuerpo','origin':[x,y,z]})
    size=[1.5,3,1.5]
    if f=='north':size[2]=.4
    if f=='east':size[0]=.4
    if f=='up':size[1]=.4
    fr=[v-s/2 for v,s in zip([x,y,z],size)]; to=[v+s/2 for v,s in zip([x,y,z],size)]
    uv=[36,372,42,380] if i==1 else [4,372,10,380]
    ops.append({'op':'add_cube','name':f'brillo_{i}','from':fr,'to':to,'parent':name,'box_uv':False,'faces':{f:{'uv':uv,'texture':'astral_atlas'} for f in FACES}})

(ROOT/'tools/operaciones_base.json').write_text(json.dumps(ops,ensure_ascii=False,indent=2))
(ROOT/'tools/volumen_referencia.json').write_text(json.dumps({'voxel_size':16,'cells':sorted(cells),'source':'solo referencia geométrica; no estructura minable'},indent=2))
print(json.dumps({'core_rows':len(rows),'plates':len(chosen),'glints':len(glints),'cubes':len(rows)+len(chosen)+len(glints),'occupied_cells':len(cells),'atlas':[512,512]}))
