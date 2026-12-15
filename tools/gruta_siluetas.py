"""Render only the seven cave rigs, without their unlocked habitat backdrops."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter
from journal_portraits import R, load, OUT, paint, project

VIEWS = {
    'candil': (-31, 15), 'cascajo': (0, 30), 'regente': (0, -65),
    'pescador': (0, 51), 'mordebrote': (0, -12),
    'sierpe': (-32, 15), 'voltaica': (-18, 15),
}

def bake(out=OUT):
    for key, angles in VIEWS.items():
        name = 'regente_visor' if key == 'regente' else key
        frames = None
        if key == 'pescador':
            path = R / 'WARLAND_Dark_RP/animations/pescador.animation.json'
            frames = load(path)['animations']['animation.warland.pescador.correr']['bones']
            frames.update({k: {'scale': [0, 0, 0]} for k in
                           ['corteza_izq', 'corteza_der', 'hilo_retorno']})
        # Keep negative spaces between legs at the small list scale.
        alpha = paint(*project(name, key, *angles, frames, t=.11)).getchannel('A')
        alpha = alpha.point(lambda a: 255 if a > 208 else 0)
        alpha = alpha.crop(alpha.getbbox())
        alpha.thumbnail((34, 34), Image.Resampling.LANCZOS)
        mask = Image.new('L', (38, 38))
        mask.paste(alpha.point(lambda a: 255 if a > 125 else 0),
                   (19 - alpha.width // 2, 19 - alpha.height // 2))
        icon = Image.new('RGBA', mask.size)
        icon.paste('#aa8f6b', mask=mask.filter(ImageFilter.MaxFilter(3)))
        icon.paste('#181624', mask=mask)
        draw = ImageDraw.Draw(icon)
        for y, row in enumerate(['01110','11011','00011','00110','00100','00000','00100']):
            for x, bit in enumerate(row):
                if bit == '1':
                    draw.rectangle((14+x*2,12+y*2,15+x*2,13+y*2), fill='#ffe7af')
        icon.save(out / f'locked_mob_{key}.png')

if __name__ == '__main__':
    bake()
