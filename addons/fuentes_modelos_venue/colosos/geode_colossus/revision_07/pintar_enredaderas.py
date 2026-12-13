"""Bake a continuous, hand-drawn flank motif into the R6 stone face textures."""
import base64
import json
import math
import shutil
from pathlib import Path

from PIL import Image, ImageDraw

HERE = Path(__file__).resolve().parent
SOURCE = HERE.parent / 'revision_06'


def vine_pattern(side):
    # Canvas coordinates run from shoulder to rump and from crown to belly.
    image = Image.new('RGBA', (80, 38))
    draw = ImageDraw.Draw(image)
    paths = [
        [(17, 0), (18, 5), (22, 7), (21, 11), (16, 14), (16, 18), (13, 20)],
        [(21, 11), (26, 12), (29, 15)],
        [(37, 0), (36, 6), (40, 10), (39, 14), (34, 17), (33, 21), (29, 24), (29, 28)],
        [(39, 14), (44, 16), (47, 15), (51, 18)],
        [(55, 0), (57, 4), (54, 8), (52, 10), (53, 14)],
    ]
    # Different branching silhouettes on the two sides.
    def position(x, y):
        return (x, y) if side < 0 else (75-x, y + (1 if x<27 else 0))
    for points in paths:
        line=[position(x,y) for x,y in points]
        draw.line([(x+1,y+1) for x,y in line],fill='#424c3d',width=2)
        draw.line(line,fill='#74805a',width=1)
    # A few broad leaves punctuate the slender runners. The tips thin into the rock.
    for x,y,dx,dy in [(18,4,-1,1),(21,8,1,-1),(19,13,-1,-1),(16,17,1,-1),
                         (26,12,1,-1),(36,5,-1,-1),(39,9,1,-1),(38,15,-1,-1),
                         (34,19,-1,-1),(30,23,1,-1),(45,15,1,-1),(54,8,-1,-1)]:
        leaf=[position(x+a*dx,y+b*dy) for a,b in [(0,0),(1,2),(3,3),(5,3),(4,1),(2,0)]]
        draw.polygon(leaf, fill='#657852')
        draw.line([position(x+dx,y+dy),position(x+3*dx,y+2*dy)],fill='#91a16d')
    return image


def surface_point(element, face, u, v):
    x0,y0,z0=element['from']; x1,y1,z1=element['to']
    x,y,z={
        'east':(x1,y1-v*(y1-y0),z1-u*(z1-z0)),
        'west':(x0,y1-v*(y1-y0),z0+u*(z1-z0)),
        'south':(x0+u*(x1-x0),y1-v*(y1-y0),z1),
        'north':(x1-u*(x1-x0),y1-v*(y1-y0),z0),
        'up':(x0+u*(x1-x0),y1,z0+v*(z1-z0)),
        'down':(x0+u*(x1-x0),y0,z1-v*(z1-z0)),
    }[face]
    ox,oy,oz=element['origin']
    x-=ox; y-=oy; z-=oz
    a,b,c=map(math.radians,element['rotation'])
    y,z=y*math.cos(a)-z*math.sin(a),y*math.sin(a)+z*math.cos(a)
    x,z=x*math.cos(b)+z*math.sin(b),-x*math.sin(b)+z*math.cos(b)
    x,y=x*math.cos(c)-y*math.sin(c),x*math.sin(c)+y*math.cos(c)
    return x+ox,y+oy,z+oz


def bake():
    model=json.loads((SOURCE/'coloso_geoda.bbmodel').read_text())
    atlas=Image.open(SOURCE/'material.png').convert('RGBA')
    # The old moss swatch covered whole vertical faces on four rim stones.
    # Restore their underlying stone, then paint a broken moss lip into the crown.
    bare=json.loads((SOURCE.parent/'revision_05'/'coloso_geoda.bbmodel').read_text())
    rim_rock={e['name']:e['faces']['north'] for e in bare['elements'] if e['name'].startswith('geode_rim_')}
    for element in model['elements']:
        if element['name'] in rim_rock and int(element['name'].split('_')[-1])%3==0:
            element['faces']['north']=rim_rock[element['name']]
    decor={e['uuid'] for e in model['elements'] if e['name'].startswith(('liana_', 'hoja_'))}
    assert len(decor)==30
    model['elements']=[e for e in model['elements'] if e['uuid'] not in decor]
    def prune(nodes):
        nodes[:]=[n for n in nodes if isinstance(n,dict) or n not in decor]
        for node in nodes:
            if isinstance(node,dict):prune(node['children'])
    prune(model['outliner'])
    patterns={s:vine_pattern(s) for s in [-1,1]}
    # Copy any painted face into disjoint UV space to protect shared islands.
    cursor_y=math.ceil(max(max(f['uv'][1::2]) for e in model['elements'] for f in e['faces'].values()))+2
    cursor_x=row_h=0
    for e in model['elements']:
        if not e['name'].startswith(('geode_rim_', 'costado_', 'escapula_', 'anca_', 'costillas','cadera','pecho','grupa')):continue
        for name,f in e['faces'].items():
            u,v,r,b=f['uv']
            assert r>u and b>v and not f.get('rotation')
            tile=atlas.crop((int(u),int(v),math.ceil(r),math.ceil(b)))
            w,h=tile.size;changed=False
            for j in range(h):
                for i in range(w):
                    x,y,z=surface_point(e,name,(i+.5)/w,(j+.5)/h)
                    px,py=math.floor(z+38),math.floor(58-y)
                    if abs(x)<13 or not (0<=px<80 and 0<=py<38):continue
                    rgb=patterns[1 if x>0 else -1].getpixel((px,py))
                    if e['name'].startswith('geode_rim_') and name not in ('up','down') and not rgb[3]:
                        edge=1+((px//3 + px//7) % 3)
                        if j<edge:
                            rgb=(121,133,85,255) if (px//3+j)%3 else (99,111,72,255)
                    if not rgb[3]:continue
                    stone=tile.getpixel((i,j))
                    mix=.83 if py<22 else .73
                    tile.putpixel((i,j),tuple(round(a*(1-mix)+c*mix) for a,c in zip(stone[:3],rgb[:3]))+(stone[3],))
                    changed=True
            if not changed:continue
            if cursor_x+w+2>atlas.width:
                cursor_y+=row_h;cursor_x=row_h=0
            assert cursor_y+h+2<=atlas.height
            # Extrude one texel into the gutter at every edge.
            tile_x,tile_y=cursor_x+1,cursor_y+1
            for j in range(-1,h+1):
                for i in range(-1,w+1):
                    atlas.putpixel((tile_x+i,tile_y+j),tile.getpixel((max(0,min(i,w-1)),max(0,min(j,h-1)))))
            f['uv']=[tile_x,tile_y,tile_x+r-u,tile_y+b-v]
            cursor_x+=w+2;row_h=max(row_h,h+2)
    atlas.save(HERE/'material.png')
    model['textures'][0]['source']='data:image/png;base64,'+base64.b64encode((HERE/'material.png').read_bytes()).decode()
    model['name']='Coloso de Geoda R7'
    (HERE/'coloso_geoda.bbmodel').write_text(json.dumps(model,separators=(',',':')))
    for item in SOURCE.glob('colossus_fragment*.png'):
        shutil.copyfile(item,HERE/item.name)

if __name__=='__main__':
    bake()
