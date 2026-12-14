"""Build a terrain-only delta for previously backed up El Pasado worlds.
Never point at live data. Source, samples and destination are disposable copies.
"""
import argparse, struct, json, hashlib, collections, zipfile
from past_terrain import NBT, root as nbt, load_leveldb, DISABLED_BLOCKS, block_entities
import numpy as np
from pathlib import Path
import functools, math

PAST=1000
BASES={'B':(-2007,-263,828),'D':(-1055,-1771,291)}
def key(d,x,z,t=47,y=None):return struct.pack('<ii',x,z)+(struct.pack('<i',d) if d else b'')+bytes([t])+ (struct.pack('b',y) if y is not None else b'')
def layers(dat):
 r=NBT(dat);ver=r.num('B');n=r.num('B');assert ver in [8,9]
 if ver==9:r.take(1)
 for _ in range(n):
  b=r.num('B')>>1
  if b:
   w=32//b
   words=np.frombuffer(r.take(((4096+w-1)//w)*4),dtype='<u4')
   a=((words[:,None]>>np.arange(0,w*b,b,dtype=np.uint32))&((1<<b)-1)).flatten()[:4096].astype('i2')
  else:a=np.zeros(4096,'i2')
  count=1 if not b and r.data[r.i]==10 else r.num('i')
  pal=[r.root()[1] for i in range(count)]
  yield a.reshape(16,16,16).transpose(0,2,1),pal
 assert r.i==len(dat)
def ident(n):return n['name'][1].removeprefix('minecraft:')
class Map:
 def __init__(self,path,project):
  self.p=path;assert path.resolve().is_relative_to(Path('.local').resolve()) and (path/'db/CURRENT').exists()
  self.db=load_leveldb(project)(str(path/'db'))
  self.m={}
 def get(self,k):
  try:return self.db.get(k)
  except (KeyError,UnicodeDecodeError):return None
 @functools.lru_cache(350)
 def read(self,d,x,y,z):
  dat=self.get(key(d,x,z,47,y))
  if dat:return next(layers(dat),None)
 def block(self,d,x,y,z):
  q=self.read(d,x//16,y//16,z//16)
  if q is None:return {'name':(8,'minecraft:air'),'states':(10,{})}
  a,p=q
  return p[a[x%16,y%16,z%16]]
 def name(self,*args):return ident(self.block(*args))
 def close(self):self.db.close()

def packed(planes,y):
 result=bytearray([9,len(planes),y&255])
 for arr,pal in planes:
  bits=next(b for b in (1,2,3,4,5,6,8,16) if 1<<b>=len(pal))
  result.append(2*bits)
  w=32//bits
  cells=arr.transpose(0,2,1).flatten().astype('<u4')
  values=np.pad(cells,(0,-len(cells)%w)).reshape(-1,w)
  words=np.bitwise_or.reduce(values<<np.arange(0,w*bits,bits,dtype=np.uint32),axis=1)
  result.extend(words.astype('<u4').tobytes())
  result.extend(struct.pack('<i',len(pal)))
  for item in pal:result.extend(nbt('',item))
 return bytes(result)

def tile(name,states=None):
 return {'name':(8,('' if ':' in name else 'minecraft:')+name),'states':(10,states or {}),'version':(3,18168865)}

def rewrite(dat,y,updates,stats):
 if not updates and not any(t in dat for t in (b':portal',b':end_portal',b'end_gateway',b'command_block')):return dat
 planes=list(layers(dat))
 for i,(a,pal) in enumerate(planes):
  for n,block in enumerate(pal):
   if block['name'][1] in DISABLED_BLOCKS:
    name=ident(block)
    stats[name]+=int(np.sum(a==n))
    if name=='portal':
     axis=block['states'][1]['portal_axis'][1]
     assert axis in ('x','z')
     pal[n]=tile('warland:paso_recuerdo_'+axis)
    else:pal[n]=tile('obsidian')
  for pos,value in updates.items():
   target=value if not i else tile('air')
   if target not in pal:pal.append(target)
   a[pos]=pal.index(target)
 result=packed(planes,y)
 assert all(np.array_equal(a,b) and p==q for (a,p),(b,q) in zip(planes,layers(result),strict=True))
 return result

def paths():
 # The original main line, the bedroom of the two disabled gates, the finished leg and bypass.
 walk={(x,z) for x in range(-135,31) for z in (-97,-96)}
 walk.update((x,z) for x in (-135,-134) for z in range(-222,-29))
 walk.update((x,z) for x in range(-135,-111) for z in (-126,-125))
 walk.update((x,z) for x in range(-350,-133) for z in (-31,-30))
 walk.update((x,z) for x in range(-265,-254) for z in (-34,-33))
 walk.update((x,z) for x in (-265,-264,-256,-255) for z in (-32,))
 return walk

def tunnel():
 walk=paths()
 chunks={(i//16,j//16)for x,z in walk for i in [x-4,x+4]for j in [z-4,z+4]}
 chunks.update((i//16,j//16)for i in range(-116,-102)for j in range(-130,-119))
 edits=collections.defaultdict(dict)
 def put(x,y,z,t):
  edits[x//16,z//16,y//16][x%16,y%16,z%16]=tile(t) if isinstance(t,str) else t
 # Every six blocks a stripped spruce post and every other post a ceiling lantern.
 finish={(x,z)for x,z in walk if z>=-93}
 def phase(x,z):return (z+91)%12 if x>=-135 and z<-31 else (x+139)%12
 for x,z in sorted(finish):
  for dx,dz,direction in ((-1,0,1),(1,0,0),(0,-1,3),(0,1,2)):
   i,j=x+dx,z+dz
   if (i,j)in walk or (i,j)in [(-259,-29),(-260,-29),(-260,-32),(-350,-29),(-350,-32)]:continue
   post=phase(x,z)%6==0 or (j==-32 and -263<=i<=-257)
   for y in (115,116,117):
    if post:v=tile('stripped_spruce_log',{'pillar_axis':(8,'y')})
    elif y==116:v=tile('air')
    else:v=tile('stone_brick_stairs',{'weirdo_direction':(3,direction),'upside_down_bit':(1,int(y==117))})
    put(i,y,j,v)
   put(i,118,j,'spruce_planks')
   if (i+dx,j+dz)not in walk and (i+dx,j+dz)not in [(-259,-29),(-260,-29),(-260,-32),(-350,-29),(-350,-32)]:
    put(i+dx,116,j+dz,'oak_planks')
  if x in (-260,-350) and z in (-30,-31):continue
  put(x,114,z,'packed_ice' if (x+z)%2==0 else 'blue_ice')
  for y in (115,116,117):put(x,y,z,'air')
  pos=phase(x,z)
  put(x,118,z,'glowstone' if pos==0 else 'spruce_planks' if pos in (1,11) else 'cobbled_deepslate')
 # Boards behind the original wall sign. Do not overwrite the sign itself.
 put(-259,116,-28,'oak_planks')
 # Keep the original El Reino sign & approach and cap the disused forward leg of the turn.
 for x in (-135,-134):
  for y in (115,116,117):put(x,y,-29,'spruce_planks')
 return chunks,edits

def circle(cx,cz,r):
 # One perimeter buffer, including the diagonal half of a chunk.
 return {(x,z)for x in range((cx-r-32)//16,(cx+r+32)//16+1)for z in range((cz-r-32)//16,(cz+r+32)//16+1)
         if math.hypot(x*16+8-cx,z*16+8-cz)<=r+22}

def write_sector(zf,name,maps,chunks,edits,stats):
 dim=int(name=='ice')
 for x,z in sorted(chunks):
  def k(t,sy=None):return key(dim,x,z,t,sy)
  options=[m for m in maps if m.get(k(47,7 if dim else -4))and (dim or any(m.get(k(47,sy)) for sy in (0,1,2,3,4))) and m.get(k(44))]
  if not options:
   stats['missing']+=1
   if stats['missing']<6:print('missing',name,x,z)
   continue
  m=options[0]
  stats[name+('_original' if m is maps[0] else '_generated')]+=1
  batch=bytearray()
  def add(t,v,y=None):
   if v:
    batch.extend(struct.pack('<BbI',t,y or 0,len(v)))
    batch.extend(v)
    stats['records']+=1
  for t in (43,44,45,49,54):
   v=m.get(k(t))
   if t==49 and v:
    v=block_entities(v,0)
    # Only retain block entities belonging to the vertical slice and untouched cells.
    r=NBT(v);keep=[]
    while r.i<len(v):
     label,obj=r.root()
     xx,yy,zz=(obj[axis][1]for axis in 'xyz')
     if dim and (yy<96 or yy>=128 or (xx%16,yy%16,zz%16)in edits.get((x,z,yy//16),{})):continue
     if obj.get('id',(0,''))[1]=='StructureBlock':continue
     keep.append(nbt(label,obj))
    v=b''.join(keep)
   add(t,v)
  for y in (range(6,8) if dim else range(-4,20)):
   v=m.get(k(47,y))
   if v:add(47,rewrite(v,y,edits.get((x,z,y),{}),stats),y)
  zf.writestr(f'{name}/{x}_{z}',batch)

def build(project,folder,samples,dest):
 assert not dest.exists()
 maps=[Map(folder,project)]+[Map(s,project)for s in samples]
 try:
  seed=NBT((folder/'level.dat').read_bytes()[8:]).root()[1]['RandomSeed'][1]
  for s in samples:assert NBT((s/'level.dat').read_bytes()[8:]).root()[1]['RandomSeed'][1]==seed
  stats=collections.Counter()
  tmp=dest.with_suffix('.partial')
  with zipfile.ZipFile(tmp,'w',zipfile.ZIP_DEFLATED,compresslevel=2)as zf:
   chunks,edits=tunnel()
   assert all((x,z) in chunks for x,z,y in edits)
   write_sector(zf,'ice',maps[:1],chunks,edits,stats)
   for name,center in BASES.items():
    write_sector(zf,name,maps,circle(*center),{},stats)
    print(stats,flush=True)
   assert not stats['missing'],stats
   zf.writestr('summary.json',json.dumps(dict(stats)))
  tmp.rename(dest)
 finally:
  for m in maps:m.close()

def sector_records(zf):
 allowed={k:circle(*v) for k,v in BASES.items()}
 allowed['ice']=tunnel()[0]
 for entry in zf.namelist():
  if entry=='summary.json':continue
  name,pos=entry.split('/')
  x,z=map(int,pos.split('_'))
  allowed[name].remove((x,z))
  raw=zf.read(entry)
  i=0
  while i<len(raw):
   t,y,n=struct.unpack_from('<BbI',raw,i);i+=6
   assert t in (43,44,45,47,49,54) and i+n<=len(raw)
   yield key(PAST,x,z,t,y if t==47 else None),raw[i:i+n]
   i+=n
 assert not any(allowed.values())

def doorway(m):
 for x in (212,1236):
  for y in (3,4):
   k=key(PAST,x//16,-782//16,47,y)
   edits={}
   for yy in range(max(y*16,63),min(67,(y+1)*16)):
    for z in range(-783,-779):
     assert m.name(PAST,x,yy,z) in ('obsidian','warland:paso_recuerdo_z'),(x,yy,z)
     edits[x%16,yy%16,z%16]=tile('warland:paso_recuerdo_z')
   yield k,rewrite(m.get(k),y,edits,collections.Counter())

def apply(project,stage,delta):
 assert (stage/'.warland-past-stage').is_file() and stage.resolve().is_relative_to(Path('.local').resolve())
 m=Map(stage,project)
 try:
  doors=dict(doorway(m))
  with zipfile.ZipFile(delta)as zf:
   # Never silently overwrite existing construction.
   stats=json.loads(zf.read('summary.json'))
   count=0
   seen=set()
   for k,v in sector_records(zf):
    assert k not in seen and not m.get(k),('existing',k.hex())
    seen.add(k);count+=1
   assert count==stats['records']
   batch={}
   for k,v in sector_records(zf):
    batch[k]=v
    if len(batch)>=1024:m.db.put_batch(batch);batch={}
   m.db.put_batch({**batch,**doors})
   for k,v in sector_records(zf):assert m.get(k)==v
   assert all(m.get(k)==v for k,v in doors.items())
   print('Verified',count,'new records plus four door sections',flush=True)
 finally:m.close()

def audit(project,stage):
 m=Map(stage,project)
 try:
  def n(x,y,z):return m.name(PAST,x,y,z)
  walk=paths()
  obstacles=[(x,z,n(x,y,z)) for x,z in sorted(walk) for y in (115,116) if n(x,y,z) not in ('air','warland:paso_recuerdo_x','warland:paso_recuerdo_z','wall_sign','torch','polished_blackstone_button','standing_sign')]
  print('obstacles',len(obstacles),obstacles[:15])
  holes=[(x,z)for x,z in walk if n(x,114,z)in ('air','lava','water')]
  assert not holes,holes[:10]
  for x,y,z in [(214,63,-782),(1238,63,-782),(28,115,-96),(-134,115,-221),(-1055,-45,-1771),(-258,115,-31),(-348,115,-31),(-2007,64,-265),(-2803,63,-233)]:
   assert n(x,y-1,z)not in ('air','lava','water')and n(x,y,z)==n(x,y+1,z)=='air',(x,y,z,n(x,y,z))
  for x,y,z in [(212,63,-782),(1236,63,-782),(30,115,-96),(-112,115,-125),(-110,115,-123),(-135,115,-222),(-260,115,-31),(-350,115,-31),(-1054,-45,-1767),(-2007,65,-263),(-2805,63,-233)]:
   assert n(x,y,z).startswith('warland:paso_recuerdo_'),(x,y,z,n(x,y,z))
  for x,z,label in [(-134,-95,'El Reino'),(-259,-29,'Base')]:
   assert label.encode() in m.get(key(PAST,x//16,z//16,49)),label
  print('walk',len(walk),'floor ok, signs ok, both timelines, 9 arrivals, 11 panels')
  return obstacles
 finally:m.close()

if __name__=='__main__':
 parser=argparse.ArgumentParser(description=__doc__)
 parser.add_argument('action',choices=['build','apply','audit'])
 parser.add_argument('--project',required=True,type=Path)
 parser.add_argument('--stage',type=Path)
 parser.add_argument('--source',type=Path)
 parser.add_argument('--sample',type=Path,action='append')
 parser.add_argument('--delta',type=Path)
 args=parser.parse_args()
 if args.action=='build':build(args.project,args.source,args.sample,args.delta)
 else:
  if args.action=='apply':apply(args.project,args.stage,args.delta)
  assert not audit(args.project,args.stage)
