"""Adapt the approved R2 curves to local discoveries. No change to shared pose controllers."""
from copy import deepcopy
from pathlib import Path
import json
import sys
from PIL import Image, ImageDraw

PREFIX = 'animation.warland_venue.'
KINDS = ('geode_colossus', 'astral_centipede', 'coastal_crab', 'golden_owl', 'gorilla')
TIMES = tuple(str(f / 20) for f in range(81))
ZERO = [0, 0, 0]


def ease(a, b, t):
    x = min(1, max(0, (t-a)/(b-a)))
    return x*x*(3-2*x)


def save(path, data):
    path.parent.mkdir(exist_ok=True, parents=True)
    path.write_text(json.dumps(data, separators=(',', ':'), allow_nan=False)+'\n')


def airborne_owl(bones):
    # The owl may already be circling. The air variant holds the span even while looking.
    del bones['raiz']
    for key in TIMES:
        t = float(key)
        opening = ease(0, 1.08, t)
        for name, channels in bones.items():
            r = channels['rotation'][key]
            if name == 'tronco':
                r[:] = [32, 0, r[2]*.44]
                channels['position'][key] = ZERO
            elif name.startswith('pata'):
                r[:] = [54, 0, 3.78 if name == 'pata1' else -3.78]
                channels['position'][key] = ZERO
            elif name == 'cabeza':
                r[0] = (r[0]*opening if t < 1.65 else r[0])-(23)
                r[1] *= opening
                r[2] *= .35
            elif name.startswith(('hombro', 'codo', 'muneca', 'metacarpo', 'abanico', 'primarias', 'cola', 'timon')):
                held = channels['rotation']['0.0']
                weight = 1-ease(1.55, 2.14, t)
                r[:] = [x*weight+y*(1-weight) for x, y in zip(r, held)]


def prepare(clip, kind, entry, rp, air=False):
    clip = deepcopy(clip)
    bones = clip['bones']
    clip['override_previous_animation'] = True
    if not entry:
        clip['loop'] = 'hold_on_last_frame'
        if kind == 'coastal_crab':
            for p in bones['raiz']['position'].values():
                p[0] *= .33
                p[2] *= .33
    elif kind == 'coastal_crab':
        # Display at the current shoreline. The travel from sea to land has already happened.
        for name in list(bones):
            if name.startswith(('coxa_', 'tibia_')) or name == 'raiz':
                del bones[name]
        for key, p in bones['torax']['position'].items():
            p[1] *= ease(1.7, 2.25, float(key))
    elif kind == 'golden_owl' and air:
        airborne_owl(bones)
    geo = json.loads((rp/'models/entity'/f'{kind}.geo.json').read_text())
    valid = {b['name'] for b in geo['minecraft:geometry'][0]['bones']}
    assert bones.keys() <= valid
    # override_previous_animation resets bones individually. Explicit zero prevents
    # idle appendages and marching feet from leaking into the private shot.
    base = json.loads((rp/'animations'/f'{kind}.animation.json').read_text())
    animated = {name for anim in base['animations'].values() for name in anim.get('bones', {})}
    for name in sorted(animated):
        assert name in valid, name
        if name != 'root':
            bones.setdefault(name, {'rotation': ZERO})
    for channels in bones.values():
        for channel, frames in channels.items():
            if isinstance(frames, list):
                continue
            assert tuple(frames) == TIMES
            # Collapse constant tracks, keeping every changing sample of R2.
            for p in frames.values():
                p[:] = [round(v, 4) or 0 for v in p]
            if all(p == frames['0.0'] for p in frames.values()):
                channels[channel] = frames['0.0']
    if entry and kind == 'geode_colossus':
        retain_support(bones, kind, rp)
    return clip


def retain_support(bones, kind, rp):
    # Match Geoda's pitch and leg lengths on slopes, without adding the walking pose.
    source = json.loads((rp/'animations'/f'{kind}_terrain.animation.json').read_text())
    terrain = next(iter(source['animations'].values()))['bones']
    for name, channels in terrain.items():
        base = bones.setdefault(name, {})
        assert not base.keys() & channels.keys()
        base.update(channels)


def expand_render_bounds(rp):
    # Root motion carries the hands and wing tips outside the usual render AABB.
    # Nothing here changes collision, hitboxes, geometry bones or texture coordinates.
    for kind, width, height, center in [('golden_owl',23,29,10.5),('gorilla',19,18,7)]:
        path = rp/'models/entity'/f'{kind}.geo.json'
        data = json.loads(path.read_text())
        desc = data['minecraft:geometry'][0]['description']
        desc.update(visible_bounds_width=width,visible_bounds_height=height,visible_bounds_offset=[0,center,0])
        save(path, data)


def particles(rp):
    # One small atlas, six silhouettes. Particle events are emitted by Player.spawnParticle.
    atlas = Image.new('RGBA', (96, 16))
    art = ImageDraw.Draw(atlas)
    sprites = [
        ('dust', 10, '#dfb078', 3.3, .12, [(1,7),(6,7),(7,4),(13,4),(13,7),(15,7),(15,12),(8,12),(8,14),(2,14)]),
        ('sand', 12, '#f3bc6b', 4.8, .095, [(2,7),(5,7),(5,4),(11,4),(11,8),(14,8),(14,11),(9,11),(9,13),(2,13)]),
        ('water', 12, '#8feceb', 4.6, .105, [(3,9),(6,9),(6,5),(8,5),(8,1),(10,1),(10,6),(12,6),(12,13),(3,13)]),
        ('snow', 12, '#ecfaff', 3.6, .095, [(2,7),(6,7),(6,3),(9,3),(9,7),(13,7),(13,9),(9,9),(9,13),(6,13),(6,9),(2,9)]),
        ('leaf', 7, '#aacc57', 3.8, .12, [(1,12),(4,12),(4,6),(7,6),(7,3),(15,3),(15,7),(12,7),(12,10),(9,10),(9,12)]),
        ('crystal', 6, '#8fffe4', 2.1, .14, [(2,10),(4,10),(4,6),(8,6),(8,2),(14,2),(14,9),(10,9),(10,13),(2,13)])]
    for index, (name, count, rgb, speed, size, shape) in enumerate(sprites):
        left = index*16
        art.polygon([(left+x, y) for x, y in shape], fill=rgb)
        art.rectangle((left+7,7,left+9,8),fill='#ffffff')
        components = {
            'emitter_lifetime_once': {'active_time': .05},
            'emitter_rate_instant': {'num_particles': count},
            'emitter_shape_point': {'direction': [0,1,0]},
            'particle_initial_speed': ['math.random(-2.55,2.55)', f'math.random({speed*.6:.2f},{speed})','math.random(-2.55,2.55)'],
            'particle_lifetime_expression': {'max_lifetime': '.48+.21*v.particle_random_2'},
            'particle_motion_dynamic': {'linear_acceleration': [0,-3 if name == 'crystal' else -12,0],'linear_drag_coefficient': .52},
            'particle_appearance_billboard': {'size': [f'{size}*(.68+.73*v.particle_random_1)']*2,
                'facing_camera_mode': 'lookat_xyz','uv': {'texture_width':96,'texture_height':16,'uv':[left,0],'uv_size':[16,16]}},
            'particle_appearance_tinting': {'color':[1,1,1,'math.clamp((1-v.particle_age/v.particle_lifetime)*3,0,1)']},
            'particle_initial_spin': {'rotation':'math.random(-55,55)','rotation_rate':'math.random(-180,180)'}}
        id_ = 'colossus_reveal_'+name
        effect = {'description': {'identifier':'warland_venue:'+id_, 'basic_render_parameters':{
            'material':'particles_blend','texture':'textures/particle/colossus_reveal'}},
            'components': {'minecraft:'+key:val for key,val in components.items()}}
        save(rp/'particles'/f'{id_}.json', {'format_version':'1.10.0','particle_effect':effect})
    atlas.save(rp/'textures/particle/colossus_reveal.png')


def bind_controllers(rp, clips):
    """The server applies a client-only property override on exactly one observer.
    A timed-out value must remain inert until a different value is received.
    Never freeze the base graph if clearing the private signal is interrupted.
    """
    controllers = {}
    for kind in KINDS:
        bp_file = rp.parent/'behavior_packs/entities'/f'{kind}.json'
        rp_file = rp/'entity'/f'{kind}.entity.json'
        bp, client = (json.loads(path.read_text()) for path in (bp_file, rp_file))
        actor = bp['minecraft:entity']['description']
        desc = client['minecraft:client_entity']['description']
        assert actor['identifier'] == desc['identifier']
        props = actor['properties']
        signal = "q.property('warland_venue:reveal')"
        if kind == 'astral_centipede':
            # Already at Bedrock's limit of 32. The server's rear slope is in
            # [-100,100] and the RP computes support from contact_0..27 alone.
            # Only viewer overrides may use the reserved tail of this range.
            slope = props['warland_venue:grade_rear']
            assert slope['range'] in ([-100, 100], [-100, 103]) and slope['client_sync']
            slope['range'] = [-100, 103]
            signal = "math.clamp(q.property('warland_venue:grade_rear') - 100, 0, 3)"
        else:
            props['warland_venue:reveal'] = {'type':'int', 'range':[0,3], 'default':0, 'client_sync':True}
        assert len(props) <= 32

        scripts = desc['scripts']
        controller = 'controller.animation.warland_venue.reveal_'+kind
        aliases = desc['animations']
        aliases['wv_reveal'] = controller
        modes = {0:'idle', 1:'entry', 2:'exit'}
        if kind == 'golden_owl':
            modes[3] = 'air'
        states = {}
        for mode, name in modes.items():
            state = {}
            if mode:
                clip = PREFIX+('exit_' if mode == 2 else 'entry_')+kind+('_air' if mode == 3 else '')
                assert clip in clips
                aliases['wv_'+name] = clip
                state['animations'] = ['wv_'+name]
            state['transitions'] = [{target:f'v.reveal_active == {value}'}
                                    for value,target in modes.items() if value != mode]
            states[name] = state
        controllers[controller] = {'initial_state':'idle', 'states':states}

        # The shared owl departure holds the final airborne sample until the
        # actor despawns. Private intros still expire quickly after a lost reset.
        timeout = '(v.reveal_raw == 2 ? 5.5 : 4.15)' if kind == 'golden_owl' else '4.15'
        for field, lines in [('initialize', [
                'v.reveal_last = 0;', 'v.reveal_since = 0;', 'v.reveal_active = 0;']),
                ('pre_animation', [
                f'v.reveal_raw = {signal};',
                'v.reveal_since = v.reveal_last == v.reveal_raw ? v.reveal_since : q.life_time;',
                'v.reveal_last = v.reveal_raw;',
                f'v.reveal_active = q.life_time - v.reveal_since < {timeout} ? v.reveal_raw : 0;'])]:
            scripts[field] = [s for s in scripts.get(field,[]) if not s.startswith('v.reveal_')]+lines
        if 3 not in modes:
            scripts['pre_animation'].append('v.reveal_active = v.reveal_active == 3 ? 0 : v.reveal_active;')
        normal = [a for a in scripts['animate'] if a != 'wv_reveal']
        normal = [a if isinstance(a,str) else next(iter(a)) for a in normal]
        assert normal in (['motion','terrain'], ['movement'])
        # Keep the selector alive during rest. It must observe the 0 transition
        # between successive viewings in order to start the next clip at t=0.
        scripts['animate'] = [{name:'v.reveal_active == 0'} for name in normal]+['wv_reveal']
        for path, data in ((bp_file,bp),(rp_file,client)):
            path.write_text(json.dumps(data,indent=2,ensure_ascii=False)+'\n')
    save(rp/'animation_controllers/colossus_reveal.json',
         {'format_version':'1.10.0','animation_controllers':controllers})


def build(source, rp):
    incoming = {}
    for name in ('terrestres', 'acuaticos', 'buho'):
        incoming.update(json.loads((source/f'{name}.json').read_text())['animations'])
    clips = {}
    for kind in KINDS:
        for action in ('entry_', 'exit_'):
            key = PREFIX+action+kind
            clips[key] = prepare(incoming[key], kind, action == 'entry_', rp)
            if action == 'entry_' and kind == 'golden_owl':
                clips[key+'_air'] = prepare(incoming[key], kind, True, rp, True)
    bind_controllers(rp, clips)
    expand_render_bounds(rp)
    save(rp/'animations/colossus_reveal.animation.json', {'format_version':'1.8.0','animations':clips})
    particles(rp)


if __name__ == '__main__':
    addon = Path(sys.argv[1]).resolve()
    build(addon.parent/'previews/entradas_colosos/revision_02', addon/'resource_packs')
