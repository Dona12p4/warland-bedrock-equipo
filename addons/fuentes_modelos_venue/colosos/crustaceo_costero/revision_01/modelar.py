"""Editable coastal colossus. Distances are Blockbench pixels, rotations in degrees."""
import base64
import json
import math
import random
import uuid
from pathlib import Path
from PIL import Image, ImageDraw

OUT = Path(__file__).resolve().parent
ID = 'warland_venue.crustaceo_costero'
def uid(key): return str(uuid.uuid5(uuid.NAMESPACE_URL, ID + '/' + key))

palettes = {
 'escudo':'192f37 22454a 325c5c 46746b 618776 8ca18a',
 'patina':'253d40 355758 49716c 65887a 8da38a aabc9c',
 'costado':'192d36 253b43 344c50 4b6060 667575 859083',
 'coraza':'422d33 693e38 91513f b56549 cf805b e5a374',
 'naranja':'623837 87483b ac5941 cb704b df895c eca877',
 'abdomen':'392d33 57413f 72554b 8f6b56 ab8267 c39a79',
 'junta':'19252d 253039 344048 465252 59605d 74766c',
 'hueso':'60524d 857261 a79073 c2ad89 dcca9f eee3ba',
 'sal':'3b514f 657772 8b9990 aeb7a5 cdd2b8 e2dfc1',
 'fibra':'5c563c 837744 b0994e d1b65e e6ce73 f2e2a0',
 'ojo':'351e27 623131 985138 e39744 ffd46a fff0ae',
}
palettes={k:['#'+x for x in c.split()] for k,c in palettes.items()}
atlas=Image.new('RGB',(512,512),'#1e3136'); cache={}; X=Y=1; row=0
def tile(mat,w,h,face,skin):
 global X,Y,row
 w,h=max(2,round(w)),max(2,round(h))
 # Broad motifs use a consistent texel density even across differently sized plates.
 seed=(mat,w,h,face if face in ('up','down') else 'side',skin%2)
 if seed in cache:return cache[seed]
 if X+w+1>512:X=1;Y+=row+2;row=0
 assert Y+h+1<=512
 rng=random.Random(str(seed));p=palettes[mat];base=3 if face=='up' else 2
 im=Image.new('RGB',(w,h),p[base]);d=ImageDraw.Draw(im)
 for i in range(max(1,w*h//9)):
  x=rng.randrange(w);y=rng.randrange(h);l=rng.randrange(2,max(3,w//4+2))
  col=p[max(0,min(5,base+rng.choice([-1,-1,0,1])))]
  d.rectangle((x,y,min(w-1,x+l),min(h-1,y+rng.randrange(1,3))),fill=col)
 if w>=7 and h>=5:
  # Nested growth arcs curve with the two halves of a crab carapace.
  if mat in ('escudo','patina','coraza','naranja'):
   for j in (.22,.54,.83):
    for x in range(w):
     yy=round(h*j+(abs(x-w*.5)/w-.22)*h*.48+math.sin(x*.24+skin)*.65)
     if 0<yy<h-1 and (x+skin)%13!=0:
      d.point((x,yy),fill=p[base-1])
      if (x+skin)%11<6:d.point((x,yy-1),fill=p[min(5,base+1)])
  if mat in ('escudo','patina') and face=='up':
   for i in range(w*h//105):
    x,y=rng.randrange(2,w-1),rng.randrange(2,h-1)
    d.line((x-2,y,x+1,y),fill='#485e53');d.line((x-1,y-1,x+1,y-1),fill='#bdac85')
 if min(w,h)>3:
  d.line((1,0,w-2,0),fill=p[min(5,base+1)]);d.line((1,h-1,w-2,h-1),fill=p[max(0,base-1)])
 if mat=='hueso':
  # Mineralised ivory: a shaded root and a narrow polished line on the cutting face.
  d.line((0,0,0,h-1),fill=p[1 if w>3 else 2])
  d.line((w-1,1,w-1,h-1),fill=p[4])
  if h>3:d.line((1,h-2,min(w-1,2),h-3),fill=p[5])
 if mat=='ojo':
  d.rectangle((0,0,w,h),fill='#e9973f');d.line((0,0,w-1,0),fill='#ffd486')
 atlas.paste(im,(X,Y));uv=[X,Y,X+w,Y+h];cache[seed]=uv;X+=w+2;row=max(row,h);return uv

elements=[];groups=[];tree=[];children={};orig={}
def group(name,xyz,parent=None,rot=(0,0,0)):
 groups.append(dict(uuid=uid(name),name=name,origin=xyz,rotation=rot,visibility=True,export=True))
 node=dict(uuid=uid(name),isOpen=False,children=[]);(children[parent] if parent else tree).append(node)
 children[name]=node['children'];orig[name]=xyz;return name
def box(parent,name,c,sz,mat,rot=(0,0,0),top=None):
 name=parent+'_'+name;w,h,d=sz
 faces={f:dict(uv=tile(top if f=='up' and top else mat,a,b,f,sum(map(ord,name))),texture=0)
        for f,a,b in [('up',w,d),('down',w,d),('north',w,h),('south',w,h),('west',d,h),('east',d,h)]}
 item=dict(uuid=uid(name),name=name,type='cube',origin=c,rotation=rot,faces=faces,box_uv=False,
           to=[round(v+l/2,4) for v,l in zip(c,sz)])
 item['from']=[round(v-l/2,4) for v,l in zip(c,sz)];elements.append(item);children[parent].append(item['uuid'])
root=group('raiz',[0,0,0]);body=group('torax',[0,13,0],root)
def shell(n,c,sz,mat,rot=(0,0,0),top=None):box(body,n,c,sz,mat,rot,top)
shell('abdomen',(0,11.2,1),(28,7,23),'abdomen')
for i in range(4):
 shell('esternon'+str(i),(0,8.1-i*.13,-7+i*5),(19-i,2.1,3.9),'hueso')
shell('volumen',(0,15.7,.8),(36,8,23),'costado',(0,0,0),'escudo')
shell('nuca',(0,17.6,11.5),(26,6.8,7),'escudo',(-12,0,0),'patina')
shell('frente',(0,17.6,-10.4),(28,6,7),'coraza',(10,0,0),'escudo')
shell('dorsal',(0,20.5,.1),(27,4.6,22),'escudo',(0,0,0),'patina')
for side in [-1,1]:
 shell('alero'+str(side),(side*15.4,18.8,1),(9,5.4,21),'escudo',(0,side*4,-side*18),'patina')
 shell('lobulo'+str(side),(side*7.5,22.35,-2.2),(10.6,2.7,14.5),'escudo',(5,side*9,-side*6),'patina')
 for i in range(3):
  shell(f'espina{side}_{i}',(side*(18.6+i*.38),17.6-i*.5,8.4-i*6.1),(5.8-i*.3,2.5,4.5),'coraza',(0,side*(22-i*3),side*7),'naranja')
 # Eye stalks, lateral brows, amber irises facing forward and out.
 g=group('ojo'+str(side),[side*6.8,18.5,-10.8],body)
 for n,c,sz,m,rt in [('pedunculo',(side*7.2,20.1,-12),(2.6,6.6,2.6),'coraza',(-17,0,-side*10)),
   ('orbita',(side*7.8,23,-13),(4.7,3.9,4.4),'junta',(0,0,0)),
   ('iris',(side*7.8,23,-15.15),(3,2.2,.5),'ojo',(0,0,0)),
   ('pupila',(side*7.65,22.95,-15.46),(.9,1.8,.25),'junta',(0,0,0)),
   ('brillo',(side*8.25,23.65,-15.56),(.7,.7,.26),'hueso',(0,0,0)),
   ('ceja',(side*7.85,25,-12.85),(5.2,1,4.2),'patina',(0,0,-side*7))]:box(g,n,c,sz,m,rt)
 shell('palpo'+str(side),(side*2.1,15.2,-14.7),(2.3,4.2,3.4),'hueso',(-17,0,-side*17))
# Low barnacle colonies, concentrated on the old shell and absent from soft joints.
for i,(x,y,z,r) in enumerate([(-8,24.2,2,1.8),(-10.7,24,4,1.25),(-6,24.5,3,1.1),(12,21.7,7.5,1.7),(14.4,21,7.8,1.15),(-3,20.8,12.6,1.55)]):
 shell(f'balano{i}',(x,y,z),(2*r,1.5,2*r),'sal')
 shell(f'boca_balano{i}',(x,y+.84,z),(r*.94,.35,r*.94),'junta')

legs=[]
def angles(radial,height):
 L,M=13,17
 dist=max(4.05,min(29.95,math.hypot(radial,height)))
 a=math.atan2(height,radial)+math.acos(max(-1,min(1,(L*L+dist*dist-M*M)/(2*L*dist))))
 b=math.atan2(height-L*math.sin(a),radial-L*math.cos(a))
 return math.degrees(a),math.degrees(b-a)
for s in [-1,1]:
 for i in range(4):
  x=s*(14.4+[0,1.4,1,.1][i]);z=-8.3+i*5.4; y=13.1
  spread=[19.5,22.6,23.5,20][i]; fan=[-5.1,-1.5,2.5,6.6][i]
  a,b=angles(spread,1.15-y)
  base=group(f'coxa_{s}_{i}',[x,y,z],body,(0,0,s*a))
  knee=group(f'tibia_{s}_{i}',[x+s*13,y,z+fan*.47],base,(0,0,s*b))
  for n,dist,w,h,mat in [('cadera',1.1,5,4.8,'junta'),('brazo',6.8,10.8,4.4,'coraza'),('borde',10.8,3.4,4.5,'naranja')]:
   box(base,n,(x+s*dist,y,z+fan*dist/28),(w,h,4.3),mat,(0,-s*fan*2,0))
  for n,dist,w,h,mat in [('rodilla',0,4.7,4.4,'junta'),('greba',5.1,10.5,3.9,'coraza'),('aguja',12.1,7.5,2.6,'naranja'),('una',16.1,2.5,1.65,'hueso')]:
   box(knee,n,(x+s*(13+dist),y,z+fan*(.47+dist/32)),(w,h,h*.92),mat,(0,-s*fan*1.8,0))
  legs.append((s,i,x,y,z+fan,spread,base,knee,a,b))

for s,heavy in [(-1,True),(1,False)]:
 arm=group('brazo_maza' if heavy else 'brazo_garfio',[s*13,15,-8.8],body)
 box(arm,'rotula',(s*15.6,15,-9.8),(7,5.2,6.5),'junta')
 box(arm,'mero',(s*20.1,15.4,-12.1),(12.8,5.6,6.2),'coraza',(0,s*27,s*2),'naranja')
 box(arm,'codo',(s*24.4,15,-14.9),(6.5,5.7,6.1),'junta')
 palm=group('maza' if heavy else 'lanzador',[s*24.4,15,-15],arm)
 if heavy:
  box(palm,'palma',(-24.8,16,-21),(14.3,9.6,13.5),'coraza',(7,-6,2),'naranja')
  box(palm,'cresta',(-25.7,20.4,-21.5),(9.6,3.6,10.8),'naranja',(9,-5,5))
  box(palm,'dorso',(-30.3,16.5,-23.5),(5.2,6,10.2),'coraza',(0,10,-12))
  box(palm,'dedo_fijo',(-29.4,15,-30.4),(5.1,4.7,9.5),'naranja',(0,11,0))
  box(palm,'colmillo_fijo',(-28.1,14.5,-35.7),(3.2,3,5.4),'hueso',(0,-29,0))
  jaw=group('dedo_maza',[-20,16,-24],palm)
  box(jaw,'dedo',(-18.6,16.4,-29.3),(4.8,4.8,10.8),'naranja',(0,-14,0))
  box(jaw,'pico',(-18.7,15.8,-35.4),(3,3.2,5.1),'hueso',(0,27,0))
  for j in range(2):box(jaw,'muela'+str(j),(-20.8,15.7,-28.4-j*3.4),(2.5,2,2.1),'hueso')
 else:
  box(palm,'vaina',(24.3,15.1,-21.8),(7.4,6,14.6),'escudo',(-3,0,0),'patina')
  for j in range(3):box(palm,'anillo'+str(j),(24.3,15.2,-20-j*3),(7.8,6.2,1.25),'coraza')
  cable=group('fibra',[24.3,15,-28],palm)
  box(cable,'tendon',(24.3,15,-28.52),(1.25,1.25,1.04),'fibra')
  hook=group('garfio',[24.3,15,-28],palm)
  box(hook,'base',(24.3,15,-29.4),(4.6,3.6,4.3),'coraza')
  # A recurved gaff with one short counter-barb, readable in silhouette.
  box(hook,'asta',(26.2,15.1,-32.3),(3.6,3.4,6.8),'naranja',(0,-23,0),'hueso')
  box(hook,'codo',(28.1,15.35,-36.4),(3.4,3.1,5.6),'hueso',(0,-7,0))
  box(hook,'curva',(26.9,15.8,-39.75),(2.8,2.9,4.9),'hueso',(0,48,0))
  box(hook,'retorno',(24.6,16.1,-40.4),(2,2.1,3.5),'sal',(0,-44,0))
  box(hook,'punta',(23.5,16.2,-38.9),(1.25,1.35,2.1),'hueso',(0,-20,0))
  box(hook,'contrapua',(22.5,15.1,-32),(2.3,2.6,5.1),'hueso',(0,20,0))


def ease(x):
 x=max(0,min(1,x)); return x*x*(3-2*x)
def curve(t,points):
 for (a,v),(b,w) in zip(points,points[1:]):
  if t<=b:return v+(w-v)*ease((t-a)/(b-a))
 return points[-1][1]
def terrain(x): return 0 if x<0 else 3 if x<16 else 6 if x<32 else 9
def shore(z): return -30 if z>20 else -18 if z>2 else -12 if z>-14 else -6 if z>-28 else 0
def root_motion(clip,t):
 if clip=='roquedo':return -36+12*t,0
 if clip=='nado':return 0,18-10*t
 if clip=='marcha':return 10*t,0
 if clip=='garfio':return 0,curve(t,[(0,0),(.92,0),(1.5,-27),(2.9,-27)])
 if clip=='desembarco':return 0,curve(t,[(0,35),(.95,26),(1.85,26),(2.75,-15),(3.45,-32),(4.65,-46),(5.6,-46)])
 return 0,0
def level(clip,t,rx,rz):
 if clip=='roquedo':return sum(terrain(rx+dx) for dx in (-34,-32,32,34))/4
 if clip=='desembarco':return curve(t,[(0,-29),(1.0,-17),(1.8,-17),(2.5,-9),(2.95,2),(3.4,-2),(4.4,0),(5.6,0)])
 if clip=='nado':return 3+1.6*math.sin(t*math.tau/2)
 if clip=='barrido':return curve(t,[(0,0),(.74,-2.2),(1.22,1.4),(1.46,-1.6),(2.8,0)])
 return 0
def stride(t,period,phase):
 # In stance the world-space foot stays put; in swing it advances a complete stride.
 u=(t/period+phase)%1; stance=.60
 if u<stance:return stance/2-u,0
 v=(u-stance)/(1-stance)
 return stance/2-u+ease(v),math.sin(math.pi*v)**1.35
def channels(clip,t):
 rx,rz=root_motion(clip,t); lvl=level(clip,t,rx,rz)
 roll=0
 if clip=='roquedo':
  # Smooth body roll from the difference between the two banks of feet.
  lvl=sum(terrain(rx+dx) for dx in range(-36,37,2))/37
  roll=math.degrees(math.atan2(terrain(rx+32)-terrain(rx-32),64))*.80
 bob=.45*math.sin(2*math.pi*t/3.2) if clip=='reposo' else 0
 if clip=='barrido':roll=curve(t,[(0,0),(.74,5),(1.18,-6),(1.55,-3),(2.8,0)])
 if clip=='muda':roll=math.sin(t*21)*math.sin(math.pi*t/2.6)**2*8
 if clip=='nado':roll=2.4*math.sin(t*math.pi)
 ch={('raiz','position'):[rx,lvl+bob,rz],('torax','rotation'):[0,0,roll]}
 for s,i,hx,hy,fz,spread,base,knee,a0,b0 in legs:
  rate=12 if clip=='roquedo' else 10; delta,lift=0,0
  if clip in ('marcha','roquedo'):
   k,lift=stride(t,1.25,((i+(s==1))%2)*.5);delta=k*rate*1.25
  desiredY=terrain(rx+hx+s*spread+delta) if clip=='roquedo' else 0
  if clip=='roquedo' and lift:
   u=(t/1.25+((i+(s==1))%2)*.5)%1
   start=rx+hx+s*spread-(u-.3)*rate*1.25
   end=start+rate*1.25
   desiredY=terrain(start)+(terrain(end)-terrain(start))*ease((u-.6)/.4)
  if clip=='desembarco':
   desiredY=shore(rz+fz)
   lift=.6*abs(math.sin(t*5+i*1.45))*ease((t-1.85)/.7)*(1-ease((t-4.4)/.5))
   if t<2:desiredY=lvl
  if clip=='nado':
   lift=(1+math.sin(t*math.pi+i*1.3+s*.6))*.5;desiredY=lvl+3
   delta=s*(lift*4-2)
  if clip=='garfio':
   pulse=math.sin(math.pi*max(0,min(1,(t-.92)/.60)));lift=pulse*.8
  # Invert the thorax roll around its pivot before solving the two planar links.
  tx=hx+s*spread+delta; ty=desiredY+1.15+lift*5.2-lvl-bob-13
  rad=math.radians(roll)
  localX=tx*math.cos(rad)+ty*math.sin(rad);localY=-tx*math.sin(rad)+ty*math.cos(rad)+13
  a,b=angles(s*(localX-hx),localY-hy)
  ch[base,'rotation']=[0,0,s*(a-a0)];ch[knee,'rotation']=[0,0,s*(b-b0)]
 extension=0;hookY=0
 if clip=='garfio':
  extension=curve(t,[(0,0),(.46,0),(.69,45),(.92,45),(1.5,18),(1.9,18),(2.37,0),(2.9,0)])
 if clip=='desembarco':
  extension=curve(t,[(0,0),(1.15,0),(1.55,82),(1.85,82),(2.75,41),(3.45,24),(3.78,0),(5.6,0)])
  hookY=curve(t,[(0,0),(1.15,0),(1.55,25),(1.85,25),(2.5,17),(2.95,6),(3.4,10),(3.78,0),(5.6,0)])
 length=math.hypot(extension,hookY)
 ch['garfio','position']=[0,hookY,-extension]
 ch['fibra','scale']=[1,1,max(.15,length)]
 ch['fibra','rotation']=[math.degrees(math.atan2(hookY,extension)) if length>.001 else 0,0,0]
 swing=curve(t,[(0,0),(.7,-39),(.91,-42),(1.24,66),(1.5,58),(2.15,30),(2.8,0)]) if clip=='barrido' else 0
 up=curve(t,[(0,0),(.77,-26),(.93,-29),(1.24,14),(1.5,8),(2.8,0)]) if clip=='barrido' else 0
 if clip=='desembarco':up=curve(t,[(0,8),(1,8),(1.83,-10),(2.7,-23),(3.18,15),(3.60,14),(4.6,-9),(5.6,0)])
 if clip=='nado':up=6*math.sin(t*math.pi)
 if clip=='barrido':up,swing=-up,-swing
 ch['brazo_maza','rotation']=[up,swing,0]
 ch['maza','rotation']=[0,.16*swing,0]
 jaw=7*math.sin(t*math.pi/1.6) if clip=='reposo' else 0
 if clip=='barrido':jaw=curve(t,[(0,0),(.86,-16),(1.2,28),(1.6,24),(2.8,0)])
 ch['dedo_maza','rotation']=[0,jaw,0]
 for s in [-1,1]:
  gaze=math.sin(2*math.pi*t/3.2+s*.65)*7 if clip=='reposo' else -s*4*lift
  ch['ojo'+str(s),'rotation']=[0,gaze,0]
 return ch
clips={'reposo':3.2,'marcha':2.5,'roquedo':6.25,'nado':4,'garfio':2.9,'barrido':2.8,'desembarco':5.6,'muda':2.6}
animations=[]
for name,duration in clips.items():
 poses=[(i*duration/round(duration*24),channels(name,i*duration/round(duration*24))) for i in range(round(duration*24)+1)]
 animators={}
 for bone,channel in poses[0][1]:
  values=[tuple(round(v,4) for v in p[bone,channel]) for _,p in poses]
  if len(set(values))==1 and values[0]==((1,1,1) if channel=='scale' else (0,0,0)):continue
  animator=animators.setdefault(uid(bone),dict(name=bone,type='bone',keyframes=[]))
  for i,(t,_) in enumerate(poses):
   if 0<i<len(poses)-1 and values[i-1]==values[i]==values[i+1]:continue
   animator['keyframes'].append(dict(uuid=uid(f'{name}/{bone}/{channel}/{i}'),channel=channel,time=round(t,5),
       data_points=[dict(zip('xyz',map(str,values[i])))],interpolation='linear'))
 animations.append(dict(name='animation.'+ID+'.'+name,uuid=uid(name),length=duration,loop='loop' if name=='reposo' else 'once',snapping=24,animators=animators))
atlas.save(OUT/'caparazon.png')
texture=dict(uuid=uid('atlas'),name='caparazon',id='0',width=512,height=512,uv_width=512,uv_height=512,
 source='data:image/png;base64,'+base64.b64encode((OUT/'caparazon.png').read_bytes()).decode(),internal=True)
model=dict(meta=dict(format_version='5.0',model_format='bedrock',box_uv=False),name='Crustáceo costero · estudio R1',
 model_identifier=ID,visible_box=[10,8,2],resolution=dict(width=512,height=512),elements=elements,groups=groups,outliner=tree,textures=[texture],animations=animations)
(OUT/'crustaceo.bbmodel').write_text(json.dumps(model,separators=(',',':')))
print(len(elements),'cubos;',len(groups),'huesos;',len(animations),'clips;',Y+row,'filas de atlas')
