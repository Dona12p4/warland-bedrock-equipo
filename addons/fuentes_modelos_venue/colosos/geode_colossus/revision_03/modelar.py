"""Sculpt only the head in the R2 rig. All UVs refer to the embedded R2 skin."""
import copy
import json
import math
from pathlib import Path
import uuid

out = Path(__file__).resolve().parent
source = out.parent / 'revision_02' / 'coloso_geoda.bbmodel'
model = json.loads(source.read_text())
head = next(g for g in model['groups'] if g['name'] == 'head')
def lookup(nodes):
    for n in nodes:
        if isinstance(n, dict):
            if n['uuid'] == head['uuid']:
                return n
            found = lookup(n['children'])
            if found:
                return found
head_nodes = lookup(model['outliner'])['children']
bones = {e['name']: e for e in model['elements']}
def shape(name, center, size, rot=(0,0,0), source_name=None):
    if source_name:
        e = copy.deepcopy(bones[source_name])
        e.update(name=name, uuid=str(uuid.uuid5(uuid.NAMESPACE_URL,'geode-colossus-r3/'+name)))
        model['elements'].append(e)
        head_nodes.append(e['uuid'])
    else:
        e = bones[name]
    e.update(origin=list(center),rotation=list(rot),to=[a+b/2 for a,b in zip(center,size)])
    e['from'] = [a-b/2 for a,b in zip(center,size)]

head['rotation'] = [-9,0,0]
shape('neck',(0,37,-29),(25,19,21),(-13,0,0))
shape('cranium',(0,39,-36),(22,17,19),(-15,0,0))
shape('frontal',(0,39,-46),(18,11,20),(-23,0,0),'cranium')
shape('muzzle',(0,31,-53),(16,13,22),(-12,0,0))
shape('nose_plate',(0,31,-62),(14,9,13),(-12,0,0))
shape('jaw',(0,24.5,-53),(13,6,23),(-10,0,0))
shape('mouth_line',(0,24,-62),(13.2,1.2,8),(-10,0,0))
for sign in (-1,1):
    def side(base, x,y,z,w,h,d,rx=0,ry=0,rz=0, material=None):
        shape(base+'_'+str(sign),(x*sign,y,z),(w,h,d),(rx,ry*sign,rz*sign),material)
    side('cheek',10,34,-42,7,11,19,-20,13,-14)
    side('temple',10,41,-36,6,11,13,-18,9,-14,'cranium')
    # Oblique orbital plane wraps around the wedge and is visible in front three-quarter.
    side('eye_socket',13.2,39.4,-45.1,2.5,5,9,-23,18,-7)
    # Halfway between the original rectangular eye and the inclined R3 eye.
    side('eye',14.625,39.425,-44.75,1.2,2.15,6.3,-10.5,9,-3.5)
    side('brow',13.4,42.8,-45.1,4.1,3.6,13,-26,18,-13)
    side('malar',11.65,36.2,-44,4.2,4.1,11,-23,17,-12,'cheek_'+str(sign))
    side('nasal',6.9,33,-56,4,6.5,16,-19,9,-14,'nose_plate')
    side('nostril',6.95,31.2,-65,1.8,2.4,3,-12,13,-5)
    side('ear',11.9,48,-31,3.7,8.5,4.6,18,8,-30)
    side('pabellon',13.7,50,-30.2,2.8,6,4,27,8,-35)
# Reuse the horn material on continuous, overlapping sections along the nasal ridge.
def horn(prefix, profile):
    sections = [e for e in model['elements'] if e['name'].startswith(prefix + '_')]
    for e, (y, z, width), (next_y, next_z, _) in zip(sections, profile, profile[1:]):
        dy, dz = next_y - y, next_z - z
        pitch = math.degrees(math.atan2(dz, dy))
        shape(e['name'], (0,(y+next_y)/2,(z+next_z)/2),
              (width, math.hypot(dy,dz)+0.8, width*0.92), (pitch,0,0))
    unused = {e['uuid'] for e in sections[len(profile)-1:]}
    model['elements'][:] = [e for e in model['elements'] if e['uuid'] not in unused]
    head_nodes[:] = [node for node in head_nodes if node not in unused]

horn('great_horn', [(34,-58,12),(40,-61,10.2),(46,-64,8.2),(52,-67,6.1),
                    (58,-69,4.3),(63,-70,2.7),(67,-70,1.3),(70,-69.7,0)])
horn('small_horn', [(45,-39,8.2),(49,-40,6.2),(53,-41.4,4.1),(57,-42.1,2.2),(60,-42.1,0)])
model['name']='Coloso de Geoda R3'
(out/'coloso_geoda.bbmodel').write_text(json.dumps(model,separators=(',',':')))
