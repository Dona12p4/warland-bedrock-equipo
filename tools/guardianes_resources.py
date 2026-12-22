"""Importa los seis cortes aprobados por criatura desde el estudio Guardianes 1.2."""
import copy, json, shutil, subprocess, sys
from pathlib import Path
root=Path(__file__).resolve().parents[1]
bp=root/'packs/behavior_packs/WARLAND_Dark_BP'
rp=root/'packs/resource_packs/WARLAND_Dark_RP'
study=Path(sys.argv[1])
art=study/'Laboratorio/Guardianes_RP'
def read(f):return json.loads(f.read_text(encoding='utf-8-sig'))
def write(f,data,compact=False):
 f.parent.mkdir(exist_ok=True,parents=True)
 f.write_text(json.dumps(data,ensure_ascii=False,**({'separators':(',',':')} if compact else {'indent':2}))+'\n',encoding='utf-8')
def copyfile(rel):
 (rp/rel).parent.mkdir(exist_ok=True,parents=True)
 shutil.copyfile(art/rel,rp/rel)
def names(v):
 return json.loads(json.dumps(v).replace('wl_estudio','warland_guardian'))
copyfile('textures/particle/guardianes.png')
for p in (art/'particles').glob('*.json'):
 write(rp/'particles'/('guardian_'+p.name),names(read(p)))
write(rp/'render_controllers/guardianes.render_controllers.json',names(read(art/'render_controllers/guardianes.render_controllers.json')))
audio=read(rp/'sounds/sound_definitions.json')
cuts=[0,3.4,7,11.7,16.4,19,22]
labels={'astado':'El Astado','quebramareas':'Quebramareas','oleaje_guardian':'Oleaje'}
for key,title in labels.items():
 fx=key=='oleaje_guardian'
 ray=key!='astado'
 name='quebramareas' if ray else 'astado'
 visual=read(art/f'entity/{name}.entity.json')
 desc=visual['minecraft:client_entity']['description']
 desc['identifier']='warland:'+key
 desc.pop('spawn_egg',None)
 desc['geometry']['default']='geometry.wl_estudio.'+key
 geo=read(art/f'models/entity/{name}.geo.json')
 model=geo['minecraft:geometry'][0]
 model['description']['identifier']=desc['geometry']['default']
 bones=model['bones']
 # Cuerpo y blanco de la mantarraya viajan juntos. El oleaje se queda en el suelo.
 inside=set(['ancla'])
 for _ in range(len(bones)):
  for b in bones:
   if b.get('parent') in inside:inside.add(b['name'])
 if ray:model['bones']=[b for b in bones if (b['name'] in inside)!=fx]
 allowed=set(b['name'] for b in model['bones'])
 write(rp/f'models/entity/{key}.geo.json',names(geo),True)
 if not fx:copyfile(f'textures/entity/guardianes/{name}.png')
 bpactor=read(bp/'entities/regente.json')
 ent=bpactor['minecraft:entity']
 ent['description'].update(identifier=desc['identifier'],is_spawnable=False)
 props={'warland:gesto':dict(type='int',range=[0,8],default=0,client_sync=True)}
 if not ray:props['warland:altar']=dict(type='int',range=[0,2],default=0,client_sync=True)
 ent['description']['properties']=props
 comp=ent['components']
 comp['minecraft:type_family']['family']=[key,'guardian_fx'] if fx else [key,'guardian_gruta','mob','monster']
 comp['minecraft:collision_box']=dict(width=0 if fx else 2.8 if ray else 2.4,height=0 if fx else 1.35 if ray else 2.8)
 comp['minecraft:health']=dict(value=200 if ray else 180,max=200 if ray else 180)
 comp['minecraft:fire_immune']={}
 comp['minecraft:breathable']={'total_supply':15,'suffocate_time':0,'breathes_water':True,'breathes_air':True}
 if fx:
  ent.pop('events');ent.pop('component_groups')
  comp['minecraft:damage_sensor']={'triggers':[{'cause':'all','deals_damage':'no'}]}
 else:ent['component_groups']['warland:alerta']['minecraft:boss'].update(name=title,hud_range=24)
 write(bp/f'entities/{key}.json',bpactor)
 original=next(iter(read(art/f'animations/{name}.animation.json')['animations'].values()))
 stages=list(read(study/f'Clips/{name}.animation.json')['animations'].items())
 animations={}; desc['animations']={};desc['sound_effects']={}
 desc['scripts']['animate']=[]
 def add(alias,clip,condition):
  identifier='animation.wl_estudio.'+key+'.'+alias
  animations[identifier]=clip;desc['animations'][alias]=identifier
  desc['scripts']['animate'].append({alias:condition})
 def snapshot(data,last=False):
  return {b:{k:(v[(max if last else min)(v,key=float)] if isinstance(v,dict) else v) for k,v in tracks.items()} for b,tracks in data.items()}
 for i,(id_,clip) in enumerate(stages):
  alias=id_.split('.')[-1]
  cut=cuts[i]
  clip['loop']='hold_on_last_frame'
  clip['bones']={b:t for b,t in clip['bones'].items() if b in allowed}
  if ray and not fx:clip['bones']['ancla']['position']=[0,9.6,0]
  if not ray or fx:
   entries={str(round(float(k)-cut,4)):v for k,v in original.get('particle_effects',{}).items() if cut<=float(k)<cuts[i+1]}
   if entries and (not ray or fx):clip['particle_effects']=entries
  if not fx:
   sound='warland.guardian.'+key+'.'+alias
   dest='sounds/guardianes/'+key+'_'+alias
   path=rp/(dest+'.ogg');path.parent.mkdir(exist_ok=True,parents=True)
   subprocess.run(['ffmpeg','-loglevel','error','-nostdin','-y','-ss',str(cut),'-i',str(art/f'sounds/guardianes/{name}.ogg'),'-t',str(clip['animation_length']),'-af',f'afade=t=in:d=0.008,afade=t=out:st={clip["animation_length"]-.018}:d=0.018','-ac','1','-c:a','libvorbis','-q:a','4',str(path)],check=True)
   audio['sound_definitions'][sound]={'category':'hostile','max_distance':24,'sounds':[{'name':dest,'volume':.82}]}
   desc['sound_effects'][alias]=sound;clip['sound_effects']={'0.0':{'effect':alias}}
  if i==0:
   asleep=snapshot(clip['bones'])
   if not ray:
    for n,b in enumerate(['ofrenda_310','ofrenda_321']):
     asleep[b]['scale']=[f"q.property('warland:altar') == {n+1} ? {v*.45} : {v}" for v in asleep[b]['scale']]
   add('sueno',{'loop':True,'animation_length':1,'bones':asleep},"q.property('warland:gesto') == 0")
  if i==1:add('alerta',{'loop':True,'animation_length':1,'bones':snapshot(clip['bones'],True)},"q.property('warland:gesto') == 7")
  add(alias,clip,"q.property('warland:gesto') == "+str(i+1))
  if i==3 and fx:
   desc['particle_effects']['cruce']='wl_estudio:cruce'
   crossed=copy.deepcopy(clip);crossed['particle_effects']['1.7'][0]['effect']='cruce'
  else:crossed=clip
  if i==3 and ray:
   crossed=copy.deepcopy(crossed)
   # Frenar solo la preparación. 2.25 s hasta la ola, sin alterar su velocidad.
   def rekey(t):
    t=float(t)
    return str(round(t if t<=.2 else t+.55*min(1,(t-.2)/1.5),6))
   for bone in crossed['bones'].values():
    for field,track in bone.items():
     if isinstance(track,dict):bone[field]={rekey(t):v for t,v in track.items()}
   crossed['animation_length']=5.25
   if fx:crossed['particle_effects']={'2.25':crossed['particle_effects']['1.7']}
   else:crossed['sound_effects']={'0.55':{'effect':alias}}
   add('cruce',crossed,"q.property('warland:gesto') == 8")
 if fx:desc.pop('sound_effects')
 if ray and not fx:desc.pop('particle_effects')
 write(rp/f'entity/{key}.entity.json',names(visual))
 write(rp/f'animations/guardian_{key}.animation.json',names({'format_version':'1.8.0','animations':animations}),True)
write(rp/'sounds/sound_definitions.json',audio)
for path in (rp/'texts').glob('*.lang'):
 text=path.read_text(encoding='utf-8').rstrip()+'\n'
 for key,title in labels.items():
  line='entity.warland:'+key+'.name='+title
  if line not in text:text+=line+'\n'
 path.write_text(text,encoding='utf-8')
atlas=read(rp/'textures/item_texture.json')
for k,title in [('corona_resina','Corona de resina'),('perla_tormenta','Perla de tormenta')]:
 item=read(bp/'items/fulgor_crudo.json')
 v=item['minecraft:item'];v['description']['identifier']='warland:'+k
 t=v['components'];t['minecraft:display_name']['value']=title;t['minecraft:max_stack_size']=1
 t['minecraft:icon']['textures']['default']='wl_'+k
 t['minecraft:use_modifiers']={'use_duration':.1,'movement_modifier':1}
 t['minecraft:interact_button']=True
 atlas['texture_data']['wl_'+k]={'textures':'textures/items/wl_'+k}
 write(bp/f'items/{k}.json',item)
write(rp/'textures/item_texture.json',atlas)

from guardian_motion import apply as apply_motion
apply_motion(rp)
