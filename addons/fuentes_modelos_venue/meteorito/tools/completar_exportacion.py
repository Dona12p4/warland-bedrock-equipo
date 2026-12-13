"""Completa únicamente recursos artísticos exportados por Blockbench MCP 1.10.1.

Su exportador de animación omite los animadores de tipo effect; se transcriben
los disparos existentes del .bbmodel, sin crear lógica de evento.
Su caja visible cubre el reposo: R3 desciende desde 48 bloques y asienta a Y=-6.
"""
from pathlib import Path
import base64
import hashlib
import json

ROOT=Path(__file__).resolve().parents[1]
model=json.loads((ROOT/'meteorito_astral.bbmodel').read_text())
animation_path=ROOT/'exports/meteorito_astral.animation.json'
export=json.loads(animation_path.read_text())
for clip in model['animations']:
    result={}
    for animator in clip['animators'].values():
        if animator['type']!='effect':
            continue
        for key in animator['keyframes']:
            if key['channel']!='particle':
                continue
            t=str(float(key['time']))
            entries=[]
            for point in key['data_points']:
                entry={k:point[k] for k in ('effect','locator','bind_to_actor') if k in point}
                if point.get('script'):
                    entry['pre_effect_script']=point['script']
                entries.append(entry)
            result[t]=entries if len(entries)>1 else entries[0]
    if result:
        export['animations'][clip['name']]['particle_effects']=result
animation_path.write_text(json.dumps(export,ensure_ascii=False,indent=2)+'\n')
geo_path=ROOT/'exports/meteorito_astral.geo.json'
geo=json.loads(geo_path.read_text())
desc=geo['minecraft:geometry'][0]['description']
desc.update(visible_bounds_width=56,visible_bounds_height=80,visible_bounds_offset=[0,28,0])
geo_path.write_text(json.dumps(geo,ensure_ascii=False,indent=2)+'\n')

for texture in model['textures']:
    embedded=base64.b64decode(texture['source'].split(',',1)[1])
    assert embedded==(ROOT/'textures/meteorito_astral.png').read_bytes()
assert sum(len(b.get('cubes',[])) for b in geo['minecraft:geometry'][0]['bones'])==sum(e['type']=='cube' for e in model['elements'])
# Materiales y geometría aprobados: conservarlos byte a byte / por estructura.
frozen=json.loads((ROOT/'tools/congelado_revision_02.json').read_text())
for relative,digest in frozen['textures'].items():
    assert hashlib.sha256((ROOT/relative).read_bytes()).hexdigest()==digest,relative
for field in ('elements','groups','outliner'):
    assert model[field]==frozen[field],field
assert model['textures']==frozen['textures_embedded']
locators={n for b in geo['minecraft:geometry'][0]['bones'] for n in b.get('locators',{})}
for clip in export['animations'].values():
    for entries in clip.get('particle_effects',{}).values():
        for entry in entries if isinstance(entries,list) else [entries]:
            assert entry['locator'] in locators
            path=ROOT/'exports/particles'/f"{entry['effect']}.json"
            assert path.is_file()
files=[ROOT/'meteorito_astral.bbmodel',ROOT/'comparativa_materiales.bbmodel',geo_path,animation_path,
       *sorted((ROOT/'textures').rglob('*.png')),*sorted((ROOT/'exports/textures').rglob('*.png')),
       *sorted((ROOT/'exports/particles').glob('*.json'))]
fingerprints={str(p.relative_to(ROOT)):hashlib.sha256(p.read_bytes()).hexdigest() for p in files}
(ROOT/'exports/huellas_recursos.json').write_text(json.dumps(fingerprints,indent=2)+'\n')
print('Geometría/texturas aprobadas intactas; atlas y cubos coincidentes; partículas y locators enlazados.')
