"""Bake small field-guide portraits from the actual rig, cube faces and atlases."""
from pathlib import Path
import numpy as np
import json,math
from PIL import Image,ImageDraw,ImageFilter,ImageOps
from scipy.spatial.transform import Rotation
R=Path(__file__).resolve().parents[1]/'packs/resource_packs'
OUT=R/'WARLAND_Cajero_RP/textures/ui/bitacora'
def load(p):return json.loads(p.read_text(encoding='utf-8-sig'))
def matrix(c):
 a=np.eye(4)
 pivot=np.array(c.get('pivot',[0,0,0]))
 rot=np.array(c.get('rotation',[0,0,0]))
 a[:3,:3]=Rotation.from_euler('xyz',rot*[-1,1,-1],degrees=True).as_matrix()
 a[:3,3]=pivot-a[:3,:3]@pivot
 return a
def pose(bone,frames,t):
 # Evaluate only the numeric tracks of the mob's own Bedrock clip.
 frame=frames.get(bone['name'],{})
 def sample(name,base):
  v=frame.get(name,base)
  if isinstance(v,dict):
   keys=sorted((float(key),value) for key,value in v.items())
   x,y=zip(*keys)
   values=[k.get('post',k.get('pre')) if isinstance(k,dict) else k for k in y]
   v=[np.interp(t,x,np.asarray(col,float)) for col in zip(*values)]
  return np.broadcast_to(np.asarray(v,float),(3,))
 m=matrix(dict(bone,rotation=sample('rotation',[0,0,0])+bone.get('rotation',[0,0,0])))
 scale=sample('scale',[1,1,1])
 m[:3,3]+=m[:3,:3]@((1-scale)*bone.get('pivot',[0,0,0]))+sample('position',[0,0,0])
 m[:3,:3]*=scale
 return m

def project(name,key,yaw=-23,up=10,frames=None,t=0):
 entity=next(R.glob('*/entity/'+name+'.entity.json'))
 root=entity.parent.parent
 e=load(entity)['minecraft:client_entity']['description']
 geos={g['description']['identifier']:g for p in root.glob('models/entity/**/*.json') for g in load(p).get('minecraft:geometry',[])}
 for p in root.glob('models/entity/*.json'):
  for ident,entry in load(p).items():
   if ident.startswith('geometry.'):
    geos[ident]=dict(entry,description={'texture_width':entry.get('texturewidth',64),'texture_height':entry.get('textureheight',32)})
 faces=[]
 # View from the negative Z side, at a slight elevation.
 view=Rotation.from_euler('yx',[yaw,-up],degrees=True).as_matrix()
 for channel in ['default','surface','veins','filaments','gills','white','white_glow']:
  geo=geos.get(e['geometry'].get(channel))
  if not geo:continue
  file=root/(e['textures'].get(channel,next(iter(e['textures'].values())))+'.png')
  if not file.exists():file=file.with_suffix('.tga')
  if not file.exists():continue
  texture=np.asarray(Image.open(file).convert('RGBA'))
  if file.suffix=='.tga' and channel!='white_glow':
   texture=texture.copy();texture[:,:,3]=255
  if key=='ghostskull' and channel in ('default','surface'):
   # A guide portrait is opaque on parchment. Shade the inner robe like its outer folds.
   texture=texture.copy()
   tone=texture[:,:,:3].mean(axis=2,keepdims=True)
   texture[:,:,:3]=np.clip(np.maximum(texture[:,:,:3],tone*.39+[89,94,104]),0,255)
  meta=geo['description']
  scale=np.array([texture.shape[1]/meta.get('texture_width',64),texture.shape[0]/meta.get('texture_height',64)])
  bones={o['name']:o for o in geo['bones']}
  from functools import lru_cache
  @lru_cache(None)
  def world_matrix(key):
   b=bones[key]
   m=pose(b,frames,t) if frames else matrix(b)
   return world_matrix(b['parent'])@m if b.get('parent')in bones else m
  for bone in bones.values():
   mat=world_matrix(bone['name'])
   for c in bone.get('cubes',[]):
    x,y,z=c['size'];uv=c.get('uv',[0,0]);a=c.get('inflate',0)
    if isinstance(uv,list):
     u,v=uv
     uv={k:{'uv':[i,j],'uv_size':[w,h]} for k,i,j,w,h in [('north',u+z,v+z,x,y),('east',u,v+z,z,y),('west',u+x+z,v+z,z,y),('south',u+x+z*2,v+z,x,y),('up',u+z,v,x,z),('down',u+z+x,v,x,z)]}
    verts=np.array([[i,j,k] for k in (0,1) for j in (1,0) for i in (1,0)],float)
    verts=np.array(c['origin'])-a+verts*(np.array(c['size'])+2*a)
    m=mat@matrix(c)
    verts=(verts@m[:3,:3].T+m[:3,3])@view.T
    verts[:,0:2]*=-1
    for side,ids in [('north',[0,1,2]),('east',[4,0,6]),('west',[1,5,3]),('south',[5,4,7]),('up',[4,5,0]),('down',[2,3,6])]:
     if side not in uv:continue
     q=verts[ids]
     normal=np.cross(q[1]-q[0],q[2]-q[0])
     if normal[2]<1e-7:continue
     light=1.15+.34*np.dot(normal/np.linalg.norm(normal),[-.3,.8,.12])
     faces.append((q,texture,np.array(uv[side]['uv'])*scale,np.array(uv[side].get('uv_size',[1,1]))*scale,light if channel in ('surface','default') else 1.6))
 if not faces:raise ValueError(name)
 corners=np.concatenate([np.array([*q,q[1]+q[2]-q[0]]) for q,*_ in faces])
 return faces,corners

def paint(faces,corners):
 N=224;extent=np.ptp(corners,axis=0);center=corners.min(0)+extent/2
 zbuf=np.full((N,N),1e9); pixels=np.zeros((N,N,4),np.uint8)
 for q,tex,uv,size,light in faces:
  a,b,c=(q-center)*((N-12)/max(extent[:2]))+N/2
  low=np.floor(np.minimum.reduce([a,b,c,b+c-a])).astype(int);high=np.ceil(np.maximum.reduce([a,b,c,b+c-a])).astype(int)
  yy,xx=np.mgrid[low[1]:high[1],low[0]:high[0]]
  s,t=np.linalg.inv(np.column_stack([b-a,c-a])[:2])@np.vstack([xx.ravel()+.5-a[0],yy.ravel()+.5-a[1]])
  x=xx.ravel();y=yy.ravel()
  z=a[2]+s*(b[2]-a[2])+t*(c[2]-a[2])
  u,v=np.floor(uv[:,None]+np.array([s,t])*size[:,None]).astype(int)
  col=tex[v.clip(0,len(tex)-1),u.clip(0,tex.shape[1]-1)]
  pick=(s>=0)&(s<=1)&(t>=0)&(t<=1)&(z<=zbuf[y,x]+.02)&(col[:,3]>18)
  x=x[pick];y=y[pick];zbuf[y,x]=z[pick]
  pixels[y,x,:3]=np.clip(col[pick,:3]*light+7,0,255)
  pixels[y,x,3]=np.maximum(218,col[pick,3])
 im=Image.fromarray(pixels).resize((112,112),Image.Resampling.LANCZOS)
 outline=Image.new('RGBA',im.size,(246,209,149,0))
 outline.putalpha(im.getchannel('A').filter(ImageFilter.MaxFilter(3)).point(lambda n:n*.8))
 outline.alpha_composite(im)
 return outline

# Single lightweight strip per entry. Keep the camera and scale stable throughout.
CLIPS={'thermal':'scream','beetle':'listen','ghostskull':'glide','shadow':'attack_double',
       'jaw':'alarm','tendrils':'feel','coloso':'idle','impostor':'inspect'}
def bake(name,key,yaw=-23,up=10):
 paint(*project(name,key,yaw,up)).save(OUT/('mob_'+key+'.png'))
 folder=next(R.glob('*/entity/'+name+'.entity.json')).parent.parent
 anim=next((a for f in folder.glob('animations/*.json') for k,a in load(f)['animations'].items()
            if k.split('.')[-1]==CLIPS.get(key)),None)
 if not anim and key in CLIPS:raise KeyError(key)
 frames=[]
 count,size=20,102
 for i in range(count):
  if anim:
   frames.append(project(name,key,yaw,up,anim['bones'],anim['animation_length']*i/count))
  else:
   # Variant walk uses query-driven Molang. Drive the same diagonal leg pairs here.
   phase=2*math.pi*i/count
   step={'leg'+str(j):{'rotation':[math.sin(phase)*27*(1 if j in (0,3) else -1),0,0]} for j in range(4)}
   step['head']={'rotation':[0,math.sin(phase)*14,0]}
   frames.append(project(name,key,yaw,up,step))
 corners=np.concatenate([p for _,p in frames])
 out=Image.new('RGBA',(count*size,size))
 for i,(faces,_) in enumerate(frames):
  frame=paint(faces,corners).resize((size,size),Image.Resampling.LANCZOS)
  out.paste(frame,(i*size,0))
 out.save(OUT/('motion_'+key+'.png'))
def run():
 for args in [('apagavelas','ghostskull'),('thermal_creeper','thermal'),('rastreador','beetle',-39,22),('palpador','tendrils'),('shadow_boss','shadow'),('coloso_pasivo','coloso'),('garganta_abierta','jaw'),('impostor','impostor')]:
  bake(*args)
 for name in ['magma','ender','ghost','mummy','sculk','skeleton']:
  bake(name+'_creeper',name)
 silhouettes(OUT.glob('mob_*.png'))

def silhouettes(paths):
 for p in paths:
  mask=Image.open(p).getchannel('A').resize((34,34)).point(lambda v:255 if v>60 else 0)
  im=Image.new('RGBA',(38,38));im.paste('#aa8f6b',(2,2,36,36),mask.filter(ImageFilter.MaxFilter(3)));im.paste('#181624',(2,2,36,36),mask)
  mark=['01110','11011','00011','00110','00100','00000','00100']
  draw=ImageDraw.Draw(im)
  for y,row in enumerate(mark):
   for x,ch in enumerate(row):
    if ch=='1':draw.rectangle([11+x*3,8+y*3,13+x*3,10+y*3],fill='#ffe7af')
  im.save(p.with_name('locked_'+p.name))
if __name__=='__main__':run()
