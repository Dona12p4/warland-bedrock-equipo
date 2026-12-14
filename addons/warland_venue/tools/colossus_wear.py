"""Desgaste por caras UV. Conserva atlas base, ojos, geometría y zona de impacto."""
import json
import sys
from pathlib import Path
from math import floor, ceil
from PIL import Image, ImageDraw

KINDS = ('geode_colossus','astral_centipede','coastal_crab','golden_owl','gorilla')
# Borde oscuro y labio claro en el material, sin heridas ni color de señal.
TONES = {
    'geode_colossus':('#172629','#c5dbad'),
    'astral_centipede':('#2a1b22','#ffc473'),
    'coastal_crab':('#102931','#b2e7be'),
    'golden_owl':('#2b485d','#f5f5d4'),
    'gorilla':('#271f27','#bc9d83'),
}
JADE=['#173741','#225966','#318b81','#4dc8a5','#98e8bd','#faffda']
AMBER=['#342337','#6c3543','#aa5133','#eb872e','#ffc551','#fff0aa']


def exceptional(normal):
    def palette(rgb):
        r,g,b,a=rgb
        if g>r+30 and b>r+30 and g>113:
            level=min(5,max(2,(g+b+r//2)//105))
            return tuple(bytes.fromhex(AMBER[level][1:]))+(a,)
        if g>r+12 and g>b+2:
            return (min(255,round(g*1.35)),round(g*.70),round(b*.46),a)
        if g>r+8 and g>b+2:
            return (min(255,round(g*1.28)),round(g*.76),round(b*.66),a)
        if b>g+21 and r>g:
            return (min(255,round(b*1.10)),round(b*.57),round(b*.22),a)
        if r>g and r>b:
            return (min(255,round(r*1.12)),round(g*.83),round(b*.64),a)
        return (round(.65*r),round(.96*g),min(255,round(1.22*b)),a)
    colors={c:palette(c) for _,c in normal.getcolors(1<<20)}
    result=Image.new('RGBA',normal.size)
    result.putdata([colors[c] for c in normal.get_flattened_data()])
    return result


def bounds(face):
    x,y=face['uv'];w,h=face['uv_size']
    return floor(min(x,x+w)),floor(min(y,y+h)),ceil(max(x,x+w)),ceil(max(y,y+h))


def wear(texture,kind,bones,stage,rare):
    low,high=TONES[kind] if not rare else ('#171728','#ffe392')
    def crack(name,ids,sides,seed=0,colors=None):
        dark,edge=colors or (low,high)
        for index in ids:
            for face in sides:
                rect=bounds(bones[name][index]['uv'][face])
                im=texture.crop(rect)
                w,h=im.size
                if min(w,h)<3: continue
                d=ImageDraw.Draw(im)
                flip=(index+seed)%2
                # Una junta principal irregular y una bifurcación, con luz solo en un canto.
                def path(points):
                    return [(round((1-u if flip else u)*(w-1)),round(v*(h-1))) for u,v in points]
                split=path([(.36,0),(.36,.16),(.56,.34),(.48,.47),(.67,.60),(.66,.73),(.54,1)])
                branch=path([(.48,.47),(.29,.52),(.15,.72)])
                full=2 if min(w,h)>=11 else 1
                d.line([(x+full,y) for x,y in split],edge,width=full)
                d.line(split,dark,width=full)
                if min(w,h)>=7:d.line(branch,dark)
                if stage==2 and min(w,h)>=7:
                    d.polygon(path([(.41,.31),(.55,.34),(.57,.49),(.43,.56),(.37,.43)]),dark)
                    d.line(path([(.61,.63),(.80,.52),(.97,.49)]),dark)
                texture.paste(im,rect)
    vertical=('east','west','south','north')
    if kind=='geode_colossus':
        crack('geode',[3,5,7,9,11],(*vertical,'up'))
        for i in [0,1,3]:
            crack('crystal_%02d'%i,[0],vertical,i)
        if stage==2:
            crack('body',[5,6,9,10],('east','west','north'))
            crack('geode',[2,4,6,8,10,12],(*vertical,'up'))
            for i in [2,4,6,7]:crack('crystal_%02d'%i,[0],vertical,i)
    if kind=='astral_centipede':
        # Algunas placas comparten las mismas caras. Los cambios quedan en la quitina.
        for j in ([2,6,10] if stage==1 else [2,4,6,8,10,12]):
            name='seg_%02d'%j
            crack(name,[2],('up','north'),j//2)
            if stage==2:crack(name,[3,4],('east','west','up'),j//2)
    if kind=='coastal_crab':
        crack('torax',[5,8,9,14],(*vertical,'up'))
        if stage==2:
            crack('torax',[7,10,15],(*vertical,'up'))
            crack('maza',[0,1,2,3],(*vertical,'up'),1,('#301f28','#ffcb7d'))
            crack('dedo_maza',[0],(*vertical,'up'),1,('#301f28','#ffcb7d'))
    if kind=='golden_owl':
        for side in ['1','_neg_1']:
            for part in ['primarias_internas','primarias_externas']+(['abanico'] if stage==2 else []):
                name=part+side
                for i,cube in enumerate(bones[name]):
                    if i%3==0 and stage==1: continue
                    for face in ['up','down','east','west']:
                        rect=bounds(cube['uv'][face]);im=texture.crop(rect);w,h=im.size
                        if h<6 or w<2: continue
                        d=ImageDraw.Draw(im)
                        for j in range(1,stage+1):
                            y=(h*(j+1))//4
                            d.line([(0,y),(w//2,y+2)],low)
                            d.line([(0,y+1),(w//2-1,y+3)],high)
                        texture.paste(im,rect)
        # Faltan pequeñas barbas en las puntas. El borde opuesto conserva
        # el oro de las coberteras y la parte central del ala.
        for side in ['1','_neg_1']:
            for part in (['primarias_externas'] if stage==1 else ['primarias_internas','primarias_externas']):
                for i,cube in enumerate(bones[part+side][:4]):
                    for face in ['up','north','south','east','west','down']:
                        rect=bounds(cube['uv'][face])
                        im=texture.crop(rect);w,h=im.size
                        if max(w,h)<4:continue
                        d=ImageDraw.Draw(im)
                        for j in range(w):
                            line=max(1,round(h*(.24 if stage==1 else .58)))+((j//2+i)%3==0)
                            d.line((j,0,j,line-1),fill='#314559' if j%3 else '#1c3549')
                            if j%3:d.point((j,line),fill='#d3b078')
                        texture.paste(im,rect)
    if kind=='gorilla':
        # Romper el trazo de las lianas pintadas sin añadir piezas flotantes.
        pixels=texture.load()
        for y in range(texture.height):
            for x in range(texture.width):
                r,g,b,a=pixels[x,y]
                if g>r+6 and g>b+12 and (x//5+y//3)%5<stage+1:
                    pixels[x,y]=((96,79,74,a) if (x+2*y)%7==0 else (57,47,51,a))
        crack('torax',[5,9],('north','up'))
        if stage==2:
            crack('torax',[6,10],('north',))
            for side in ['izq','der']:
                crack('brazo_'+side,[0,1],('north','east','west','up'))


def spire(root,name,palette):
    im=Image.new('RGBA',(24,48))
    d=ImageDraw.Draw(im)
    for x,y,h,w in [(6,45,23,5),(18,46,19,5),(12,46,44,6),(8,47,14,4),(16,47,11,4)]:
        for j in range(h):
            r=max(0,min(w,round((h-j-1)*.46)))
            for i in range(-r,r+1):
                n=(1 if i>0 else 2)+(j*2//h)
                if i==-r or i==r:n=0 if i>0 else 4
                if i==-1:n=4
                if j>h-5:n=5
                d.point((x+i,y-j),palette[n])
    im.save(root/'textures/particle'/f'{name}.png')


def build(root):
    atlas=root/'textures/entity/warland_venue'
    for kind in KINDS:
        geometry=json.loads((root/'models/entity'/f'{kind}.geo.json').read_text())['minecraft:geometry'][0]
        bones={b['name']:b.get('cubes',[]) for b in geometry['bones']}
        base=Image.open(atlas/f'{kind}.png').convert('RGBA')
        red=Image.open(atlas/f'{kind}_frenzy.png').convert('RGBA')
        eyes=[(x,y) for x in range(base.width) for y in range(base.height) if base.getpixel((x,y))!=red.getpixel((x,y))]
        for rare in ([False,True] if kind=='geode_colossus' else [False]):
            normal=exceptional(base) if rare else base
            for stage in range(0 if rare else 1,3):
                key=kind+('_rare' if rare else '')+('_wear'+str(stage) if stage else '')
                im=normal.copy()
                if stage:wear(im,kind,bones,stage,rare)
                for uv in eyes:im.putpixel(uv,normal.getpixel(uv))
                im.save(atlas/(key+'.png'))
                for uv in eyes:im.putpixel(uv,red.getpixel(uv))
                im.save(atlas/(key+'_frenzy.png'))
    spire(root,'geode_spire',JADE)
    spire(root,'geode_spire_rare',AMBER)


if __name__=='__main__':
    build(Path(sys.argv[1])/'resource_packs')
