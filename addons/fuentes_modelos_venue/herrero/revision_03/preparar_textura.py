"""Reproduce el atlas R3 con texeles oficiales; no modifica revisiones anteriores."""
from pathlib import Path
from PIL import Image
import base64, hashlib, json

root = Path(__file__).resolve().parent
source = root / 'vanilla_smith.png'
metadata = json.loads((root / 'textura_procedencia.json').read_text())
assert hashlib.sha256(source.read_bytes()).hexdigest() == metadata['native_sha256']
atlas = Image.open(root / '../revision_01/herrero_atlas.png').convert('RGBA')
native = Image.open(source).convert('RGBA')
materials = json.loads((root / '../revision_01/materiales.json').read_text())
for name, bounds in metadata['regions'].items():
    tile = Image.new('RGBA', (64, 64))
    patch = native.crop(tuple(bounds))
    for y in range(0, 64, patch.height):
        for x in range(0, 64, patch.width):
            tile.paste(patch, (x, y))
    atlas.paste(tile, tuple(materials['tiles'][name]))
atlas.save(root / 'herrero_atlas.png')
metadata['atlas_sha256'] = hashlib.sha256((root / 'herrero_atlas.png').read_bytes()).hexdigest()
(root / 'textura_procedencia.json').write_text(json.dumps(metadata, indent=2) + '\n')

# Editable counterpart: the runtime geometry/animation is emitted by integracion.mjs.
model = json.loads((root / '../revision_01/herrero.bbmodel').read_text())
encoded = 'data:image/png;base64,' + base64.b64encode((root / 'herrero_atlas.png').read_bytes()).decode()
model['textures'][0]['source'] = encoded
for animation in model.get('animations', []):
    if animation['name'] != 'animation.warland_venue.herrero.estudio_forja':
        continue
    for animator in animation['animators'].values():
        if animator.get('name') != 'brazo_derecho':
            continue
        for key in animator.get('keyframes', []):
            if key.get('channel') != 'rotation':
                continue
            for point in key.get('data_points', []):
                angle = float(point['x'])
                if abs(angle) < 100:
                    point['x'] = str(angle + 9)
(root / 'herrero.bbmodel').write_text(json.dumps(model, ensure_ascii=False, indent=2) + '\n')

