"""Historical 0.8.6 SOURCE migration, never a world. Do not reapply after 0.8.8.
The current client playback fix lives in the source RP and supersedes this clock.
"""
from pathlib import Path
import copy, json, re

ROOT=Path(__file__).resolve().parents[1]
RP=ROOT/'packs/resource_packs/WARLAND_UmbralLoading_RP'
BP=ROOT/'packs/behavior_packs/WARLAND_BP'
def read(p): return json.loads(p.read_text(encoding='utf-8-sig'))
def write(p,v): p.write_text(json.dumps(v,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')

def build():
    if 'colossusVideoFrame' not in (BP/'scripts/past.js').read_text(encoding='utf-8'):
        raise RuntimeError('Native motion is already integrated; do not reapply this migration.')
    source=read(ROOT/'assets/colossus-motion/approved.animation.json')
    clip=copy.deepcopy(next(iter(source['animations'].values())))
    # Render visibility hides every cube without collapsing the particle locators.
    clip['bones'].pop('root')
    clip['anim_time_update']='variable.wl_colossus_time'
    doc=read(RP/'animations/pasado_coloso.animation.json')
    old=doc['animations']['animation.warland.pasado.performance']
    clip['particle_effects']=copy.deepcopy(old.get('particle_effects',{}))
    names=['head','torso','left_shoulder','right_shoulder','left_forearm','right_forearm','left_thigh','right_thigh','left_calf','right_calf']
    geometry=read(RP/'models/entity/pasado_coloso.geo.json')
    for bone in geometry['minecraft:geometry'][0]['bones']:
        if bone['name'] in names:
            bone.setdefault('locators',{})['departure_'+bone['name']]=bone['pivot']
    clip['particle_effects']['14.533333333']=[{'effect':'departure','locator':'departure_'+name,'bind_to_actor':False} for name in names]
    doc['animations']['animation.warland.pasado.performance']=clip
    write(RP/'animations/pasado_coloso.animation.json',doc)
    write(RP/'models/entity/pasado_coloso.geo.json',geometry)
    client=read(RP/'entity/pasado_coloso.entity.json');desc=client['minecraft:client_entity']['description']
    desc['particle_effects']['departure']='warland:past_departure_piece'
    desc['scripts']['initialize']=['variable.wl_colossus_time = 0.0;']
    # Interpolate on rendered frames between authoritative 20 Hz samples. Bound
    # extrapolation to one tick, including packet stalls and backgrounding.
    desc['scripts']['pre_animation']=["variable.wl_colossus_time = query.property('warland:performance') ? math.clamp(variable.wl_colossus_time + query.delta_time, query.property('warland:performance_time'), math.min(18.933333333, query.property('warland:performance_time') + 0.05)) : 0.0;"]
    write(RP/'entity/pasado_coloso.entity.json',client)
    controller=read(RP/'animation_controllers/pasado_coloso.json')
    for state in controller['animation_controllers']['controller.animation.warland.pasado.scene']['states'].values():state['blend_transition']=0
    write(RP/'animation_controllers/pasado_coloso.json',controller)
    render=read(RP/'render_controllers/pasado_coloso.json')
    render['render_controllers']['controller.render.warland.pasado_coloso']['part_visibility']=[{'*':"!query.property('warland:performance') || variable.wl_colossus_time < 14.533333333"}]
    write(RP/'render_controllers/pasado_coloso.json',render)
    departure=read(RP/'particles/past_departure.json')
    departure['particle_effect']['description']['identifier']='warland:past_departure_piece'
    c=departure['particle_effect']['components'];c['minecraft:emitter_rate_instant']['num_particles']=50
    c['minecraft:emitter_shape_box']['half_dimensions']=[.5,.65,.4]
    c['minecraft:particle_appearance_tinting']['color']=[.56,.28,.74,'0.32 * (1 - variable.particle_age / variable.particle_lifetime)']
    write(RP/'particles/past_departure_piece.json',departure)
    # The 0.8.3 frame player is superseded, keeping the independent shore fixes.
    p=BP/'scripts/past.js';s=p.read_text(encoding='utf-8')
    s=s.replace("import {COLOSSUS_VIDEO,colossusVideoFrame} from './colossus-video.js';\n",'')
    s=s.replace('ACTOR_VANISH,','ACTOR_VANISH,ACTOR_DESPAWN,')
    start=s.index('    const p=viewer.p,recorded=colossusVideoFrame(')
    end=s.index('    if(cut)p.camera.setFov',start)
    s=s[:start]+'    const p=viewer.p;\n'+s[end:]
    s=s.replace('recordedFrames:[...film.viewers.values()].map(v=>({name:v.p.name,index:v.videoFrame??null})),',"presentation:'native',")
    s=s.replace("if(t>=ACTOR_VANISH&&actor?.isValid){const at=actor.location;actor.remove();actor=null;try{dimension().spawnParticle('warland:past_departure',{...at,y:at.y+4})}catch{}}", "// Client visibility and departure particles share the animation clock. Keep\n   // the hidden actor briefly so packet delivery cannot cut off its last pose.\n   if(t>=ACTOR_DESPAWN&&actor?.isValid){actor.remove();actor=null}")
    p.write_text(s,encoding='utf-8')
    policy=BP/'scripts/past-policy.js';s=policy.read_text(encoding='utf-8')
    s=s.replace('ACTOR_START=44+19/30','ACTOR_START=1337/30')
    s=s.replace('ACTOR_VANISH=ACTOR_START+14.4+4/30;','ACTOR_VANISH=ACTOR_START+14.4+4/30,ACTOR_DESPAWN=ACTOR_VANISH+1;')
    s=s.replace('a:[367.7,69.5,-764.5],b:[367.4,69.4,-764.7],f:[361.7,67.5,-770.6],fov:58','a:[365.25,70.4,-766.6],b:[365,70.3,-767],f:[361.7,69.6,-774],fov:55')
    policy.write_text(s,encoding='utf-8')
    hud=read(RP/'ui/hud_screen.json')
    for mod in hud['root_panel']['modifications']:
        if isinstance(mod.get('value'),list):mod['value']=[x for x in mod['value'] if 'warland_recorded_colossus' not in x]
    hud['root_panel']['modifications']=[x for x in hud['root_panel']['modifications'] if x.get('value')!=[]]
    write(RP/'ui/hud_screen.json',hud)
    legacy=RP/'textures/ui/colossus_video'
    for file in legacy.glob('f[0-9][0-9][0-9].png'):file.unlink()
    if legacy.exists():legacy.rmdir()
    (BP/'scripts/colossus-video.js').unlink()
    for folder,version,kind in [(BP,[0,6,32],'behavior'),(RP,[1,1,27],'resource')]:
        m=read(folder/'manifest.json');m['header']['version']=version
        for module in m['modules']:module['version']=version
        write(folder/'manifest.json',m)
        refs=read(ROOT/f'pack-order/world_{kind}_packs.json')
        for ref in refs:
            if ref['pack_id']==m['header']['uuid']:ref['version']=version
        write(ROOT/f'pack-order/world_{kind}_packs.json',refs)
    buildfile=ROOT/'tools/build_unified.py';s=buildfile.read_text(encoding='utf-8');s=re.sub(r'VERSION=\[0,8,[345]\]','VERSION=[0,8,6]',s);buildfile.write_text(s,encoding='utf-8')

if __name__=='__main__':build()
