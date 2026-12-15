"""Convert the approved local Taller 03 .bbmodel files into articulated Bedrock assets."""
from pathlib import Path
import json,sys,shutil
ROOT=Path(__file__).resolve().parents[1]
BP=ROOT/'packs/behavior_packs/WARLAND_BP'
RP=ROOT/'packs/resource_packs/WARLAND_UmbralLoading_RP'
def write(path,data):
 path.parent.mkdir(parents=True,exist_ok=True)
 path.write_text(json.dumps(data,separators=(',',':'),ensure_ascii=False)+'\n',encoding='utf8',newline='\n')
def reflect(v):return [v[0],v[1],-v[2]]
def convert(folder,kind,name,width,height):
 model=json.loads((folder/'Modelos'/(name+'.bbmodel')).read_text(encoding='utf8'))
 key='eclipse_'+kind
 identifier='warland:'+key
 anim='animation.warland.'+key
 geo='geometry.warland.'+key
 groups={g['uuid']:g for g in model['groups']}
 elements={e['uuid']:e for e in model['elements']}
 bones=[dict(name="root",pivot=[0,0,0])]
 for node in model['outliner']:
  g=groups[node['uuid']]
  bone=dict(name=g['name'],parent='root',pivot=reflect(g['origin']),cubes=[])
  for uid in node['children']:
   e=elements[uid]
   lo,hi=e['from'],e['to']
   u,v,U,V=e['faces']['north']['uv']
   face=dict(uv=[u,v],uv_size=[U-u,V-v])
   cube=dict(origin=[lo[0],lo[1],-hi[2]],size=[round(b-a,5) for a,b in zip(lo,hi)],uv={d:face for d in ('north','east','west','south','up','down')})
   if any(e['rotation']):
    x,y,z=e['rotation']
    cube.update(pivot=reflect(e['origin']),rotation=[-x,-y,z])
   bone['cubes'].append(cube)
  bones.append(bone)
 assert sum(len(b.get('cubes',[])) for b in bones)==len(elements)
 geometry=dict(description=dict(identifier=geo,texture_width=128,texture_height=128,visible_bounds_width=5,visible_bounds_height=5,visible_bounds_offset=[0,1.5,0]),bones=bones)
 write(RP/'models/entity'/(key+'.geo.json'),{'format_version':'1.12.0','minecraft:geometry':[geometry]})
 controls={};props={}
 def state(n,limit,default=0):
  key='warland:'+n
  props[key]=dict(type='int',range=[0,limit],default=default,client_sync=True)
  return "q.property('"+key+"')"
 if kind=='rodillos':
  for i in range(3):
   a=state('roll'+str(i),4)
   controls['rodillo'+str(i)]={'rotation':[a+' * 72.0',0,0]}
  controls['palanca']={'rotation':[state('pull',1)+' * -65.0',0,0]}
 elif kind=='ruleta':
  controls['bola']={'rotation':[0,state('stop',11)+' * -30.0',0]}
 elif kind=='memoria':
  a=state('key',4,4)
  for j in range(4):controls['tecla'+str(j)]={'position':[0,a+' == '+str(j)+' ? 4.5 : 0.0',0]}
 else:controls['aguja']={'position':['('+state('needle',6,3)+' - 3.0) * 6.848',0,0]}
 assert set(controls)<={b['name'] for b in bones}
 write(RP/'animations'/(key+'.animation.json'),{'format_version':'1.8.0','animations':{anim:{'loop':True,'bones':controls}}})
 client=dict(identifier=identifier,materials={'default':'entity_alphatest'},textures={'default':'textures/entity/eclipse_taller'},geometry={'default':geo},animations={'display':anim},scripts={'animate':['display']},render_controllers=['controller.render.warland.eclipse_taller'])
 write(RP/'entity'/(key+'.entity.json'),{'format_version':'1.10.0','minecraft:client_entity':{'description':client}})
 desc=dict(identifier=identifier,is_spawnable=False,is_summonable=True,properties=props)
 comp={'type_family':{'family':['warland_eclipse','inanimate']},'collision_box':dict(width=width,height=height),'physics':{'has_gravity':False,'has_collision':True},'pushable':dict(is_pushable=False,is_pushable_by_piston=False),'knockback_resistance':{'value':1},'damage_sensor':{'triggers':[dict(cause='all',deals_damage='no')]},'persistent':{},'interact':{'interactions':[{'interact_text':'Jugar','on_interact':{'event':'warland:use','target':'self'}}]}}
 write(BP/'entities'/(key+'.json'),{'format_version':'1.26.0','minecraft:entity':{'description':desc,'components':{'minecraft:'+k:v for k,v in comp.items()},'events':{'warland:use':{}}}})
 print(kind,len(elements))
if __name__=='__main__':
 folder=Path(sys.argv[1])
 for row in [('rodillos','rodillos',2.1,3.42),('ruleta','ruleta',2.9,1.45),('memoria','memoria',2.75,2.8),('reflejos','pulso',3.2,2.78)]:convert(folder,*row)
 tex=RP/'textures/entity/eclipse_taller.png'
 tex.parent.mkdir(exist_ok=True,parents=True)
 shutil.copyfile(folder/'atlas.png',tex)
 write(RP/'render_controllers/eclipse_taller.json',{'format_version':'1.8.0','render_controllers':{'controller.render.warland.eclipse_taller':{'geometry':'Geometry.default','materials':[{'*':'Material.default'}],'textures':['Texture.default']}}})
