"""Generate Warland Sports pixel textures from the approved visual direction.

Edit this source to change the style; no game mechanics or item IDs are changed.
Uses integer pixels, transparent backgrounds and the existing Blockbench UVs.
"""
import json
import base64
from pathlib import Path
from io import BytesIO
from PIL import Image, ImageDraw, ImageColor

ROOT = Path(__file__).resolve().parents[1]
TEX = ROOT / 'resource_packs' / 'textures'
SRC = ROOT / 'models_src'
DARK = '#101d2d'
WHITE = '#ecf3f5'
GRAY = '#acbec8'
BLUE = '#168acf'
LIME = '#50dc38'
ORANGE = '#ff8a20'

def canvas():
    im = Image.new('RGBA', (32, 32)); return im, ImageDraw.Draw(im)

def save(im, name, group='items'):
    im.save(TEX / group / f'{name}.png')

def disc_icon(name, accent):
    im, d = canvas()
    d.polygon([(2,19),(3,15),(8,9),(14,5),(21,4),(27,6),(30,10),(29,15),(24,21),(18,25),(10,27),(5,25)], fill=DARK)
    d.polygon([(4,19),(5,15),(9,11),(15,7),(22,6),(27,8),(28,11),(27,15),(23,19),(17,23),(10,25),(6,23)], fill='#87b4d1')
    d.polygon([(5,17),(7,13),(11,10),(16,7),(22,7),(26,9),(27,11),(25,14),(21,18),(15,21),(10,23),(6,21)], fill=WHITE)
    d.line([(9,17),(10,14),(14,11),(18,9),(22,9),(24,11),(23,14),(20,17),(15,19),(11,20),(9,18)], fill=accent, width=2)
    d.line([(6,17),(10,12),(15,9)], fill='#ffffff', width=1)
    save(im, 'frisbee_'+name)

for name, accent in [('blue',BLUE),('red','#df4c48'),('white','#aabac4'),('gold','#e0aa31')]: disc_icon(name,accent)

# A crisp octagonal ball and distinct, recognisable color variants.
def ball_icon(name, base, patch, shadow):
    im,d=canvas()
    outline=[(10,2),(21,2),(27,6),(30,11),(30,20),(26,26),(21,29),(10,29),(4,25),(2,20),(2,11),(5,6)]
    d.polygon(outline,fill=DARK)
    d.polygon([(10,4),(21,4),(26,8),(28,12),(28,20),(24,25),(20,27),(10,27),(6,24),(4,20),(4,12),(7,8)], fill=base)
    d.polygon([(12,12),(17,10),(21,14),(20,19),(16,22),(11,19),(10,15)],fill=patch)
    d.polygon([(10,4),(14,4),(13,7),(9,9),(6,8)], fill=patch)
    d.polygon([(21,4),(26,8),(27,12),(24,13),(21,10),(19,7)],fill=patch)
    d.polygon([(4,18),(7,19),(10,23),(9,26),(6,24),(4,21)],fill=patch)
    d.polygon([(23,21),(27,19),(28,21),(24,25),(20,27),(19,24)],fill=patch)
    d.line([(7,10),(7,14)],fill=WHITE,width=1)
    d.line([(11,26),(20,26)],fill=shadow,width=1)
    save(im,'soccer_ball_'+name)
for args in [('classic','#ecf2f5','#171b24','#a4b2c0'),('neon','#7bcdc1','#202d40','#3c8689'),('retro','#c99358','#5c3826','#92673f')]: ball_icon(*args)

# Two gloves: black with green fingers and pale palm, blue cuff accent.
im,d=canvas()
d.polygon([(3,11),(4,6),(6,4),(8,6),(9,3),(11,2),(13,5),(14,3),(16,3),(18,7),(19,13),(22,11),(24,12),(23,17),(20,22),(18,25),(18,29),(7,29),(7,25),(4,22),(2,17)],fill=DARK)
d.polygon([(5,12),(6,7),(8,7),(8,15),(10,14),(10,5),(12,5),(12,14),(15,13),(15,6),(17,7),(17,15),(19,15),(21,13),(22,14),(19,19),(17,23),(7,23),(5,19)],fill=WHITE)
d.line([(5,9),(5,16),(7,18)],fill=LIME,width=2); d.line([(16,7),(17,14)],fill=LIME,width=2)
d.polygon([(7,24),(18,24),(18,28),(7,28)],fill=LIME); d.line([(8,25),(16,25)],fill='#9cfa76')
d.polygon([(18,5),(20,3),(22,3),(23,6),(24,4),(26,4),(28,8),(28,17),(26,22),(20,23),(18,20)],fill=DARK)
d.line([(20,7),(20,13)],fill=LIME,width=2); d.line([(24,8),(24,14),(27,13)],fill=BLUE,width=2)
d.polygon([(20,15),(24,14),(27,17),(25,20),(21,20)],fill='#d9e5e8'); d.line([(21,22),(26,22)],fill=ORANGE,width=2)
save(im,'goalkeeper_gloves')

# Pair of blue/orange and dark/green boots, as in the reference.
im,d=canvas()
d.polygon([(2,17),(4,12),(10,9),(14,4),(20,4),(21,14),(19,21),(16,24),(4,24),(2,21)],fill=DARK)
d.polygon([(4,17),(6,13),(11,11),(15,6),(19,6),(19,13),(16,19),(12,21),(4,21)],fill='#28323b')
d.line([(6,20),(15,20),(18,16),(19,10)],fill=LIME,width=2)
for x,y in [(10,13),(12,11),(14,9),(16,8)]: d.rectangle((x,y,x+1,y+1),fill=LIME)
d.line([(5,23),(16,23)],fill='#d5e1e3',width=1)
d.polygon([(10,21),(12,17),(18,14),(22,9),(27,10),(29,14),(29,23),(26,27),(14,28),(10,26)],fill=DARK)
d.polygon([(12,22),(14,18),(19,16),(23,11),(26,12),(27,16),(27,23),(24,25),(14,26),(12,25)],fill='#177ac2')
d.line([(13,26),(23,26),(27,23)],fill=ORANGE,width=2)
d.polygon([(22,15),(25,14),(25,17),(27,17),(25,19),(25,21),(22,20),(20,22),(20,18)],fill=ORANGE)
d.line([(16,17),(19,19),(20,18)],fill=DARK,width=2)
d.rectangle((16,27,17,29),fill='#f6ce4a'); d.rectangle((23,26,24,28),fill='#f6ce4a')
save(im,'soccer_boot')

# Paint directly into the box UVs already used by each Blockbench model.
def draw_faces(im, model, choose):
    d=ImageDraw.Draw(im)
    data=json.loads((SRC / (model+'.bbmodel')).read_text())
    for element in data['elements']:
        for direction, face in element.get('faces',{}).items():
            uv=face.get('uv')
            if not uv: continue
            x0,y0,x1,y1=map(lambda n:int(round(n)),uv)
            left,right=sorted((x0,x1)); top,bottom=sorted((y0,y1))
            if right<=left or bottom<=top: continue
            color=choose(element['name'], direction)
            d.rectangle((left,top,right-1,bottom-1),fill=color)
# Preserve the supplied model and its embedded classic palette exactly.
ball_model = json.loads((SRC / 'soccer_ball.bbmodel').read_text())
ball_png = base64.b64decode(ball_model['textures'][0]['source'].split(',', 1)[1])
(TEX / 'entity' / 'soccer_ball_classic.png').write_bytes(ball_png)
for name, base, patch in [('neon','#78c8bd','#243244'),('retro','#c99358','#5d3929')]:
    im = Image.open(BytesIO(ball_png)).convert('RGBA')
    light, dark = ImageColor.getrgb(base), ImageColor.getrgb(patch)
    im.putdata([((*light, a) if r > 100 else (*dark, a)) if a else (0,0,0,0)
                for r,g,b,a in im.getdata()])
    save(im,'soccer_ball_'+name,'entity')

im=Image.new('RGBA',(64,64),DARK)
def gloves_color(name, face):
    if 'cuff' in name: return '#3cce38' if face in ('north','east','up') else '#17739e'
    if 'finger' in name: return LIME if face in ('north','up') else DARK
    if 'grip' in name: return WHITE
    if 'thumb' in name: return BLUE
    return '#cad7db' if face in ('north','down') else '#24353c'
draw_faces(im,'goalkeeper_gloves',gloves_color); save(im,'goalkeeper_gloves','entity')

im=Image.new('RGBA',(64,64),DARK)
def boot_color(name,face):
    if name.startswith('left_'):
        if 'sole' in name: return '#54d63b' if face != 'down' else '#b9c7ca'
        if 'ankle' in name: return '#49d53b' if face in ('up','north') else '#1d3534'
        if 'toe' in name: return '#26333b' if face in ('up','north') else '#17252d'
        return '#27363a' if face in ('north','up','west') else '#13252d'
    if 'sole' in name: return ORANGE if face != 'down' else '#28313a'
    if 'toe' in name: return '#207ed0' if face in ('north','up') else '#11548f'
    if 'ankle' in name: return '#254454' if face!='up' else LIME
    return '#1873ba' if face in ('north','up','west') else '#183247'
draw_faces(im,'soccer_boot',boot_color); save(im,'soccer_boot','entity')

# White disc faces with a blue (or variant-coloured) rim. The UVs are shared,
# so retain the same shapes in each variant rather than adding new geometry.
for name,accent in [('blue',BLUE),('red','#d84848'),('white','#a8b7c2'),('gold','#d8a531')]:
    im=Image.new('RGBA',(64,64),'#e1eef3')
    def disc_color(piece,face):
        if 'rim_' in piece or 'grip_' in piece: return accent
        if piece in ('center_badge','top_inset'): return '#f1f8fa'
        return '#dbeaf0' if face in ('up','north') else '#88b5c8'
    draw_faces(im,'frisbee',disc_color)
    # The top inset has a dedicated 7×7 UV island; its edge stays visible
    # around the raised centre and forms the reference's coloured ring.
    ImageDraw.Draw(im).polygon([(41,0), (43,0), (45,2), (45,4), (43,6), (41,6), (39,4), (39,2)], outline=accent, width=1)
    save(im,'frisbee_'+name,'entity')

# Keep editable Blockbench files in sync with the default in-game texture.
for model, texture in [('frisbee', 'frisbee_blue'),
                       ('goalkeeper_gloves', 'goalkeeper_gloves'), ('soccer_boot', 'soccer_boot')]:
    path = SRC / (model + '.bbmodel')
    data = json.loads(path.read_text())
    encoded = base64.b64encode((TEX / 'entity' / (texture + '.png')).read_bytes()).decode('ascii')
    for entry in data['textures']:
        entry['source'] = 'data:image/png;base64,' + encoded
    path.write_text(json.dumps(data, indent=2, ensure_ascii=False) + '\n')
