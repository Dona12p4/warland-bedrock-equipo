"""Build study files from the approved, read-only R1 model. Distances in texels."""
import json
import math
import uuid
from pathlib import Path

OUT=Path(__file__).resolve().parent
base=json.loads((OUT.parent/'revision_01/crustaceo.bbmodel').read_text())
def ident(s):return str(uuid.uuid5(uuid.NAMESPACE_URL,'warland/costa/r2/'+s))
def ease(x):
 x=max(0,min(1,x));return x*x*(3-2*x)
def cv(t,keys):
 for (a,u),(b,v) in zip(keys,keys[1:]):
  if t<=b:return u+(v-u)*ease((t-a)/(b-a))
 return keys[-1][1]
def dcos(a):return math.cos(math.radians(a))
def dsin(a):return math.sin(math.radians(a))
def animate(model,name,n,fn):
 groups={g['name']:g['uuid'] for g in model['groups']};dest={}
 frames=[fn(i/24) for i in range(n+1)]
 for bone,channel in frames[0]:
  values=[tuple(round(v,5) for v in pose[bone,channel]) for pose in frames]
  if len(set(values))==1 and values[0]==((1,1,1) if channel=='scale' else (0,0,0)):continue
  keys=dest.setdefault(groups[bone],{'type':'bone','name':bone,'keyframes':[]})['keyframes']
  for i,v in enumerate(values):
   if 0<i<n and values[i-1]==v==values[i+1]:continue
   keys.append(dict(channel=channel,time=round(i/24,7),interpolation='linear',uuid=ident(f'{name}/{bone}/{channel}/{i}'),data_points=[dict(zip('xyz',map(str,v)))]))
 model['animations'].append(dict(name='animation.'+model['model_identifier']+'.'+name,uuid=ident(name),length=n/24,loop='once',snapping=24,animators=dest))
def dump(name,value):(OUT/name).write_text(json.dumps(value,separators=(',',':')))

# Give the two existing mouthparts independent pivots; their cubes and UVs stay unchanged.
body=next(g for g in base['groups'] if g['name']=='torax')
def node(nodes,key):
 for n in nodes:
  if isinstance(n,dict):
   if n['uuid']==key:return n
   sub=node(n['children'],key)
   if sub:return sub
body_node=node(base['outliner'],body['uuid'])
for s in (-1,1):
 e=next(e for e in base['elements'] if e['name']==f'torax_palpo{s}');name='palpo_'+str(s)
 base['groups'].append(dict(name=name,uuid=ident(name),origin=[s*2.1,16.8,-14.3],rotation=[0,0,0],visibility=True,export=True))
 body_node['children'].remove(e['uuid']);body_node['children'].append(dict(uuid=ident(name),isOpen=False,children=[e['uuid']]))
def leg_angles(x,y):
 r=max(4.1,min(29.9,math.hypot(x,y)))
 a=math.atan2(y,x)+math.acos(max(-1,min(1,(169+r*r-289)/(26*r))))
 b=math.atan2(y-13*math.sin(a),x-13*math.cos(a))
 return math.degrees(a),math.degrees(b-a)
def run_offset(t):
 # Acceleration, constant travel and a short deceleration. No pause between strides.
 start,accelerate,cruise,brake=1.48,.30,1.00,.48
 u=max(0,t-start);v=78
 if u<accelerate:return .5*v*u*u/accelerate
 u-=accelerate;first=v*accelerate/2
 if u<cruise:return first+v*u
 u=min(brake,u-cruise)
 return first+v*cruise+v*(u-.5*u*u/brake)
def crab_motion(t,charge):
 if charge:
  dx=run_offset(t);yaw=cv(t,[(0,-34),(.56,0),(3.65,0),(4.3,-6)])
  level=cv(t,[(0,0),(.46,-1.8),(1.47,-3.4),(1.8,-1.5),(2.82,-1.5),(3.15,-3.2),(3.7,0)])
  roll=cv(t,[(0,0),(.56,-2),(1.48,-5),(1.85,3),(2.82,3),(3.20,-6),(4.15,0)])
  pitch=0;frame=dx/17
 else:
  dx=0;yaw=0;roll=0;frame=0
  level=cv(t,[(0,0),(.58,-1.65),(1.18,.8),(1.68,.75),(1.82,-1.4),(2.62,-.9),(3.7,0)])
  pitch=cv(t,[(0,0),(.44,1),(1.22,13),(1.56,12),(1.79,-3),(2.07,-1),(2.64,-3),(3.6,0)])
 ch={('raiz','position'):[dx,level,0],('raiz','rotation'):[0,yaw,0],('torax','rotation'):[pitch,0,roll]}
 for s in (-1,1):
  for i,spread in enumerate((19.5,22.6,23.5,20)):
   hx=s*(14.4+[0,1.4,1,.1][i]);hz=-8.3+i*5.4+[-5.1,-1.5,2.5,6.6][i]
   delta=lift=0
   if charge:
    phase=(frame+((i+(s==1))%2)*.5)%1
    active=ease((t-1.43)/.21)*(1-ease((t-2.92)/.34))
    step=.55/2-phase
    if phase>=.55:
     u=(phase-.55)/.45;step+=ease(u);lift=5.4*math.sin(math.pi*u)*active
    delta=step*17*active
    # Front pairs rake the ground twice before the burst.
    if i in (0,1):
     for cue in (.60,.98):
      u=(t-cue)/.34
      if 0<=u<=1:
       delta+=s*3.7*math.sin(u*math.tau);lift+=max(0,math.sin(u*math.tau))*4
   else:
    delta=s*cv(t,[(0,0),(.62,2),(1.1,3.25),(2.65,3.25),(3.7,0)])
   local_h=(1.15+lift-level-13-hx*dsin(roll)+hz*dsin(pitch))/max(.9,dcos(pitch)*dcos(roll))
   radial=spread+s*delta+s*local_h*dsin(roll)
   a,b=leg_angles(radial,local_h+13-13.1);a0,b0=leg_angles(spread,1.15-13.1)
   ch[f'coxa_{s}_{i}','rotation']=[0,0,s*(a-a0)]
   ch[f'tibia_{s}_{i}','rotation']=[0,0,s*(b-b0)]
  close=0 if charge else cv(t,[(0,0),(.85,-9),(1.48,17),(1.68,22),(1.83,-18),(2.65,-16),(3.65,0)])
  ch['palpo_'+str(s),'rotation']=[0,0,s*close]
  ch['ojo'+str(s),'rotation']=[0,(-17 if charge else s*5)*ease(t/.55)*(1-ease((t-3.2)/.55)),0]
 arm=cv(t,[(0,0),(.7,-12),(1.48,-17),(2.82,-12),(3.25,12),(4.1,0)]) if charge else -pitch*.5
 ch['brazo_maza','rotation']=[arm,0,-arm*.4];ch['brazo_garfio','rotation']=[arm*.8,0,arm*.32]
 return ch
base['name']='Crustáceo costero · R2'
animate(base,'carga_de_costado',104,lambda t:crab_motion(t,True))
animate(base,'chorro_de_salmuera',96,lambda t:crab_motion(t,False))
dump('crustaceo.bbmodel',base)

# The hand tool uses original face islands from the crab atlas, mapped at the same pixel density.
tool=dict(meta=base['meta'],name='Gancho de muda · R2',model_identifier='warland_venue.gancho_de_muda',
 resolution=base['resolution'],visible_box=[6,8,3],textures=base['textures'],animations=[],elements=[],groups=[],outliner=[])
children={}
def group(name,p,parent=None):
 u=ident('gancho/'+name);tool['groups'].append(dict(name=name,uuid=u,origin=p,rotation=[0,0,0],visibility=True,export=True))
 branch=dict(uuid=u,isOpen=True,children=[]);(children[parent] if parent else tool['outliner']).append(branch);children[name]=branch['children']
refs={e['name']:e for e in base['elements']}
def part(g,n,c,size,ref,r=(0,0,0)):
 u=ident('gancho/'+n);e=dict(uuid=u,type='cube',name=n,origin=c,rotation=r,box_uv=False,to=[v+l/2 for v,l in zip(c,size)])
 e['from']=[v-l/2 for v,l in zip(c,size)];e['faces']={}
 for f,w,h in [('north',size[0],size[1]),('south',size[0],size[1]),('up',size[0],size[2]),('down',size[0],size[2]),('west',size[2],size[1]),('east',size[2],size[1])]:
  a,b,d,z=refs[ref]['faces'][f]['uv'];e['faces'][f]={'uv':[a,b,a+min(max(round(w),1),d-a),b+min(max(round(h),1),z-b)],'texture':0}
 tool['elements'].append(e);children[g].append(u)
group('agarre',[0,0,0]);group('carrete',[0,2.8,1.7],'agarre')
group('gatillo',[0,1.05,-2.4],'agarre');group('linea',[0,2.9,-6.1],'agarre');group('cabezal',[0,2.9,-6.1],'agarre')
part('agarre','mango',(0,-.45,.35),(2.25,6.7,2.35),'maza_palma',(-12,0,0))
for i in range(3):part('agarre',f'vuelta_{i}',(0,-2.5+i*1.1,.74-i*.20),(2.48,.60,2.52),'torax_abdomen',(-12,0,0))
part('agarre','caja',(0,2.2,-1.1),(4.5,2.4,7.2),'torax_dorsal')
part('agarre','guia',(0,2.7,-4.6),(3.5,2.25,3.6),'maza_palma')
for s in (-1,1):
 part('agarre',f'placa_{s}',(s*2.0,2.8,1.55),(1.1,4.5,5),'torax_dorsal',(10,0,0))
 part('agarre',f'guia_{s}',(s*1.65,3.3,-3.7),(.85,1.1,4.8),'garfio_codo')
part('carrete','eje',(0,2.8,1.7),(5.6,1.75,1.75),'maza_palma')
for i in range(5):part('carrete',f'fibra_{i}',(-1.22+i*.61,2.85,1.7),(.67,3.7,3.65),'fibra_tendon',(i*24,0,0))
part('carrete','manivela',(2.87,3.4,1.65),(.78,2.3,.86),'garfio_codo')
part('gatillo','pestillo',(0,.40,-2.4),(.82,1.7,.9),'maza_palma',(16,0,0))
part('linea','fibra',(0,2.9,-6.6),(.56,.56,1),'fibra_tendon')
for s in (-1,1):
 part('cabezal',f'raiz_{s}',(s*1.25,2.9,-7.75),(1.8,2.5,4.0),'garfio_asta',(0,-s*21,0))
part('cabezal','diente_largo',(2.3,2.9,-10.6),(1.85,2.25,3.8),'garfio_codo',(0,-9,0))
part('cabezal','curva',(1.6,2.95,-12.55),(1.5,2,3.2),'garfio_curva',(0,50,0))
part('cabezal','punta',(.22,3.05,-12.7),(1,1.4,2),'garfio_retorno',(0,-48,0))
part('cabezal','contrapua',(-1.98,3.1,-10.1),(1.35,1.6,2.4),'garfio_codo',(0,18,0))

def player(t):
 z=cv(t,[(0,51),(1.55,51),(3.00,-49),(4.25,-49)])
 y=cv(t,[(0,0),(1.55,0),(2.66,36.6),(3.10,32),(4.25,32)])
 arm=cv(t,[(0,52),(.27,58),(.78,86),(1.10,87),(1.28,94),(1.55,85),(2.70,82),(3.1,65),(3.53,77),(4.18,52)])
 pitch=cv(t,[(0,12),(.8,18),(1.05,18),(1.22,25),(1.53,18),(2.66,12),(3.12,20),(4.18,12)])
 hand=[6.0,y+23-10*dcos(arm),z-10*dsin(arm)]
 return dict(z=z,y=y,arm=arm,pitch=pitch,hand=hand)
def tool_pose(t):
 p=player(t);ax,ay,az=(6.,60.,-85.);hx,hy,hz=p['hand'];c=dcos(p['pitch']);s=dsin(p['pitch'])
 # Anchor and moving wrist share world coordinates. Convert back to the launcher frame.
 uy=ay-hy;uz=az-hz
 vy=uy*c+uz*s-2.9;vz=-uy*s+uz*c+6.1
 factor=cv(t,[(0,0),(1.03,0),(1.35,1),(3.20,1),(3.61,0),(4.25,0)])
 vy*=factor;vz*=factor
 return {('linea','rotation'):[math.degrees(math.atan2(vy,-vz)) if factor else 0,0,0],
         ('linea','scale'):[1,1,max(.05,math.hypot(vy,vz))],
         ('cabezal','position'):[0,vy,vz],
         ('cabezal','rotation'):[0,0,-14*factor],
         ('gatillo','rotation'):[-27*cv(t,[(0,0),(.77,1),(1.07,1),(1.21,0)]),0,0],
         ('carrete','rotation'):[cv(t,[(0,0),(1.03,0),(1.35,300),(1.56,300),(3.05,55),(3.62,0)]),0,0]}
animate(tool,'uso',102,tool_pose);dump('gancho.bbmodel',tool)
dump('gesto_jugador.json',[player(i/24) for i in range(103)])
