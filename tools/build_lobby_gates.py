"""Original repeating pixel waves for the four threshold blocks."""
from pathlib import Path
import math as m
import json
from PIL import Image
packs=Path(__file__).resolve().parents[1]/'packs'
bp=packs/'behavior_packs/WARLAND_Lobby_BP'
rp=packs/'resource_packs/WARLAND_Lobby_RP'
def write(path,obj):
    path.parent.mkdir(parents=True,exist_ok=True)
    path.write_text(json.dumps(obj,ensure_ascii=False,separators=(',',':'))+'\n',encoding='utf8')
def read(path):return json.loads(path.read_text(encoding='utf8'))
palette={
 'tienda':('Dorada',(158,64,3),(255,178,35),(255,245,171)),
 'juegos':('Violeta',(51,14,125),(158,65,239),(255,195,255)),
 'mundo':('Verde',(0,75,50),(26,195,114),(204,255,153)),
 'reserva':('Azul',(6,43,132),(26,142,240),(177,245,255))}

terrain=read(rp/'textures/terrain_texture.json')
blocks=read(rp/'blocks.json')
flips=[]
for key,(name,low,mid,hi) in palette.items():
    ident='warland:umbral_lobby_'+key
    atlas='wl_gate_'+key
    texture='textures/blocks/'+atlas
    # Periodic, counter-rotating vortices. No vanilla artwork is bundled.
    sheet=Image.new('RGBA',(16,16*32))
    for frame in range(32):
        t=m.tau*frame/32
        for i in range(16):
            for j in range(16):
                k=0.
                for u,v,sign in [(0.,0.,1),(.5,.5,-1)]:
                    x=((i+.5)/16-u+.5)%1-.5
                    y=((j+.5)/16-v+.5)%1-.5
                    r=m.hypot(x,y)
                    if r<.5:
                        a=m.atan2(y,x)*2+sign*(r*14-t)
                        k+=(.5+.5*m.sin(a+m.sin(t+8*r)))*(1-2*r)**.65
                v=min(1,round((.18+k+.055*m.sin(5*i+3*j+t))*7)/7)
                base,tip,u=(low,mid,v*1.6) if v<=.625 else (mid,hi,(v-.625)/.375)
                sheet.putpixel((i,j+16*frame),tuple(round(a+(b-a)*u) for a,b in zip(base,tip))+(int(130+v*78),))
    sheet.save(rp/(texture+'.png'))
    # A separate, coarse, full-screen field at eye contact. Its alpha leaves
    # both the world and the crosshair legible, even at full charge.
    # JSON UI advances across the row, unlike the terrain flipbook.
    overlay=Image.new('RGBA',(48*32,32))
    for f in range(32):
        for j in range(32):
            for i in range(48):
                x=(i-23.5)/24;y=(j-15.5)/16
                r=m.hypot(x,y);a=m.atan2(y,x)
                v=.5+.5*m.cos(17*r-2*a-f*m.tau/32+1.8*m.sin(4*x+2*y+f*m.tau/32))
                color=tuple(round(c+(b-c)*v) for c,b in zip(low,mid))
                overlay.putpixel((48*f+i,j),color+(min(198,int(32+82*r+52*v)),))
    overlay.save(rp/('textures/blocks/'+atlas+'_veil.png'))
    axis='z' if key in ('tienda','mundo') else 'x'
    terrain['texture_data'][atlas]={'textures':texture}
    flips.append(dict(flipbook_texture=texture,atlas_tile=atlas,ticks_per_frame=2,blend_frames=True))
    blocks[ident]={'sound':'glass'}
    write(bp/'blocks/gates'/(key+'.json'),{'format_version':'1.26.0','minecraft:block':{'description':{'identifier':ident},'components':{
      'minecraft:display_name':'Puerta '+name.lower(),'minecraft:geometry':'geometry.warland.portal_'+axis,
      'minecraft:material_instances':{'*':dict(texture=atlas,render_method='blend',ambient_occlusion=False,face_dimming=False)},
      'minecraft:light_emission':11,'minecraft:light_dampening':0,'minecraft:collision_box':False,'minecraft:selection_box':False,
      'minecraft:destructible_by_mining':False,'minecraft:destructible_by_explosion':False,'minecraft:movable':{'movement_type':'immovable'}}}})
    write(rp/'particles'/('gate_'+key+'.json'),{'format_version':'1.10.0','particle_effect':{'description':{
      'identifier':'warland:gate_'+key,'basic_render_parameters':dict(material='particles_blend',texture='textures/particle/lobby_light')},'components':{
      'minecraft:emitter_lifetime_once':{'active_time':.1},
      'minecraft:emitter_rate_instant':{'num_particles':6},
      'minecraft:emitter_shape_sphere':{'radius':.75,'direction':['math.random(-.4,.4)',1,'math.random(-.4,.4)']},
      'minecraft:particle_lifetime_expression':{'max_lifetime':'math.random(.8,1.65)'},
      'minecraft:particle_initial_speed':'math.random(.45,1.5)',
      'minecraft:particle_motion_dynamic':{'linear_drag_coefficient':.45},
      'minecraft:particle_appearance_billboard':{'size':[.065,.065],'facing_camera_mode':'rotate_xyz','uv':{'texture_width':16,'texture_height':16,'uv':[0,0],'uv_size':[16,16]}},
      'minecraft:particle_appearance_tinting':{'color':[round(c/255,3) for c in mid]+['1-variable.particle_age/variable.particle_lifetime']}
    }}})
write(rp/'textures/terrain_texture.json',terrain)
write(rp/'textures/flipbook_textures.json',flips)
write(rp/'blocks.json',blocks)
def portal(axis):
    front,back=('north','south') if axis=='z' else ('east','west')
    return {'description':{'identifier':'geometry.warland.portal_'+axis,'texture_width':16,'texture_height':16},
        'bones':[{'name':'surface','pivot':[0,8,0],'cubes':[{
        'origin':[-8,0,-2] if axis=='z' else [-2,0,-8],
        'size':[16,16,4] if axis=='z' else [4,16,16],
        'uv':{k:{'uv':[0,0],'uv_size':[16,16]} for k in [front,back]}}]}]}
write(rp/'models/blocks/portal.geo.json',{'format_version':'1.12.0','minecraft:geometry':[portal('x'),portal('z')]})
hud=rp.parent/'WARLAND_UmbralLoading_RP/ui/hud_screen.json'
ui=read(hud)
ui['wl_gate_frames']=dict(anim_type='flip_book',initial_uv=[0,0],frame_count=32,frame_step=48,fps=16,next='@hud.wl_gate_frames')
hudrows=ui['root_panel']['modifications'][0]['value']
hudrows[:]=[r for r in hudrows if not next(iter(r)).startswith('wl_gate_')]
for key in palette:
    for level,alpha in enumerate([.48,.76,1.]):
        tag='WL_GATE|'+key+str(level)
        hudrows.append({'wl_gate_'+key+str(level):dict(type='image',texture='textures/blocks/wl_gate_'+key+'_veil',
            # Default ratio fits the whole atlas instead of one frame to the
            # screen. Stretch the sampled frame to the viewport instead.
            layer=1,size=['100%','100%'],keep_ratio=False,alpha=alpha,bilinear=False,uv='@hud.wl_gate_frames',uv_size=[48,32],
            bindings=[dict(binding_name='#hud_title_text_string'),dict(binding_type='view',source_property_name="(#hud_title_text_string = '"+tag+"')",target_property_name='#visible')])})
# The gate packet is never printed as a title.
def mask(node):
    if isinstance(node,list):
        for v in node:mask(v)
    if isinstance(node,dict):
        for k,v in node.items():
            if k=='source_property_name' and 'WL_HEART|F' in v and 'WL_ARRIVAL|SCENE' in v and 'WL_GATE|' not in v:
                node[k]=v.replace("(#hud_title_text_string - 'WL_PAST|FILM')","((#hud_title_text_string - 'WL_GATE|') - 'WL_PAST|FILM')")
            else:mask(v)
mask(ui)
hud.write_text(json.dumps(ui,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
