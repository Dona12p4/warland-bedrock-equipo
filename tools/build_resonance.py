from pathlib import Path
import json
R=Path(__file__).resolve().parents[1]/'packs'
BP=R/'behavior_packs/WARLAND_Lobby_BP'
RP=R/'resource_packs/WARLAND_Lobby_RP'
def write(p,v,small=False):
 p.parent.mkdir(parents=True,exist_ok=True)
 p.write_text(json.dumps(v,ensure_ascii=False,**({'separators':(',',':')} if small else {'indent':2}))+'\n',encoding='utf8')
def update(rel,section,extra,small=True):
 p=RP/rel
 v=json.loads(p.read_text())
 (v if not section else v[section]).update(extra)
 write(p,v,small)
# Recipe UI is generated from the same shaped recipes Bedrock uses.
def recipe(name,pattern,values):
 ident='warland:'+name
 key={c:{'item':item if ':' in item else 'minecraft:'+item} for c,item in values.items()}
 write(BP/'recipes'/f'{name}.json',{'format_version':'1.20.10','minecraft:recipe_shaped':{'description':{'identifier':ident},'tags':['crafting_table'],'pattern':pattern,'key':key,'unlock':[key[next(iter(key))]],'result':{'item':ident,'count':1}}})
def craft():
 recipe('alarma',['III','CSC','IRI'],dict(S='sculk_shrieker',I='iron_ingot',C='copper_ingot',R='redstone'))
 recipe('espada_espectral_prueba',[' E ','MAM',' B '],dict(E='echo_shard',M='phantom_membrane',A='amethyst_shard',B='bone'))
 recipe('vision_umbral',[' C ','ASA',' R '],dict(S='sculk_sensor',C='copper_ingot',A='amethyst_shard',R='redstone'))
 recipe('brujula_umbral_prueba',[' A ','ECE',' A '],dict(C='compass',E='ender_pearl',A='amethyst_shard'))
 recipe('claridad_umbral_i',[' A ','GFG','   '],dict(A='amethyst_shard',G='glowstone_dust',F='glass_bottle'))
 recipe('claridad_umbral',[' E ','GPG','   '],dict(P='warland:claridad_umbral_i',G='golden_carrot',E='ender_pearl'))
def build():
 craft()
 cubes=[]
 def part(x,y,z,w,h,d,t):
  cubes.append({'origin':[x,y,z],'size':[w,h,d],'uv':{face:{'uv':[0,0],'uv_size':[16,16],'material_instance':t}for face in ('north','south','west','east','up','down')}})
 part(-7,0,-6,14,2,12,'base')
 part(-5,2,-4,10,2,8,'dark')
 for x in [-6,4]:
  for z in [-5,3]:part(x,2,z,2,1,2,'steel')
 part(-4,4,-4,8,7,8,'motor')
 part(-6,4,-6,12,2,12,'paint')
 part(-5,6,-5,10,5,10,'vent')
 for sign in [-1,1]:
  for v in [-5,-2,1,4]:
   part(v,6,-6 if sign<0 else 5,1,5,1,'paint')
   part(-6 if sign<0 else 5,6,v,1,5,1,'paint')
 part(-6,8,-6,12,1,12,'dark')
 part(-7,11,-7,14,2,14,'paint')
 part(-6,13,-6,12,1,12,'cap')
 part(-3,14,-3,6,1,6,'dark')
 part(-2,15,-2,4,1,4,'led')
 for x in [-5,4]:
  for z in [-5,4]:part(x,14,z,1,1,1,'steel')
 geo='geometry.warland.alarma'
 write(RP/'models/blocks/alarma.geo.json',{'format_version':'1.21.0','minecraft:geometry':[{'description':{'identifier':geo,'texture_width':16,'texture_height':16,'visible_bounds_width':2,'visible_bounds_height':2,'visible_bounds_offset':[0,.5,0]},'bones':[{'name':'motor','pivot':[0,0,0],'cubes':cubes}]}]})
 colors=['base','dark','steel','motor','paint','vent','cap','led','lit','ember']
 update('textures/terrain_texture.json','texture_data',{'wl_siren_'+k:{'textures':'textures/blocks/wl_siren_'+k} for k in colors})
 update('blocks.json',None,{'warland:alarma':{'sound':'metal'}})
 def materials(on):
  return {k:{'texture':'wl_siren_'+({'*':'base','vent':'ember','led':'lit'} if on else {'*':'base'}).get(k,k),'render_method':'opaque',**({'face_dimming':False,'ambient_occlusion':False} if on and k in ['vent','led'] else {})}for k in ['*']+colors[:8]}
 block={'description':{'identifier':'warland:alarma','menu_category':{'category':'items'},'states':{'warland:activa':[False,True]}},
 'components':{'minecraft:display_name':'Alarma de resonancia','minecraft:geometry':geo,'minecraft:material_instances':materials(False),'minecraft:light_dampening':0,'minecraft:collision_box':{'origin':[-7,0,-7],'size':[14,14,14]},'minecraft:selection_box':{'origin':[-7,0,-7],'size':[14,16,14]},'minecraft:destructible_by_mining':{'seconds_to_destroy':1.5},'minecraft:destructible_by_explosion':{'explosion_resistance':6},'minecraft:loot':'loot_tables/blocks/alarma.json','minecraft:redstone_consumer':{'min_power':0,'propagates_power':False},'warland:sirena':{}},
 'permutations':[{'condition':"q.block_state('warland:activa') == true",'components':{'minecraft:material_instances':materials(True),'minecraft:light_emission':9,'warland:sirena':{},'warland:sirena_activa':{},'minecraft:tick':{'interval_range':[4,4],'looping':True}}}]}
 write(BP/'blocks/alarma.json',{'format_version':'1.26.0','minecraft:block':block})
 write(BP/'loot_tables/blocks/alarma.json',{'pools':[{'rolls':1,'entries':[{'type':'item','name':'warland:alarma','weight':1}]}]})
 sounds={'warland.sirena.'+k:{'category':'block','max_distance':44,'sounds':[{'name':'sounds/sirena/'+k,'volume':.88}]}for k in ['arranque','motor']}
 sounds['warland.sirena.motor'].update(max_distance=192)
 sounds['warland.sirena.motor']['sounds'][0]['is3D']=False
 for name in ['pasar','pulsar']:
  sounds['warland.libro.'+name]={'category':'ui','sounds':[{'name':'sounds/sirena/'+name,'is3D':False}]}
 update('sounds/sound_definitions.json','sound_definitions',sounds,False)
if __name__=='__main__':build()
