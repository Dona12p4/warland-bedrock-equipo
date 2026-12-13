"""Exportación determinista del primer cuchillo del arte R1 aprobado.

Separa componentes alfa, conserva los colores muestreados y exporta un sprite
32×32 para el render de herramienta nativo. No pinta ni cambia la silueta fuente.
"""
from pathlib import Path
from collections import deque
from PIL import Image
import hashlib
import json

out = Path(__file__).resolve().parent
venue = out.parents[4]
source = venue / 'previews/armas/revision_01/fuentes/dagas_de_sombra.png'
image = Image.open(source).convert('RGBA')
w, h = image.size
mask = bytearray(value >= 128 for value in image.getchannel('A').tobytes())
components = []
for start in range(len(mask)):
    if not mask[start]:
        continue
    mask[start] = 0
    queue, pixels = deque([start]), []
    while queue:
        i = queue.popleft()
        pixels.append(i)
        x, y = i % w, i // w
        for adjacent in (i - 1 if x else -1, i + 1 if x < w - 1 else -1,
                         i - w if y else -1, i + w if y < h - 1 else -1):
            if adjacent >= 0 and mask[adjacent]:
                mask[adjacent] = 0
                queue.append(adjacent)
    if len(pixels) > 1000:
        components.append(pixels)
assert len(components) == 2, 'El arte aprobado debe contener dos dagas separadas.'
# La pieza de arriba/izquierda: no se combina con la segunda ni con una mano extra.
pixels = min(components, key=lambda group: min(group))
bounds = (min(i % w for i in pixels), min(i // w for i in pixels),
          max(i % w for i in pixels) + 1, max(i // w for i in pixels) + 1)
isolated = Image.new('RGBA', image.size)
for i in pixels:
    x, y = i % w, i // w
    isolated.putpixel((x, y), (*image.getpixel((x, y))[:3], 255))
cropped = isolated.crop(bounds)
height = round(cropped.height * 26 / cropped.width)
sprite = Image.new('RGBA', (32, 32))
sprite.alpha_composite(cropped.resize((26, height), Image.Resampling.NEAREST),
                       (3, (32 - height) // 2))
sprite.save(out / 'shadow_daggers.png')
preview = Image.new('RGBA', (512, 512), (27, 32, 40, 255))
preview.alpha_composite(sprite.resize((512, 512), Image.Resampling.NEAREST))
preview.convert('RGB').save(out / 'vista_estudio.png')
sha = lambda path: hashlib.sha256(path.read_bytes()).hexdigest()
provenance = {
    'status': 'Arte R1 aprobado; render de herramienta nativo Por validar en cliente.',
    'source': str(source.relative_to(venue)),
    'source_sha256': sha(source),
    'method': 'Primera componente alfa>=128 (arriba/izquierda); recorte y nearest-neighbor. Sin repintado.',
    'bounds': bounds,
    'dimensions': [32, 32],
    'visible_size': [26, height],
    'textures': {'shadow_daggers.png': sha(out / 'shadow_daggers.png')},
}
(out / 'procedencia.json').write_text(json.dumps(provenance, ensure_ascii=False, indent=2) + '\n')
