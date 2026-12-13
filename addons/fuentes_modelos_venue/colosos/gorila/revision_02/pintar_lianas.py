"""Pinta caras exclusivas del gorila sobre el espacio libre del atlas de la R1."""
import base64
import io
import json
from pathlib import Path
from PIL import Image, ImageDraw

folder = Path(__file__).resolve().parent
model = json.loads((folder.parent / 'revision_01/gorila.bbmodel').read_text())
texture = model['textures'][0]
atlas = Image.open(io.BytesIO(base64.b64decode(texture['source'].split(',')[1]))).convert('RGB')
parts = {element['name']: element for element in model['elements']}
# Cada recorrido usa coordenadas 0–100 en la cara; los índices marcan los brotes.
routes = [
    ('torax_trapezio-1','up', [(87,4),(72,24),(74,43),(54,64),(50,79),(27,100)], [1,3]),
    ('torax_trapezio-1','north', [(27,0),(31,24),(45,40),(42,58),(62,81),(64,100)], [2,4]),
    ('brazo_izq_canas','up', [(94,20),(72,22),(61,36),(47,39),(32,62),(4,70)], [2,4]),
    ('brazo_izq_deltoides','north', [(65,0),(62,21),(42,37),(40,52),(23,72),(25,96)], [1,3,4]),
    ('brazo_izq_deltoides','west', [(4,62),(32,42),(45,45),(65,30),(89,24)], [2,3]),
    ('brazo_izq_biceps','north', [(25,2),(32,17),(48,29),(52,48),(69,63),(65,79)], [2,4]),
    ('torax_pectoral-1','north', [(9,2),(16,26),(31,32),(35,48),(57,57),(66,78),(80,87)], [2,4,5]),
    ('torax_manto','up', [(3,26),(12,39),(14,52),(24,65),(19,85),(25,99)], [2,4]),
    ('torax_silla','south', [(72,0),(72,20),(61,32),(66,47),(57,62),(60,74),(52,98)], [1,3,5]),
    ('torax_manto','south', [(83,1),(86,18),(80,40),(82,59),(75,78),(73,98)], [2,4]),
    ('torax_mechon-1','west', [(12,2),(22,22),(40,29),(48,48),(60,62),(56,89)], [2,4]),
]

# Una sombra cálida ancla el tallo al pelo; cada hoja tiene nervadura y dos planos de luz.
x, y, row = 1, 2 + max(f['uv'][3] for e in parts.values() for f in e['faces'].values()), 0
for part, face, path, buds in routes:
    surface = parts[part]['faces'][face]
    patch = atlas.crop(surface['uv'])
    w, h = patch.width*2, patch.height*2
    patch = patch.resize((w,h), Image.Resampling.NEAREST)
    draw = ImageDraw.Draw(patch)
    pts = [(round(a*(w-1)/100),round(b*(h-1)/100)) for a,b in path]
    draw.line([(u+1,v+1) for u,v in pts],fill='#343628',width=3)
    draw.line(pts,fill='#677745',width=2)
    draw.line(pts[1:3],fill='#8f9855',width=1)
    for n,i in enumerate(buds):
        u,v = pts[i]
        side = 1 if (n+i)%3 else -1
        extent = max(3,min(6,round(w*.22)))
        a = (u + side*extent, v-3)
        draw.polygon([(u,v+1),(u+side*2,v-3),a,(a[0],v),(u+side*2,v+2)],fill='#394e39')
        draw.polygon([(u,v),(u+side*2,v-2),a,(u+side*3,v)],fill='#83954f')
        draw.point((a[0]-side,a[1]+1),fill='#a5aa66')
    if x+w+1>atlas.width:
        x,y,row = 1,y+row+2,0
    assert y+h+1<atlas.height
    atlas.paste(patch,(x,y))
    surface['uv'] = [x,y,x+w,y+h]
    x += w+2
    row = max(row,h)

buf = io.BytesIO()
atlas.save(buf,format='PNG')
texture['source'] = 'data:image/png;base64,' + base64.b64encode(buf.getvalue()).decode()
texture['name'] = 'Pelaje, plata y lianas'
model['name'] = 'Gorila · estudio R2'
(folder/'gorila.bbmodel').write_text(json.dumps(model,separators=(',',':')))
