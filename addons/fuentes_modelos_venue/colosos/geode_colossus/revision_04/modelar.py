"""Fit the R3 geode to the back. All lengths are Blockbench model units."""
from pathlib import Path
from math import cos, radians
from copy import deepcopy
from uuid import uuid5, NAMESPACE_URL
import json

folder = Path(__file__).resolve().parent
source = folder.parent / 'revision_03' / 'coloso_geoda.bbmodel'
model = json.loads(source.read_bytes())
groups = {group['name']: group for group in model['groups']}
elements = {part['name']: part for part in model['elements']}

def move(part, dx, dy, dz):
    for key in ('origin', 'from', 'to'):
        part[key] = [v+d for v, d in zip(part[key], (dx, dy, dz))]

def resize(part, factors):
    for axis, factor in enumerate(factors):
        mid = (part['from'][axis] + part['to'][axis])/2
        for key in ('from', 'to'):
            part[key][axis] = mid + (part[key][axis]-mid)*factor

def nodes(tree):
    for node in tree:
        if isinstance(node, dict):
            yield node
            yield from nodes(node['children'])

children = {node['uuid']: node['children'] for node in nodes(model['outliner'])}
# A rock bed with narrower ends supports the crystals without square rear corners.
base = elements['geode_base']
for i, (width, z0, z1) in enumerate([(25,-18.5,-10), (32,-10,14), (27,14,22), (19,22,27)]):
    if i == 0:
        band = base
    else:
        band = deepcopy(base)
        band['name'] = f'geode_base_{i}'
        band['uuid'] = str(uuid5(NAMESPACE_URL, f'warland-venue/r4/{band["name"]}'))
        model['elements'].append(band)
        children[groups['geode']['uuid']].append(band['uuid'])
    band.update(origin=[0,52,(z0+z1)/2], to=[width/2,55.5,z1])
    band['from'] = [-width/2,48.5,z0]

for i in range(12):
    rim = elements[f'geode_rim_{i}']
    rear = cos(radians(i*30))
    x = rim['origin'][0]
    # Largest radius behind the shoulders, taper in towards the rump.
    move(rim, x*(.80-.115*rear-1), -1.2-1.6*abs(x)/22, 0)
    resize(rim,(.89,.93,1.0))

for i in range(8):
    matrix = elements[f'violet_matrix_{i}']
    move(matrix,-.23*matrix['origin'][0],-.75,0)
    resize(matrix,(.92,1,1))

for i in range(11):
    bone = groups[f'crystal_{i:02}']
    x, _, z = bone['origin']
    # Translate the rigid shaft and tips together with their animated pivot.
    dx = -x*(.17 if z<0 else .27)
    dz = {0:-1, 2:1, 3:-2, 5:0.5, 6:-1.5, 8:-1}.get(i,0)
    dy = -.9
    bone['origin'] = [x+dx,bone['origin'][1]+dy,z+dz]
    for part in elements.values():
        if part['name'].startswith(bone['name']+'_'):
            move(part,dx,dy,dz)

model['name'] = 'Coloso de Geoda R4'
(folder/'coloso_geoda.bbmodel').write_text(json.dumps(model,separators=(',',':')))
