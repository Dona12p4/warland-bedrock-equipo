"""Original 48px landscape miniatures for both routes to Umbral destinations."""
from pathlib import Path
from PIL import Image,ImageDraw
import random,math
folder=Path(__file__).resolve().parents[1]/'packs/resource_packs/WARLAND_Cajero_RP/textures/ui/bitacora'
themes={
 'umbral': ('El Umbral','101a33 465d8c 79bce0 ecffff'),
 'cuevas': ('Cuevas del Umbral','231742 6c4a90 45cce3 fff4bc'),
 'roots': ('Raicero Resonante','2c1a21 975333 f0a34d fff2ab'),
 'ash': ('Cuenca de Ceniza','312332 794242 ff6325 ffd16c'),
 'silent': ('Hondonada Silente','061629 0a485c 1cb4b3 a0ffef'),
 'watch': ('Bosque de las Miradas','1c1133 573579 bd6cdb ffd0f3'),
 'sepulcher': ('Sepulcro de Niebla','1c2633 617985 adcfc4 effff5'),
 'garden': ('Jardín de Esporas','112a32 266c55 f88039 fff792'),
 'pool': ('Pozas de Fulgor','0a1c44 185b98 0bcbfc a7ffff'),
 'opal': ('Bóveda de Nácar','231637 784796 cf80fe fff3fd')
}
def draw(key):
 rng=random.Random(key)
 back,mid,glow,light=['#'+x for x in themes[key][1].split()]
 black='#090e1d'
 im=Image.new('RGBA',(48,48));d=ImageDraw.Draw(im)
 def box(x,y,w,h,c):d.rectangle((x,y,x+w-1,y+h-1),fill=c)
 def path(xys,c,w=1):d.line(xys,fill=c,width=w)
 def step(x,y,w,h,c):
  box(x+2,y,w-4,h,c);box(x,y+2,w,h-4,c)
 def stone(x,y,w,h,c=black,edge=mid):
  box(x,y,w,h,c);box(x,y,w,1,edge)
  if w>3 and h>3:box(x+1,y+1,w//2,1,edge)
 def tree(x,y,h,w=4):
  box(x-w//2,y-h,w,h,black);box(x-w//2,y-h,1,h,mid)
  for sign in (-1,1):
   for j in range(4):
    box(x+sign*(j*2)-2,y-h+5-j*2,5,3,black)
    box(x+sign*(j*2)-3,y-h-3,7,5,black)
   for dx in (3,6,8):box(x+dx*sign,y-h,1,rng.randrange(2,10),black)
   path([(x,y-5),(x+sign*4,y),(x+sign*7,y)],black,2)
 def cap(x,y,s,c=glow,l=light):
  box(x-s//4,y-s*2,s//2+1,s*2,mid);box(x-s//4,y-s*2,2,s*2,l)
  box(x-s,y-s*2,2*s+1,2,c);box(x-s+1,y-s*2+2,2*s-1,2,l)
  box(x-s+2,y-s*2-3,2*s-3,4,c);box(x-s//2,y-s*2-5,s+1,3,c)
  box(x-2,y-s*2-4,2,2,l);box(x+2,y-s*2-2,2,2,l)
 def shard(x,y,h,w,c=glow,l=light):
  for j in range(h):
   r=min(w,(h-j)//2)
   box(x-r,y-j,r*2+1,1,mid);box(x-r,y-j,r+1,1,c);box(x-r,y-j,1,1,l)
  box(x-1,y-h+3,2,2,l)
 step(0,0,48,48,black);step(2,2,44,44,back)
 for x in range(2,46,3):
  y=rng.randrange(17,31);box(x,y,min(3,46-x),42-y,mid)
 for x in range(2,46,4):
  h=rng.randrange(3,9)+(7 if x<9 or x>37 else 0)
  box(x,2,4,h,black);box(x+2,2,1,h+3,black)
 for i in range(28):
  x,y=rng.randrange(4,43),rng.randrange(9,30)
  box(x,y,1,1,rng.choice([mid,mid,glow]))
 box(2,32,44,14,black)
 for j in range(3):
  for x in range(2,43,5): stone(x,31+j*4+rng.randrange(-2,3),5,5,back,mid)
 if key in ('umbral','watch'):
  tree(8,37,26);tree(38,35,23);tree(16,32,14,3)
  if key=='watch':
   tree(28,33,26,5)
   for x,y in [(6,20),(20,25),(32,15),(32,33),(11,38)]:
    box(x-1,y-1,8,4,black)
    for a in (0,4):box(x+a,y,2,2,glow);box(x+a,y,1,2,light)
  else:
   for j in range(9):
    x=25+round(4*math.sin(j*.83));y=27+j*2
    box(x-j,y,2*j+3,2,mid);box(x-j,y,3+j//2,1,glow)
   for x,y in [(6,28),(34,23),(19,10)]:box(x,y,2,3,glow);box(x,y,1,2,light)
   box(24,12,2,15,glow);box(23,20,4,4,light)
 elif key=='roots':
  for x,sgn in [(8,1),(40,-1),(18,1)]:
   y=36 if x!=18 else 29
   xys=[(x,4),(x+4*sgn,12),(x,19),(x,25),(x+7*sgn,y-3),(x+14*sgn,y)]
   path(xys,black,8);path(xys,mid,5);path(xys,glow,1)
   path([(x,24),(x-4*sgn,31),(x-5*sgn,39)],mid,3)
  for x,y in [(27,10),(6,32),(32,27),(17,39)]:
   box(x,y-7,1,8,mid);box(x-1,y,3,3,glow);box(x,y+1,2,2,light)
 elif key=='silent':
  for x,y,s in [(4,30,2),(28,34,2),(14,39,4)]:
   stone(x,y-s*2,4*s,s*2,black,glow)
   for z in [x+1,x+s*4-3]:
    path([(z,y-s*2),(z,y-3*s),(z+(-2 if z<x+2*s else 2),y-4*s)],glow,2)
    box(z,y-3*s,2,2,light)
   for z in range(1,4):box(x+s*z,y-s,s//2,2,glow)
  for _ in range(40):box(rng.randrange(4,44),rng.randrange(32,44),1,1,glow)
 elif key=='ash':
  for x,y,h in [(6,31,11),(15,33,20),(31,31,10),(36,35,18)]:
   stone(x-2,y-h,7,h);stone(x-3,y-h,9,3,mid,glow);box(x,y-h,3,1,light)
   box(x+1,y-h+4,1,h//2,glow)
   for j in range(4):box(x+rng.randrange(0,4),y-h-j*2-1,1,1,light)
  path([(26,29),(20,33),(34,36),(17,40),(23,44)],glow,4);path([(26,29),(20,33),(34,36),(17,40),(23,44)],light,1)
 elif key=='sepulcher':
  for x,y in [(5,26),(31,25),(13,35)]:
   for a in (0,11):stone(x+a,y-13,4,14);stone(x+a-1,y-14,6,2,mid,glow)
   stone(x-1,y-18,17,4,black,glow);stone(x+2,y-20,11,2,mid,glow)
   box(x+7,y-12,1,5,light)
  for x,y,w in [(4,24,12),(26,29,17),(8,36,19),(19,41,20)]:box(x,y,w,1,glow);box(x+3,y+1,w-7,1,light)
 elif key=='garden':
  for x,y,s in [(8,32,5),(33,33,7),(18,39,10),(38,41,5),(7,42,4)]:cap(x,y,s)
  for _ in range(35):box(rng.randint(4,43),rng.randint(9,41),1,1,light)
 elif key=='opal':
  for x,y,h,w in [(7,32,11,3),(33,34,20,4),(16,37,24,5),(25,39,13,4),(39,40,9,3),(8,42,7,2)]:
   shard(x,y,h,w)
  for x,h in [(10,6),(22,12),(30,7),(36,11)]:
   for y in range(h):
    r=(h-y)//3;box(x-r,4+y,2*r+1,1,glow);box(x,4+y,1,1,light)
 elif key=='pool':
  for i in range(3):
   x=6+i*4;y=34-i*6;w=36-i*8
   step(x,y,w,8,glow);step(x+2,y,w-4,6,mid);box(x+5,y+2,w//3,1,light)
   if i:box(x+w//2,y+5,4,5,glow);box(x+w//2,y+5,1,5,light)
  for x,h in [(17,12),(21,7),(29,12)]:shard(x,22,h,2)
  cap(8,40,5);cap(37,37,4)
 else:
  cap(13,38,8,'#ff8840','#fff394');shard(31,36,22,5,'#cb86fa','#ffe4ff');shard(39,38,11,3)
  for j in range(3):box(9+j*4,38+2*j,26-j*7,1,glow)
 # Clip formations to the inset frame.
 mask=Image.new('1',im.size);m=ImageDraw.Draw(mask)
 m.rectangle([4,2,43,45],fill=1);m.rectangle([2,4,45,43],fill=1)
 frame=Image.new('RGBA',im.size);f=ImageDraw.Draw(frame)
 f.rectangle([3,0,44,47],fill=black);f.rectangle([0,3,47,44],fill=black);f.rectangle([1,1,46,46],fill=black)
 frame.paste(im,mask=mask)
 return frame
if __name__=='__main__':
 for key in themes:draw(key).save(folder/('viaje_'+key+'.png'))
