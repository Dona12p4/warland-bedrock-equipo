"""Original cuboid authoring for the Geode Colossus study. Never writes pack files."""
from pathlib import Path
from PIL import Image,ImageDraw
import random,math,json,base64
R=Path(__file__).resolve().parent
atlas=Image.new('RGBA',(256,256),(0,0,0,255));tiles={}
PALETTES={
 'rock':['#202630','#29313c','#303b46','#384652','#465660','#53636a'],
 'armor':['#252b36','#303946','#394653','#435361','#50606a','#5b6b71'],
 'rim':['#28313b','#35434e','#42535c','#50636a','#647b80','#78918f'],
 'joint':['#181d27','#202632','#252e3a','#303b45','#3a4651','#47505a'],
 'horn':['#11131e','#191a2a','#222239','#2d2c46','#393650','#494459'],
 'hoof':['#34393f','#454e52','#536064','#626e70','#788384','#8a9391'],
 'violet_bed':['#352046','#49305f','#593b78','#684a8c','#805da2','#9b75b9'],
 'cyan':['#086e72','#159d9d','#24c7be','#43e4d0','#85f7df','#c5ffe9'],
 'cyan_side':['#075057','#107579','#189d9c','#27b9b1','#54d5c8','#95e9db'],
 'cyan_tip':['#20a49f','#36c9bc','#60e4cf','#8bf4df','#c0ffe9','#e2fff2'],
 'violet':['#442065','#642f91','#8143b4','#a05bdd','#bf87ef','#e3bdfc'],
 'violet_side':['#301b4c','#4a276f','#63328d','#7e48af','#a16ed0','#c79ae8'],
 'violet_tip':['#7440a0','#9355c1','#b378de','#cf9cf0','#e7befb','#f5dfff'],
 'eye':['#0c848b','#19b1b1','#39ded1','#6cf2de','#afffe9','#d9fff2'],
 'rock_dark':['#1d232d','#252d39','#2e3844','#36424e','#414e59','#4d5b64'],
 'cut':['#1e2631','#28313c','#323d48','#3c4954','#465761','#54666b']}

def tile(name,pal,n):
 x0,y0=(n%4)*64,(n//4)*64;tiles[name]=(x0,y0)
 im=Image.new('RGB',(64,64),pal[2]);d=ImageDraw.Draw(im);rng=random.Random(904+n)
 if name in ['rock','armor','rim','joint','rock_dark','cut','hoof','violet_bed']:
  # Broad angular clusters, a restricted palette and one-pixel fracture seams.
  seeds=[(rng.randrange(-4,68),rng.randrange(-4,68),rng.choice([1,2,2,3,3,4])) for _ in range(48)]
  p=im.load(); owners={}
  for y in range(64):
   for x in range(64):
    i=min(range(len(seeds)),key=lambda i:abs(x-seeds[i][0])*.85+abs(y-seeds[i][1]));owners[x,y]=i;p[x,y]=tuple(bytes.fromhex(pal[seeds[i][2]][1:]))
  for y in range(1,63):
   for x in range(1,63):
    if owners[x,y]!=owners[x-1,y] or owners[x,y]!=owners[x,y-1]:p[x,y]=tuple(bytes.fromhex(pal[0][1:]))
    elif owners[x,y]!=owners[x,y+1] and (x+y)%4!=0:p[x,y]=tuple(bytes.fromhex(pal[4][1:]))
  for k in range(40):
   x,y=rng.randrange(64),rng.randrange(64);d.rectangle((x,y,x+rng.randrange(1,4),y+1),fill=pal[rng.choice([1,3,4])])
 elif name=='horn':
  for y in range(64):
   for x in range(64):
    i=1+(x//4)%3
    if (x+y//5)%13==0:i=4
    im.putpixel((x,y),tuple(bytes.fromhex(pal[i][1:])))
 else:
  for x in range(64):
   i=[1,2,3,3,2,2,4,3,2,1,2,3,4,4,3,2][x%16];d.line((x,0,x,63),fill=pal[i])
  for y in range(3,64,13):
   x=(y*3)%48;d.line((x,y,x+5,y),fill=pal[5]);d.line((x+1,y+1,x+5,y+1),fill=pal[4])
 atlas.paste(im,(x0,y0))
for i,(name,pal) in enumerate(PALETTES.items()):tile(name,pal,i)
atlas.save(R/'coloso_geoda.png')
ops=[dict(op='set_model_properties',model_identifier='warland_venue.geode_colossus'),dict(op='add_texture',name='coloso_geoda',source='data:image/png;base64,'+base64.b64encode((R/'coloso_geoda.png').read_bytes()).decode(),width=256,height=256)]
cubes=[];bones=[]
def group(name,pivot,parent=None):
 o=dict(op='add_group',name=name,origin=pivot)
 if parent:o['parent']=parent
 ops.append(o);bones.append(name)
def cube(name,a,b,mat,parent,rotation=None,pivot=None,face=None):
 dx,dy,dz=[b[i]-a[i] for i in range(3)];faces={}
 for f,w,h in [('north',dx,dy),('south',dx,dy),('east',dz,dy),('west',dz,dy),('up',dx,dz),('down',dx,dz)]:
  u,v=tiles[(face or {}).get(f,mat)]
  seed=sum((i+1)*ord(c) for i,c in enumerate(name+f));u+=seed%max(1,int(65-w));v+=(seed//7)%max(1,int(65-h));faces[f]=dict(uv=[u,v,u+w,v+h],texture='coloso_geoda')
 o=dict(op='add_cube',name=name,to=b,parent=parent,box_uv=False,faces=faces);o['from']=a
 if rotation:o.update(rotation=rotation,origin=pivot or [(a[i]+b[i])/2 for i in range(3)])
 ops.append(o);cubes.append(name)
group('root',[0,0,0]);group('body',[0,30,8],'root')
cube('torso_core',[-20,24,-22],[20,53,29],'joint','body')
cube('belly',[-17,19,-17],[17,30,25],'rock_dark','body')
cube('rump',[-17,29,23],[17,49,38],'rock','body')
# Layered armor, deliberately asymmetrical fracture sizes, no extra ornament.
for side in [-1,1]:
 for j,z in enumerate([-18,-3,12,27]):
  x=side*20;w=8
  cube(f'flank_{side}_{j}',[x-w/2,31+(j%2)*3,z-8],[x+w/2,49+(j%2)*3,z+8],'armor','body',[0,side*(4-j*2),side*(8 if j%2 else -7)])
  cube(f'lower_flank_{side}_{j}',[side*17-5,22,z-6],[side*17+5,33,z+7],'rock','body',[0,0,side*-13])
 for j in range(2):
  cube(f'back_plate_{side}_{j}',[side*10-9,34,32],[side*10+9,52,40],'armor','body',[(-1)**j*7,side*8,side*5])
# Four columnar legs; the feet are individually articulated for contact.
for name,x,z in [('front_left',19,-17),('front_right',-19,-17),('back_left',17,25),('back_right',-17,25)]:
 group(name,[x,31,z],'body');group(name+'_foot',[x,9,z],name)
 cube(name+'_upper',[x-8,17,z-8],[x+8,36,z+8],'armor',name,[0,0,(5 if x>0 else -5)])
 cube(name+'_knee',[x-7.5,12,z-7.5],[x+7.5,22,z+7.5],'rock',name,[5,0,0])
 cube(name+'_shin',[x-6,5,z-6],[x+6,15,z+6],'rock_dark',name+'_foot')
 cube(name+'_sole',[x-8,0,z-10],[x+8,7,z+7],'joint',name+'_foot')
 cube(name+'_ankle_plate',[x-7,4,z-10.5],[x+7,11,z-5],'armor',name+'_foot',[6,0,0])
 for t in range(3):cube(name+f'_toe{t}',[x-7+t*5,0,z-12],[x-3+t*5,5,z-8],'hoof',name+'_foot')
# Heavy, low rhino head with recessed cyan eyes.
group('head',[0,38,-23],'body')
cube('neck',[-13,28,-35],[13,46,-18],'joint','head')
cube('cranium',[-14,31,-52],[14,48,-31],'rock','head',[6,0,0])
cube('muzzle',[-10,23,-64],[10,35,-42],'armor','head')
cube('jaw',[-9,21,-60],[9,26,-42],'rock_dark','head')
cube('nose_plate',[-11,28,-65],[11,37,-54],'rock','head',[-8,0,0])
cube('mouth_line',[-8,24.5,-64.2],[8,25.5,-61],'joint','head')
for side in [-1,1]:
 cube(f'cheek_{side}',[side*12-3,27,-48],[side*12+3,37,-32],'armor','head',[0,side*-9,side*10])
 cube(f'eye_socket_{side}',[side*14-1,37,-49],[side*14+1,42,-38],'joint','head')
 cube(f'eye_{side}',[side*14.7-.4,38.5,-47],[side*14.7+.4,40.5,-41],'eye','head')
 cube(f'brow_{side}',[side*14-2,41,-50],[side*14+2,45,-36],'armor','head',[0,side*4,side*-7])
 cube(f'ear_{side}',[side*13-3,44,-32],[side*13+3,54,-27],'rock_dark','head',[0,0,side*-25])
 cube(f'nostril_{side}',[side*7-1,30,-65.2],[side*7+1,32,-64.8],'joint','head')
# Cuboid sections follow curved horn centerlines, tapering to a pixel tip.
def horn(name,points,widths):
 widths=widths+[.65]
 for i,(a,b,w) in enumerate(zip(points,points[1:],widths)):
  dy,dz=b[1]-a[1],b[2]-a[2];length=math.hypot(dy,dz);n=5
  for j in range(n):
   t=j/n;ww=w+(widths[i+1]-w)*t;pt=[a[k]+(b[k]-a[k])*t for k in range(3)]
   cube(name+str(i)+'_'+str(j),[pt[0]-ww/2,pt[1],pt[2]-ww/2],[pt[0]+ww/2,pt[1]+length/n+.15,pt[2]+ww/2],'horn','head',[math.degrees(math.atan2(dz,dy)),0,0],pt)
horn('great_horn_',[[0,35,-58],[0,45,-63],[0,56,-70],[0,67,-76],[0,77,-79],[0,86,-79]],[10,8,6,4,2])
horn('small_horn_',[[0,46,-39],[0,52,-41],[0,60,-45],[0,66,-46]],[7,5,3])
# Dorsal geode: an open stone rim, a violet mineral bed and separate crystals.
group('geode',[0,51,5],'body')
cube('geode_base',[-19,49,-18],[19,56,27],'violet_bed','geode')
for i in range(12):
 a=2*math.pi*i/12;x=math.sin(a)*22;z=4+math.cos(a)*25;h=11+(i%3)
 cube(f'geode_rim_{i}',[x-6,52,z-6],[x+6,52+h,z+6],'rim','geode',[0,-i*30,(-1)**i*4])
 # Deep lower plate aligned to the rim, distinct seam, not a filled cylinder.
 cube(f'geode_skirt_{i}',[x-6,45,z-5],[x+6,56,z+5],'armor','geode',[0,-i*30,0])
for i,(x,z) in enumerate([(-12,-8),(0,-7),(11,-8),(-12,8),(0,8),(12,8),(-6,20),(7,20)]):
 cube(f'violet_matrix_{i}',[x-5,55,z-4],[x+5,59+(i%2),z+4],'violet_bed','geode',[0,i*17,0])
crystals=[(-10,-7,28,8,'cyan',-12,-13),(6,2,34,9,'violet',5,6),(-2,12,31,9,'cyan',8,-8),(13,-6,22,7,'cyan',-15,19),(-14,13,21,7,'violet',13,-20),(10,21,19,7,'cyan',18,12),(-3,-15,16,6,'cyan',-20,0),(15,9,14,6,'violet',5,25),(-16,0,13,5,'cyan',-4,-30),(2,24,11,5,'violet',20,-5),(1,-2,13,5,'cyan',-5,10)]
for i,(x,z,h,w,mat,rx,rz) in enumerate(crystals):
 bone=f'crystal_{i:02}';group(bone,[x,56,z],'geode')
 # Static tilted bone keeps all facet cuboids coherent during shake.
 ops[-1]['rotation']=[rx,(i*31)%90,rz]
 cube(bone+'_shaft',[x-w/2,56,z-w/2],[x+w/2,56+h*.72,z+w/2],mat,bone,face={'east':mat+'_side','west':mat+'_side','up':mat+'_tip'})
 for j,f in enumerate([.8,.6,.4,.2]):
  lo=56+h*.72+j*h*.07;ww=max(1,w*f)
  cube(bone+f'_tip{j}',[x-ww/2,lo,z-ww/2],[x+ww/2,lo+h*.07,z+ww/2],mat+'_tip',bone,face={'east':mat,'west':mat+'_side'})
group('tail',[0,34,35],'body')
cube('tail_base',[-5,30,34],[5,38,47],'rock_dark','tail',[-8,0,0],[0,34,35])
cube('tail_tip',[-3,31,44],[3,36,54],'armor','tail',[-8,0,0],[0,34,35])
(R/'modelo.ops.json').write_text(json.dumps(ops,ensure_ascii=False))
(R/'modelo_meta.json').write_text(json.dumps({'cubes':len(cubes),'bones':bones,'atlas':[256,256],'units_per_block':16,'preview_only':True},indent=2))
print('cubes',len(cubes),'bones',len(bones),'ops',len(ops))
