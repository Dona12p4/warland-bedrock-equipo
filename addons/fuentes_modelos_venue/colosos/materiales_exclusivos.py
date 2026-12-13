"""Author the two material studies on separate, editable copies of the accepted rigs."""
import base64
import hashlib
import io
import json
import math
import random
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent
SHELL = ['#382329','#5b3030','#813e2d','#ad5530','#c7783c','#e19a52','#f5bf71','#f9da9a']
STONE = ['#243632','#334a3c','#466348','#5b8056','#7d9c69','#a9bd85','#d0d5aa','#f0e4bf']
RIND = ['#252e30','#35413d','#4b5649','#66705d','#858a72','#a2a589','#bec3a3','#d2d3b3']

def stable_seed(text):
    return int.from_bytes(hashlib.sha256(text.encode()).digest()[:4],'big')

def mineral_tile(family, surface, subdued, variant):
    pal = RIND if family=='rind' else STONE if family=='stone' else SHELL
    rng = random.Random(43+variant)
    im=Image.new('RGB',(32,32))
    for y in range(32):
        for x in range(32):
            if family=='stone':
                # Mineral bands follow angular strata across the fracture faces.
                layer=(y+x//3+abs((x+5*variant)%20-10)//3+variant*3)%19
                value=3 if layer<7 else 2 if layer<13 else 4
                if layer==14 or (layer==15 and (x+variant)%14<9):value=6
                if layer==16 and x%19<7:value=7
                if (x+2*y+variant)%57==0:value+=1
            elif family=='shell':
                # Broken concentric growth ridges bend along each dorsal scute.
                ridge=(y+(abs(x-12-variant)//4)+variant*2)%10
                value=(2 if ridge<2 else 5 if ridge==2 else 4 if ridge<5 else 3)
                if x%19<3 and ridge in (2,3):value=6
                if y%21==12 and x%18<4:value=2
            else:
                value=2+(x//7+y//6+variant)%2
                if rng.random()<.12:value-=1
            value+=int(surface=='top')-int(surface=='side')-int(subdued)
            im.putpixel((x,y),tuple(bytes.fromhex(pal[min(7,max(0,value))][1:])))
    return im

def make_icon(geode):
    im=Image.new('RGBA',(16,16))
    d=ImageDraw.Draw(im)
    def poly(points,color):d.polygon(points,fill=color)
    if geode:
        # A broken nodule. Its graphite rind survives along the bottom edge.
        poly([(1,6),(4,4),(6,4),(8,2),(11,2),(12,3),(13,3),(13,5),(15,7),(14,11),(12,13),(8,14),(4,13),(1,11),(0,8)],RIND[0])
        poly([(1,7),(5,5),(6,5),(9,3),(11,3),(13,6),(14,8),(12,11),(7,13),(3,11),(1,10)],RIND[3])
        poly([(2,7),(5,5),(7,5),(9,3),(11,3),(13,6),(12,8),(7,11),(3,10)],STONE[3])
        poly([(2,7),(5,5),(7,5),(9,3),(11,3),(9,5),(6,7),(5,9),(3,9)],STONE[5])
        poly([(6,8),(9,6),(12,5),(13,6),(11,8),(7,10),(5,10)],STONE[2])
        d.line([(3,9),(5,8),(6,7),(8,7),(10,5),(12,5)],fill=STONE[7])
        d.line([(6,10),(8,9),(10,9),(12,7)],fill=STONE[4])
        d.line([(4,12),(7,13),(9,13)],fill=RIND[2]);d.point((13,10),fill=RIND[5])
    else:
        # One hooked scale with a split trailing edge and amber growth lines.
        poly([(2,13),(2,10),(3,10),(3,7),(5,5),(6,5),(7,3),(10,2),(14,1),(13,4),(11,6),(12,6),(11,8),(9,9),(10,9),(9,11),(6,13),(4,14)],SHELL[0])
        poly([(3,12),(4,8),(6,6),(8,4),(12,2),(13,2),(11,5),(8,7),(10,6),(10,8),(8,9),(8,11),(5,13)],SHELL[3])
        poly([(4,9),(6,6),(8,4),(12,3),(10,5),(8,6),(6,9),(4,11)],SHELL[5])
        d.line([(4,9),(5,7),(8,4),(11,3)],fill=SHELL[6]);d.point((12,2),fill=SHELL[7])
        d.line([(4,12),(5,10),(8,7),(10,6)],fill=SHELL[1])
        d.line([(5,12),(7,9),(9,8)],fill=SHELL[5]);d.point((4,13),fill=SHELL[2])
    return im

def build(geode):
    creature,stem,old,new,drop=(('geode_colossus','coloso_geoda',4,5,'colossus_fragment') if geode else
                               ('astral_centipede','ciempies_astral',2,3,'centipede_fragment'))
    dest=ROOT/creature/f'revision_{new:02}'
    model=json.loads((dest.parent/f'revision_{old:02}'/(stem+'.bbmodel')).read_bytes())
    tex=model['textures'][0]
    atlas=Image.open(io.BytesIO(base64.b64decode(tex['source'].split(',')[1]))).convert('RGBA')
    # Allocate only outside every original UV island, including its padding.
    first_y=math.ceil((max(max(f['uv'][1::2]) for e in model['elements'] for f in e['faces'].values())+2)/34)*34
    tiles={};groups={g['name']:g for g in model['groups']}
    for g in groups.values():
        if not geode and g['name'].startswith('cr_'):
            x=g['origin'][0]
            g['rotation']=[39 if g['name'].endswith('_0') else 52,0,-9 if x>0 else 9]
    for e in model['elements']:
        n=e['name'];family=None; subdued=False
        if geode:
            if n.startswith('crystal_'):
                family='stone'; bone=groups[n.rsplit('_',1)[0]]
                # Tabular fractures broaden across the spine, with a shorter stepped cap.
                scale=(1.12,.86,.83)
                for k in ('from','to','origin'):
                    e[k]=[a+(b-a)*f for a,b,f in zip(bone['origin'],e[k],scale)]
            elif n.startswith(('violet_matrix','geode_base')):
                family='stone' if n.startswith('violet_matrix') else 'rind';subdued=True
        elif n.startswith('cr_'):
            family='shell';bone=groups[n.rsplit('_',1)[0]]
            for k in ('from','to','origin'):
                e[k]=[a+(b-a)*f for a,b,f in zip(bone['origin'],e[k],(1.45,.82,.66))]
            subdued=n.endswith('_raiz')
        elif '_matriz' in n or '_incrustacion' in n or n.startswith(('cabeza_gema','cabeza_ojo')) or (n.startswith('pinza_') and not n.endswith('_base')):
            family='shell';subdued='_matriz' in n
        if not family:continue
        for face,f in e['faces'].items():
            surface='top' if face=='up' or n.endswith('_punta') else ('side' if face in ('down','south','east') else 'front')
            variant=stable_seed(n)%3
            key=(family,surface,subdued,variant)
            if key not in tiles:
                idx=len(tiles); x=(idx%15)*34+1; y=first_y+(idx//15)*34+1
                assert y+32<atlas.height
                tile=mineral_tile(*key)
                atlas.paste(tile.resize((34,34),Image.Resampling.NEAREST),(x-1,y-1))
                atlas.paste(tile,(x,y));tiles[key]=(x,y)
            x,y=tiles[key]
            u,v,r,b=f['uv'];w,h=max(2,min(24,round(abs(r-u)))),max(2,min(27,round(abs(b-v))))
            seed=stable_seed(n+face);x+=seed%(33-w);y+=(seed//37)%(33-h)
            f['uv']=[x if r>=u else x+w,y if b>=v else y+h,x+w if r>=u else x,y+h if b>=v else y]
    atlas.save(dest/'material.png')
    tex['source']='data:image/png;base64,'+base64.b64encode((dest/'material.png').read_bytes()).decode()
    tex['name']='material'
    model['name']=('Coloso de Geoda R5' if geode else 'Ciempiés Astral R3')
    (dest/(stem+'.bbmodel')).write_text(json.dumps(model,separators=(',',':')))
    make_icon(geode).save(dest/(drop+'.png'))

if __name__=='__main__':
    build(False)
    build(True)
