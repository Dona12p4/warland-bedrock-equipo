"""Aislar los iris originales sin agregar caras, cubos ni controladores de render."""
from pathlib import Path
from math import ceil, floor
from PIL import Image
import json
import sys

# Índices de los cubos de iris de los modelos aprobados. La pupila y los reflejos se conservan.
IRISES = {
    'geode_colossus': {'head': (8, 14)},
    'astral_centipede': {'cabeza': (5, 9)},
    'coastal_crab': {'ojo_izq': (2,), 'ojo_der': (2,)},
    'golden_owl': {'cabeza': (20, 21, 22, 51, 52, 53)},
    'gorilla': {'cabeza': (8, 15)},
}
PIXELS = {'geode_colossus': 80, 'astral_centipede': 96, 'coastal_crab': 44, 'golden_owl': 56, 'gorilla': 7}
SHARED = {'astral_centipede', 'golden_owl'}


def masks(kind, model):
    eyes, other = set(), set()
    for bone in model['bones']:
        indices = IRISES[kind].get(bone['name'], ())
        for i, cube in enumerate(bone.get('cubes', [])):
            target = eyes if i in indices else other
            for face in cube['uv'].values():
                x, y = face['uv']
                w, h = face['uv_size']
                if target is eyes and kind in SHARED and y < 256:
                    # Los atlas del búho y el ciempiés reutilizan píxeles en plumas o coraza.
                    # La mitad inferior está libre. Trasladar estas caras conserva sus UV relativas.
                    y += 256
                    face['uv'][1] = y
                target.update((u,v) for u in range(floor(min(x,x+w)),ceil(max(x,x+w))) for v in range(floor(min(y,y+h)),ceil(max(y,y+h))))
    if eyes & other or len(eyes)!=PIXELS[kind]:
        raise ValueError('Revisar las UV de los ojos de '+kind)
    return eyes


def build(pack, kind, check):
    geometry = pack/'models/entity'/f'{kind}.geo.json'
    data = json.loads(geometry.read_text())
    eyes = masks(kind, data['minecraft:geometry'][0])
    source = pack/'textures/entity/warland_venue'/f'{kind}.png'
    output = source.with_name(kind+'_frenzy.png')
    normal = Image.open(source).convert('RGBA')
    if kind in SHARED:
        for file in [source]+([source.with_name(kind+'_stone.png')] if kind=='golden_owl' else []):
            texture = normal if file==source else Image.open(file).convert('RGBA')
            for x,y in eyes:
                original = texture.getpixel((x,y-256))
                if check and texture.getpixel((x,y))!=original:
                    raise AssertionError('Iris base alterado en '+kind)
                texture.putpixel((x,y),original)
            if not check:
                texture.save(file)
        if not check:
            geometry.write_text(json.dumps(data,ensure_ascii=False,separators=(',',':'))+'\n')
    red = normal.copy()
    for uv in eyes:
        r,g,b,a=normal.getpixel(uv)
        # Cuatro intensidades conservan el sombreado por cara incluso con la luz nocturna.
        light=max(r,g,b)
        tone=(193,4,26) if light<125 else (235,5,23) if light<178 else (255,20,28) if light<232 else (255,68,49)
        red.putpixel(uv,(*tone,a))
    if check:
        if red.tobytes()!=Image.open(output).convert('RGBA').tobytes():
            raise AssertionError('La variante difiere fuera de los ojos de '+kind)
    else:
        red.save(output)


if __name__=='__main__':
    folder=Path(sys.argv[1])/'resource_packs'
    for species in IRISES:
        build(folder,species,'--check' in sys.argv)
