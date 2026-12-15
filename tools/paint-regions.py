"""Render original pixel icons for WARLAND's five Umbral regions and three underground rooms."""
from pathlib import Path
from PIL import Image, ImageDraw

folder=Path(__file__).resolve().parents[1]/'packs/resource_packs/WARLAND_Cajero_RP/textures/ui/bitacora'
schemes={
 'roots':'141321 312034 593144 874638 c47445 f7b565 97d9ac',
 'ash':'1d1a2b 3a3044 5a4956 884c46 d87541 ffc365 ffe795',
 'silent':'0b1529 142642 143f62 216489 2b9faf 48eee1 afecff',
 'watch':'0c111e 171731 332454 513c76 804dbe eb6adb ffe0fc',
 'sepulcher':'17162a 292b41 414767 5e688a 889bb5 c1d9ed b7fff2',
 'garden':'141724 242241 30485e 327069 70ccab fbd579 ff8355',
 'pool':'0a112f 151d51 143d75 14599a 2199e3 32ecfa e1ffff',
 'opal':'151431 292363 494091 8a66bb d796ec fcdcff 8ce9ff'}
def paint(key,swatches):
 pal=['#'+v for v in swatches.split()]
 im=Image.new('RGBA',(32,32))
 draw=ImageDraw.Draw(im)
 def box(x,y,w,h,c):draw.rectangle((x,y,x+w-1,y+h-1),fill=pal[c])
 def dot(x,y,c):box(x,y,1,1,c)
 for inset in (0,1,2):box(3-inset,1+inset,26+inset*2,30-inset*2,0)
 box(3,3,26,24,1);box(4,6,24,16,2);box(7,10,18,10,3)
 for x in range(3,29,2):
  base=20+(x*x%7)//2
  box(x,base,2,28-base,0);box(x,base,2,1,3)
  if key in ('garden','pool','opal','silent'):
   box(x,3,2,1+(x*x%9),0)
   box(x,4+(x*x%9),2,1,2)
 for x,y in [(6,15),(19,8),(13,14),(22,11),(23,17),(9,6),(12,18)]:dot(x,y,6)
 def spire(x,y,w,h):
  for i in range(h):
   a=min(i,w//2,(h-i)//2+1);box(x-a,y-h+i,2*a+1,1,4);box(x-a,y-h+i,max(1,a),1,5);dot(x-a,y-h+i,6)
  box(x-1,y-h+2,2,2,6)
 def tree(x,y,h):
  box(x-1,y,3,h,0);box(x,y,1,h-1,1)
  for i,j in [(0,5),(2,4),(5,2)]:box(x-j,y-i,j*2+1,3,0);box(x-j,y-i,j*2+1,1,3)
 if key=='roots':
  for x,y in ((6,9),(24,12),(16,6)):
   box(x-2,y-3,5,16,1);box(x-1,y-3,2,14,4);box(x+1,y,1,12,3)
   for i in range(5):
    for k in (-1,1):box(x+k*i*2-1,11+y+i*2,3,3,3);box(x+k*i*2-1,11+y+i*2,3,1,5)
  box(13,7,6,3,6);box(14,10,3,1,5)
 if key=='ash':
  box(13,7,7,7,5);box(14,6,5,9,5)
  for i in range(7):box(10-i,13+i,13+2*i,2,1);box(10-i,13+i,5,1,4);box(18+i,13+i,3,1,3)
  for i in range(7):box(13+i%3,13+2*i,3,2,4);box(13+i%3,13+2*i,1,2,6)
  for i in range(3):box(11-2*i,10-3*i,5,3,2)
 if key=='silent':
  for x,y in ((5,12),(7,16),(10,20),(22,20),(25,16),(27,12)):
   box(x-1,y,3,26-y,0);box(x-1,y,3,1,4);box(x,y+1,1,3,3)
  for x,y in ((12,16),(17,13),(21,19)):spire(x,y+6,3,7)
  box(13,24,6,1,4)
 if key=='watch':
  for x,y in [(6,10),(23,9),(14,13),(26,16),(9,18)]:tree(x,y,24-y)
  box(9,12,14,7,1);box(12,10,8,11,1);box(11,14,10,3,5);box(13,13,6,5,6);box(15,13,2,5,0)
 if key=='sepulcher':
  for x,y in [(4,17),(21,13),(11,8)]:
   box(x,y,6,24-y,1);box(x+1,y-1,4,3,4);box(x,y,6,1,5);box(x+1,y+1,1,22-y,3);box(x+2,y+3,2,5,6)
  for x,y,n in [(4,19,12),(12,22,14),(7,24,14),(18,16,10),(5,26,10)]:box(x,y,n,1,4)
 if key=='garden':
  for x,y,w in [(21,14,5),(11,9,7),(18,20,4),(7,19,3)]:
   box(x-1,y,3,24-y,4);box(x,y,1,23-y,5)
   for i in range(0,w,2):box(x-w+i,y-i,2*(w-i)+1,2,6);box(x-w+i,y-i,1,2,5)
   box(x-w,y+1,w*2+1,1,5);box(x-1,y-2,2,2,5)
 if key=='pool':
  for y,w in [(19,6),(20,9),(22,12),(24,8),(25,6)]:box(16-w,y,w*2,2,3);box(16-w,y,w*2,1,4)
  for x,y in [(6,21),(12,25),(17,23),(19,20),(8,19),(15,21)]:box(x,y,5,1,5)
  box(11,18,10,2,1);spire(16,18,5,10);spire(24,22,3,6)
 if key=='opal':
  for x,y,h in [(7,22,10),(23,20,13),(18,22,6),(11,23,8),(16,24,17)]:spire(x,y,5,h)
  box(14,18,4,4,6);box(12,19,8,1,5)
 for x in (1,2,29,30):
  if x in (1,30):box(x,4,1,24,0)
 for x in range(32):
  for y in range(32):
   if min(x,y,31-x,31-y)<1:im.putpixel((x,y),(0,0,0,0))
 box(5,28,22,1,3)
 im.save(folder/('atlas_'+key+'.png'),optimize=True)
for key,colors in schemes.items():paint(key,colors)
