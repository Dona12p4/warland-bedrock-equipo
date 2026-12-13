"""Revisiones de estudio: materias del desierto y de la sabana."""
import base64
import copy
import json
import math
import shutil
import uuid
from pathlib import Path
from PIL import Image, ImageColor, ImageDraw

ROOT = Path(__file__).resolve().parent
MOSS = ['#34402a', '#4d5734', '#697044', '#828951', '#a1a66a']
VINE = ['#454332', '#63583b', '#807047', '#9c8c5c']
HORN = ['#454738', '#62664b', '#878a66', '#a7a586', '#c6bea1', '#ded1ac']
AMBER = ['#36232a','#532d2b','#753d2d','#9b5231','#c27740','#e3a052','#f6c981','#ffe8ad']
JADE = ['#263d39','#365349','#496e58','#648b68','#8ba780','#b8c89b','#d7d9ae','#f1e4bc']


def tempered_icon(geode):
    """Individual, hand-pixelled profiles at the game's inventory resolution."""
    palette = JADE if geode else AMBER
    rows = ([
        '................','................','.........001....','.......003551...',
        '.....003556651..','...003556654331.','.00355665433221.','035566543322221.',
        '15665433322221..','1654377622221...','143376322211....','1236332211......',
        '.1222211........','..1111..........','................','................',
    ] if geode else [
        '................','................','........0011....','......0035611...',
        '....0035665521..','..0035676554321.','.03567655433221.','056765543354321.',
        '16554333554321..','1543355543321...','143555433321....','12344332211.....',
        '.12222211.......','..11111.........','................','................',
    ])
    im=Image.new('RGBA',(16,16))
    for y,row in enumerate(rows):
        assert len(row)==16
        for x,c in enumerate(row):
            if c!='.': im.putpixel((x,y),ImageColor.getcolor(palette[int(c)],'RGBA'))
    return im


class Swatches:
    def __init__(self, model, atlas):
        self.atlas=atlas
        max_v=max(max(f['uv'][1::2]) for e in model['elements'] for f in e['faces'].values())
        self.first=math.ceil((max_v+2)/18)*18
        self.tiles={}

    def assign(self, cube, style, level=0):
        for face, data in cube['faces'].items():
            key=(style,level,face)
            if key not in self.tiles:
                i=len(self.tiles)
                x,y=(i%28)*18+1,self.first+i//28*18+1
                assert x+16<self.atlas.width and y+16<self.atlas.height
                tile=Image.new('RGB',(16,16))
                for v in range(16):
                    for u in range(16):
                        light=int(face=='up')-int(face=='down')
                        if style=='horn':
                            p=HORN
                            shade=level+int((u//3+v//6)%5==0)+light
                        elif style=='moss':
                            p=MOSS
                            shade=2+light+int((u//4+v//3)%4==0)-int((u+v//2)%9<3)
                        elif style=='stem':
                            p=VINE
                            shade=1+light+int(u%6==2)
                        else:
                            p=MOSS
                            shade=1+light+int(abs(u-7-v//4)<2)+int((u//4+v//5)%4==0)
                        tile.putpixel((u,v),ImageColor.getrgb(p[max(0,min(len(p)-1,shade))]))
                self.atlas.paste(tile,(x,y));self.tiles[key]=(x,y)
            x,y=self.tiles[key]
            u,v,r,b=data['uv'];w=max(2,min(16,abs(r-u)));h=max(2,min(16,abs(b-v)))
            data['uv']=[x if u<=r else x+w,y if v<=b else y+h,x+w if u<=r else x,y+h if v<=b else y]


def walk(nodes):
    for n in nodes:
        if isinstance(n,dict):
            yield n
            yield from walk(n['children'])


def add_growth(m, tiles):
    groups={g['name']:g['uuid'] for g in m['groups']}
    body=next(n for n in walk(m['outliner']) if n['uuid']==groups['body'])
    template=m['elements'][0]
    def cube(name,center,size,rotation,style):
        e=copy.deepcopy(template); e['uuid']=str(uuid.uuid5(uuid.NAMESPACE_URL,'warland/venue/'+name))
        e.update(name=name,origin=list(center),rotation=rotation)
        for key,sign in [('from',-1),('to',1)]:e[key]=[a+sign*b/2 for a,b in zip(center,size)]
        tiles.assign(e,style)
        m['elements'].append(e);body['children'].append(e['uuid'])
    # Cords leave the geode lip, travel over the shoulder, then droop along the flank.
    for side in [-1,1]:
        for branch,(z,end) in enumerate([(-11,32),(1,39),(16,34)]):
            z+=2 if side==1 else 0
            start_x=17 if branch!=1 else 20
            points=[(side*start_x,55,z),(side*22,49,z+2),(side*24.4,44,z+1),(side*24.9,end,z+5)]
            for i,(a,b) in enumerate(zip(points,points[1:])):
                dx,dy,dz=[q-p for p,q in zip(a,b)];length=math.sqrt(dx*dx+dy*dy+dz*dz)
                rot=[math.degrees(math.atan2(-dz,math.hypot(dx,dy))),0,math.degrees(math.atan2(dx,-dy))]
                cube(f'liana_{side}_{branch}_{i}',[(p+q)/2 for p,q in zip(a,b)],(1.15,length+.32,1.15),rot,'stem')
                if i:
                    cube(f'hoja_{side}_{branch}_{i}',(b[0]+side*.45,b[1]+1.4,b[2]+(-1 if i==1 else 1)*1.65),
                         (1.1,4.7,2.8),[(-1 if i==1 else 1)*36,side*12,side*8],'leaf')


def warm_shell(atlas,model):
    # Tint the existing pixel art once per original texel; leave the approved amber scutes intact.
    mask=Image.new('1',atlas.size);d=ImageDraw.Draw(mask)
    for e in model['elements']:
        if e['name'].startswith('cr_') or '_matriz' in e['name'] or '_incrustacion' in e['name'] or e['name'].startswith(('cabeza_gema','cabeza_ojo','pinza_')):continue
        for f in e['faces'].values():
            u,v,r,b=f['uv']; d.rectangle([int(min(u,r)),int(min(v,b)),math.ceil(max(u,r))-1,math.ceil(max(v,b))-1],fill=1)
    for y in range(mask.getbbox()[3]):
        for x in range(atlas.width):
            if not mask.getpixel((x,y)):continue
            r,g,b,a=atlas.getpixel((x,y))
            if b<r:continue
            l=.22*r+.65*g+.13*b
            atlas.putpixel((x,y),(int(min(255,1.15*l+14)),int(.77*l+10),int(.53*l+11),a))


def build(geode):
    creature,stem,rev,drop=(('geode_colossus','coloso_geoda',5,'colossus_fragment') if geode else ('astral_centipede','ciempies_astral',3,'centipede_fragment'))
    src=ROOT/creature/f'revision_{rev:02d}'; dst=src.parent/f'revision_{rev+1:02d}';dst.mkdir(exist_ok=True)
    model=json.loads((src/(stem+'.bbmodel')).read_text())
    atlas=Image.open(src/'material.png').convert('RGBA')
    if geode:
        tiles=Swatches(model,atlas)
        for e in model['elements']:
            n=e['name']
            if '_horn_' in n:
                height=e['origin'][1]
                tiles.assign(e,'horn',max(0,min(4,int((height-(37 if n.startswith('great') else 45))/(7 if n.startswith('great') else 3.5)))))
            elif n.startswith('geode_rim_'):
                # Patches of moss sit on the exposed crown; keep its rock undercut visible.
                faces={k:f for k,f in e['faces'].items() if k=='up' or (k=='north' and int(n.split('_')[-1])%3==0)}
                tiles.assign({'faces':faces},'moss')
        add_growth(model,tiles)
    else:warm_shell(atlas,model)
    atlas.save(dst/'material.png')
    model['textures'][0]['source']='data:image/png;base64,'+base64.b64encode((dst/'material.png').read_bytes()).decode()
    model['name']=model['name'].rsplit(' R',1)[0]+f' R{rev+1}'
    (dst/(stem+'.bbmodel')).write_text(json.dumps(model,separators=(',',':')))
    shutil.copyfile(src/(drop+'.png'),dst/(drop+'.png'))
    tempered_icon(geode).save(dst/(drop+'_cocido.png'))


if __name__=='__main__':
    build(False)
    build(True)
