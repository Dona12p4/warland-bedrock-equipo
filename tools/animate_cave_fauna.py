"""Rebuild the cave gaits on the existing Bedrock skeletons and texture atlas."""
from pathlib import Path
import json
import math

RP = Path(__file__).resolve().parents[1] / 'packs/resource_packs/WARLAND_Dark_RP'


def read(path):
    return json.loads((RP / path).read_text(encoding='utf-8-sig'))


def write(path, data):
    pretty = (RP / path).read_text(encoding='utf-8-sig').startswith('{\n')
    kwargs = {'indent': 2} if pretty else {'separators': (',', ':')}
    (RP / path).write_bytes((json.dumps(data, ensure_ascii=False, **kwargs) + '\n').encode('utf-8'))


def frames(length, count, fn):
    return {str(round(length*i/count, 5)): [round(x, 4) for x in fn((i % count)/count)] for i in range(count+1)}


def salamander(walk):
    # Opposite diagonals plant alternately. The hip swings back as the
    # supporting foot passes the body. Fold and lift only the recovery leg.
    bones = walk['bones']
    duration = walk['animation_length']
    walk['anim_time_update'] = 'return q.anim_time + q.delta_time * math.clamp(1.55 + q.ground_speed * 0.18, 1.55, 2.55);'
    for side, suffix in [(-1, 'izq'), (1, 'der')]:
        for end, part in [(1, 'mano'), (-1, 'pie')]:
            def phase(t):
                a = 2*math.pi*t + (math.pi if side == end else 0)
                return math.sin(a), max(0, -math.cos(a))
            def pos(t):
                swing, lift = phase(t)
                return side*(.45*swing+.65*lift), 1.84*lift, 2.55*swing
            def rot(t):
                swing, lift = phase(t)
                return 9*swing, -side*17*swing, -side*12*lift
            bones[part+'_'+suffix] = {'position': frames(duration, 24, pos), 'rotation': frames(duration, 24, rot)}
    bones['lomo']['position'] = frames(duration, 24, lambda t: (.82*math.sin(t*math.tau), .48*abs(math.sin(t*math.tau)), 0))


def fisher(clips):
    # Like the Astral Centipede: separate hip, knee and tarsus with a phase
    # delay along the body. These eight limbs exist only in the ground pose.
    path = 'models/entity/pescador.geo.json'
    data = read(path)
    rig = data['minecraft:geometry'][0]['bones']
    rig[:] = [b for b in rig if not b['name'].startswith('aracnido')]
    uv = [c['uv'] for c in next(b for b in rig if b['name']=='raiz_izq_0')['cubes']]
    rig.append({'name':'aracnido', 'pivot':[0,0,0]})
    clips['animation.warland.pescador.plegar'] = {
        'loop': True, 'animation_length': 1,
        'bones': {'aracnido': {'scale':[.001]*3}}}
    walk = clips['animation.warland.pescador.correr']
    bones = walk['bones']
    for key in list(bones):
        if key.startswith('raiz_'):
            bones[key] = {'scale':[.001]*3}
        if key.startswith('aracnido'):
            del bones[key]
    duration = walk['animation_length']
    bones['ancla']['position'] = frames(duration, 16, lambda t: (.42*math.sin(t*math.tau), -22.1+.27*math.cos(2*t*math.tau), 0))

    def segment(name, parent, x, length, thickness, texture):
        # Bedrock's X axis is mirrored with respect to renderer space.
        left = min(side*x, side*(x+length))
        cube = {'origin':[round(left-.12,3), 10-thickness/2, round(z-thickness/2,3)],
                'size':[length+.24,thickness,thickness], 'uv':uv[texture]}
        rig.append({'name':name, 'parent':parent, 'pivot':[side*x,10,z], 'cubes':[cube]})

    for side, label in [(-1,'izq'), (1,'der')]:
        for i in range(4):
            z = -5.25+3.5*i
            name = f'aracnido_{label}_{i}'
            rig.append({'name':name,'parent':'aracnido','pivot':[side*5,10,z]})
            segment(name+'_muslo', name, 5, 8, 2.25, 0)
            segment(name+'_rodilla', name+'_muslo', 13, 11, 1.875, 1)
            segment(name+'_tarso', name+'_rodilla', 24, 3, 1.25, 3)

            def sample(t):
                # The planted toe moves back 11.4 pixels in half a cycle,
                # matching 0.17 blocks per tick. The other four legs lift.
                phase = (t + i*.46 + (.5 if side<0 else 0)) % 1
                lift = max(0, -math.sin(math.tau*phase))
                stride = 5.7*(1-4*phase) if phase<.5 else -5.7*math.cos(math.tau*(phase-.5))
                dz = (i-1.5)*4 + stride
                dx = 10.6-abs(i-1.5)*1.2+lift*.45
                y = .67+3.1*lift-10
                reach = math.hypot(dx,dz)
                # Solve the two upper segments with the last three pixels
                # pointing down. Adjacent segments always share a joint.
                dy = y+3
                knee = -math.acos(max(-1,min(1,(reach**2+dy**2-8**2-11**2)/(2*8*11))))
                hip = math.atan2(dy,reach)-math.atan2(11*math.sin(knee),8+11*math.cos(knee))
                return [-side*math.degrees(a) for a in (math.atan2(dz,dx),hip,knee,-math.pi/2-hip-knee)]
            for j, suffix in enumerate(['','_muslo','_rodilla','_tarso']):
                bones[name+suffix] = {'rotation':frames(duration, 16, lambda t: (0,0,sample(t)[j]) if j else (0,sample(t)[0],0))}
    write(path, data)
    path = 'entity/pescador.entity.json'
    data = read(path)
    desc = data['minecraft:client_entity']['description']
    desc['animations']['plegar'] = 'animation.warland.pescador.plegar'
    controls = desc['scripts']['animate']
    if not any('plegar' in entry for entry in controls):
        controls.append({'plegar':"query.property('warland:maniobra') != 10"})
    write(path, data)


def main():
    for name in ('sierpe','cascajo','mordebrote','voltaica','pescador','candil','regente_visor'):
        path = 'animations/'+name+'.animation.json'
        data = read(path)
        clips = data['animations']
        for key, clip in clips.items():
            activity = key.split('.')[-1]
            if name=='regente_visor' and activity in ('sale_techo','sale_pared','picado','escamas','onda'):
                clip['anim_time_update'] = 'return q.anim_time + q.delta_time * 1.15;'
            elif activity in ('reposo','trampa','brote','pared','techo'):
                clip['anim_time_update'] = 'return q.anim_time + q.delta_time * 1.45;'
        if name=='sierpe':
            salamander(clips['animation.warland.sierpe.reptar'])
        if name=='pescador':
            fisher(clips)
        write(path, data)


if __name__ == '__main__':
    main()
