"""Generate stationary, full-bright beam segments and an optional study plate."""
import json
from pathlib import Path
import sys

from PIL import Image, ImageDraw, ImageFont

SPECIES = [
    ('geode_colossus', 'Coloso de Geoda', (27, 239, 137)),
    ('astral_centipede', 'Ciempiés Astral', (255, 52, 88)),
    ('coastal_crab', 'Crustáceo costero', (13, 222, 255)),
    ('golden_owl', 'Búho Áureo del Páramo', (255, 225, 50)),
    ('gorilla', 'Gorila de la selva', (255, 126, 25)),
]
# Eventos con guia: solo emblema (textura que usa la entidad event_star desde 0.1.185); sin haz. Arte fuente: tools/event_emblems.py.
EVENTS = ['meteor', 'smith', 'rift']
WIDTH, HEIGHT, FRAMES = 32, 256, 8


def blend(a, b, fraction):
    return tuple(round(x + (y - x) * fraction) for x, y in zip(a, b))


def strip(color):
    """Every row shares the same axis, including both ends of every frame."""
    atlas = Image.new('RGBA', (WIDTH * FRAMES, HEIGHT))
    pen = ImageDraw.Draw(atlas)
    white = (255, 255, 255)
    # Distance from axis, in pixels. Last two columns isolate adjacent frames.
    alpha = [255, 251, 247, 232, 202, 174, 142, 113, 87, 63, 42, 26, 14, 6, 0, 0]
    shoulder = [0.99, 0.86, 0.46, 0.14]
    for f in range(FRAMES):
        for x in range(WIDTH):
            n = abs(2*x + 1 - WIDTH) // 2
            rgb = blend(color, white, shoulder[n]) if n < len(shoulder) else color
            u = f * WIDTH + x
            pen.line((u, 0, u, HEIGHT-1), (*rgb, alpha[n]))
        # Rising filaments on the sides. They fade at either end of the
        # animation so that the next 10-tick emission starts seamlessly.
        for x, y, length, phase in [(8, 55, 5, 0), (21, 111, 7, 3), (5, 156, 3, 6), (24, 230, 6, 2)]:
            age = (f + phase) % FRAMES
            gain = (0, .28, .54, .82, 1, .72, .42, .14)[age]
            for i in range(length):
                xy = (f*WIDTH+x, y-age*2+i)
                base = atlas.getpixel(xy)
                pen.point(xy, blend(base, (*blend(color, white, .8), 217), gain*(1-i/length)))
    return atlas


def emblem(slug):
    # Preserve the original artwork. Only its transparent areas reveal a
    # backing plate that separates the creature from the white shaft.
    source = Path(__file__).resolve().parents[1] / 'assets/particles/beacon_emblems'
    with Image.open(source / ('beacon_' + slug + '.png')) as art:
        assert art.mode == 'RGBA' and art.size == (48, 48)
        badge = Image.new('RGBA', art.size)
        ImageDraw.Draw(badge).ellipse((4, 4, 43, 43), fill=(10, 18, 31, 229))
        badge.alpha_composite(art)
        return badge


def resource(name, badge=False):
    if badge:
        billboard = {
            'size': ['v.icon_radius', 'v.icon_radius'],
            'facing_camera_mode': 'lookat_xyz',
            'uv': {'texture_width': 48, 'texture_height': 48, 'uv': [0, 0], 'uv_size': [48, 48]},
        }
    else:
        # Bedrock uses half extents. Overlap by 2 cm at the 24-block pitch.
        billboard = {
            'size': [2, 12.01],
            'facing_camera_mode': 'lookat_y',
            'uv': {'texture_width': WIDTH*FRAMES, 'texture_height': HEIGHT, 'flipbook': {
                'base_UV': [0, 0], 'size_UV': [WIDTH, HEIGHT], 'step_UV': [WIDTH, 0],
                'frames_per_second': 16, 'max_frame': FRAMES, 'loop': True,
            }},
        }
    return {'format_version': '1.10.0', 'particle_effect': {
        'description': {
            'identifier': 'warland_venue:' + name,
            'basic_render_parameters': {
                'material': 'particles_blend',
                'texture': 'textures/particle/' + name,
            },
        },
        'components': {
            'minecraft:emitter_lifetime_once': {'active_time': .05},
            'minecraft:emitter_rate_instant': {'num_particles': 1},
            'minecraft:emitter_shape_point': {},
            'minecraft:particle_lifetime_expression': {'max_lifetime': .50 if badge else .52},
            'minecraft:particle_appearance_billboard': billboard,
            'minecraft:particle_appearance_tinting': {
                # One icon per ten ticks. The stationary beam still fades over the seam.
                'color': [1, 1, 1, 1 if badge else 'math.clamp((0.52 - v.particle_age) * 50, 0, 1)'],
            },
        },
    }}


def font(size, bold=False):
    for face in ['google-noto/NotoSans', 'truetype/dejavu/DejaVuSans']:
        name = Path('/usr/share/fonts') / (face + ('-Bold' if bold else '-Regular' if 'Noto' in face else '') + '.ttf')
        if name.exists():
            return ImageFont.truetype(str(name), size)
    return ImageFont.load_default()


def study(plates, filename):
    import random
    import math
    # Offline projection, deliberately independent of client render distance.
    w, h = 1760, 1040
    board = Image.new('RGBA', (w, h), '#101b28')
    text = ImageDraw.Draw(board)
    text.text((52, 30), 'WARLAND     /     COLOSOS ERRANTES', fill='#a3cfde', font=font(19, True))
    text.text((48, 59), 'Haces de orientación', fill='#f4f5e9', font=font(48, True))
    text.text((w-52, 95), 'ESTUDIO   ·   0.1.167', anchor='rm', fill='#f6d28f', font=font(20, True))
    for i, (title, color, atlas, badge) in enumerate(plates):
        left = 50 + i*334
        text.text((left+162, 166), title, anchor='mm', fill='#f9f5e8', font=font(23, True))
        for high in [False, True]:
            top = 204 if not high else 624
            width, height = 324, 397 if not high else 313
            y0 = int(height*.81)
            img = Image.new('RGBA', (width, height))
            draw = ImageDraw.Draw(img)
            sky = ((30, 54, 92), (221, 175, 127)) if not high else ((72, 136, 187), (204, 232, 240))
            rng = random.Random(i+10)
            for y in range(height):
                draw.line((0,y,width,y),blend(*sky,min(1,y/(height*.8))))
            if not high:
                for _ in range(36):
                    x, y = rng.randrange(width), rng.randrange(99)
                    draw.rectangle((x,y,x+1,y+1), '#93acc8')
            for y in (67, 132):
                x = rng.randint(-40, 300)
                draw.rectangle((x, y, x+98, y+5), fill=blend(*sky, .35+y/height))
                draw.rectangle((x+36, y-5, x+146, y+2), fill=blend(*sky, .32+y/height))
            # Three layers of terraced land with distant crowns and a clearing.
            for layer, base in enumerate((.27,.37,.54) if high else (.47,.56,.71)):
                ground = ((101,124,148),(68,100,120),(30,66,73))[layer]
                if high:
                    ground = blend(ground,(121,182,178),.4)
                for x in range(0,width,6):
                    y = int((base*height+math.cos((x+i*83+layer*105)*.027)*19+math.sin(x*.057)*8)/5)*5
                    draw.rectangle((x,y,x+5,height),ground)
                    if layer and rng.random()<.23:
                        draw.rectangle((x-3,y-11,x+9,y),ground)
                        draw.rectangle((x,y-14,x+5,y-10),ground)
            dirt=(55,93,77) if not high else (81,128,91)
            draw.rectangle((0,y0-(62 if high else 24),width,height),dirt)
            for _ in range(146):
                x,y=rng.randrange(width//6)*6,rng.randrange(y0-(62 if high else 24),height,5)
                draw.rectangle((x,y,x+5,y+4),blend(dirt,(12,39,47),rng.random()*.45))
            def tree(x,y,s):
                shade=(31,55,57) if not high else (38,85,67)
                draw.rectangle((x-s,y-9*s,x+s,y),(53,48,48))
                for n,ww in [(4,4),(7,5),(9,3)]:
                    rgb=blend(shade,(121,157,76),n/26)
                    draw.rectangle((x-ww*s,y-(n+2)*s,x+ww*s,y-n*s),rgb)
                    draw.rectangle((x-ww*s,y-(n+2)*s,x+ww*s,y-(n+1)*s),blend(rgb,(141,179,94),.18))
                    for _ in range(ww*2):
                        xp,yp=rng.randrange(-ww,ww)*s+x,y-(n+rng.randrange(2)+1)*s
                        draw.rectangle((xp,yp,xp+s-1,yp+s-1),blend(rgb,shade,rng.random()*.8))
            for x in range(0,width,24):
                if abs(x-width//2)>39:
                    tree(x,y0-rng.randrange(30,60) if high else y0-rng.randrange(10,24),rng.randrange(3,7))
            # Sample an actual frame with correct 4:24 proportions.
            pixels = 10 if not high else 3
            phase = (2 if not high else 6)*WIDTH
            frame = atlas.crop((phase,0,phase+WIDTH, HEIGHT)).resize((4*pixels,24*pixels),Image.Resampling.LANCZOS)
            for y in range(y0-24*pixels,-24*pixels,-24*pixels):
                img.alpha_composite(frame,(width//2-2*pixels,y))
            for x in [0,50,266,322]:
                tree(x,height-17,rng.randrange(6,12))
            # Explain the two viewing directions. The upper emblem is enlarged
            # for inspection. The crosshair is only part of this illustration.
            if not high:
                img.alpha_composite(badge.resize((92,92),Image.Resampling.NEAREST),(116,57))
            cx, cy = (76, 162) if high else (162, 196)
            for width_px, tint in [(5, '#121927'), (2, '#edf6f6')]:
                draw.line((cx-9,cy,cx+9,cy),tint,width_px)
                draw.line((cx,cy-9,cx,cy+9),tint,width_px)
            label = 'VUELO · Y 139' if high else 'SUELO'
            draw.rectangle((12,12,137 if high else 93,44),'#101b28')
            draw.text((22,28),label,anchor='lm',fill='#e6f0ec',font=font(15,True))
            draw.rectangle((0, height-36, width, height), '#182938')
            draw.text((width//2,height-18),'Al apartar la mira' if high else 'Al apuntar al haz',anchor='mm',fill='#d7e6eb',font=font(17))
            board.alpha_composite(img,(left,top))
            text.rectangle((left,top-4,left+width-1,top-1),fill=color)
    text.text((50,971),'Emblemas ampliados para revisar el detalle. Escena ilustrativa con las texturas del paquete. Visibilidad y distancia por comprobar en Bedrock.', fill='#bbcbd5', font=font(21))
    filename.parent.mkdir(parents=True, exist_ok=True)
    board.convert('RGB').save(filename)


def main():
    root = Path(sys.argv[1]) / 'resource_packs'
    particles, textures = root/'particles', root/'textures'/'particle'
    for folder in [particles, textures]:
        folder.mkdir(parents=True, exist_ok=True)
    plates = []
    for slug, title, color in SPECIES:
        atlas, badge = strip(color), emblem(slug)
        for prefix, image, is_badge in [('beacon_', atlas, False), ('beacon_emblem_', badge, True)]:
            name = prefix + slug
            image.save(textures / (name + '.png'))
            (particles / (name + '.json')).write_text(json.dumps(resource(name, is_badge), indent=2)+'\n', encoding='utf-8')
        plates.append((title, color, atlas, badge))
    for slug in EVENTS:
        emblem(slug).save(textures / ('beacon_emblem_' + slug + '.png'))
    if len(sys.argv) > 2:
        study(plates, Path(sys.argv[2]))


if __name__ == '__main__':
    main()
