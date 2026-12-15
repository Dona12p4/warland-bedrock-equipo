"""Small Bedrock action form for the beginning of a new journey."""
from pathlib import Path
from PIL import Image,ImageDraw
from random import Random

def notice_sprite(folder):
 # One native-resolution UI skin. Titles and button labels stay native text.
 im=Image.new('RGBA',(296,174),'#0c101c')
 draw=ImageDraw.Draw(im)
 def rect(x,y,w,h,c):draw.rectangle((x,y,x+w-1,y+h-1),fill='#'+c)
 def sprite(x,y,palette,pattern):
  for v,row in enumerate(pattern.split('/')):
   for u,digit in enumerate(row):
    if digit!='.':rect(x+u,y+v,1,1,palette[int(digit)])
 rect(1,1,294,172,'4a4956')
 rect(2,2,292,170,'151827')
 for x in [1,288]:
  for y in [1,165]:
   rect(x,y+(7 if y>100 else 0),7,1,'c89955')
   rect(x+(6 if x>200 else 0),y,1,8,'c89955')
 # Dusk behind the wordmark.
 for n,c in enumerate(('101326','141933','191f3c','1e2849','27335b','32426a','46517b','72566b','b57962')):
  rect(2,2+4*n,292,4,c)
 r=Random(56)
 for _ in range(82):
  x,y=r.randrange(3,293),r.randrange(3,28)
  rect(x,y,1,1,r.choice(['7285a4','bcc9dd','585e88']))
 for x,y in ((54,12),(239,18),(222,7),(77,22)):
  rect(x-1,y,3,1,'7c93b6');rect(x,y-1,1,3,'96a9cc');rect(x,y,1,1,'fff8de')
 for j,c in enumerate(('303656','21283d','151827')):
  h=0
  for x in range(2,294,3):
   h=max(-3,min(4,h+r.choice((-2,-1,0,1,2))))
   size=max(2,round((abs(x-148)/146)**2*(20-3*j))+8-j*3+h)
   rect(x,38-size,min(3,294-x),size,c)
 for x in [12,262,273,34,60,23,284,244,256,41]:
  top=r.randrange(15,28) if x<30 or x>260 else r.randrange(24,30)
  rect(x,top,1,38-top,'151827')
  for i in range(3):rect(x-1-i,top+3+3*i,3+2*i,4,'151827')
 # Separators, sun, headphones and a small amber warning glyph.
 rect(14,68,268,1,'323443')
 rect(14,117,268,1,'323443')
 sprite(16,45,['bd7339','ffbb42','ffe790','ffffd9'],
  '.......22....../.......11....../..22........22./..11...00...11./.....122221..../....12233321.../....12333321.../21.0233333320.12/21.0233333320.12/....12333321.../....12233321.../.....122221..../..11...00...11./..22........22./.......11....../.......22......')
 sprite(15,84,['26435e','529cc3','83dcfa','d3faff'],
  '.....33333333...../...332222222233.../..32..........23../.32............23./.21............12./32..............23/21..............12/21..33......33..12/213322......223312/213222......222312/123212......212321/.23212......21232./.12212......21221./..1201......1021../....00......00....')
 sprite(21,124,['ffc460','281c23'],'....00..../....00..../...0000.../...0110.../..001100../..001100../.00000000./.00011000./0000000000')
 im.save(folder/'journey.png',optimize=True)

def add_notice(data,ui):
 box,ctrl,actions,button,bind,view,gate,image,label,centered=[ui[k] for k in
  ('box','ctrl','actions','button','bind','view','gate','image','label','centered')]
 folder=ui['RP']/ui['TEX']
 notice_sprite(folder)
 title='WARLAND · Antes de empezar'
 routes=data['route']['controls']
 expr=routes[0]['normal@server_form.long_form']['bindings'][1]
 expr['source_property_name']="("+expr['source_property_name']+" and (not (#title_text = '"+title+"')))"
 routes.append(ctrl('notice@warland_book.notice',{'visible':False,'bindings':gate("(#title_text = '"+title+"')")}))
 def line(name,text,x,y,c):
  return ctrl(name,{**label(text,x,y,284-x,11),'color':c})
 gold=[1,.78,.4];ice=[.52,.88,1];white=[.97,.97,1]
 controls=[
  ctrl('sky',image('journey',0,0,296,174)),
  ctrl('logo',image('logo',94,5,108,22,3)),
  ctrl('heading',{**centered('ANTES DE EMPEZAR',43,28,210,10),'color':[1,.9,.73]}),
  line('video','Video',42,42,gold),
  line('brightness','Brillo al 100 % y HUD visible.',42,54,white),
  line('audio','Audio',42,74,ice),
  line('channels','Activa Audio ambiental, Efectos de sonido,',42,85,white),
  line('weather','Clima y Jugadores.',42,95,white),
  line('headphones','Usa audífonos a un volumen cómodo.',42,105,white),
  line('warning','La introducción incluye destellos y truenos.',36,124,gold),
  ctrl('choices',actions(0,141,296,24,'notice_choice'))]
 data['notice']={'type':'panel','size':[296,174],'layer':8,'controls':controls}
 choices=[]
 for i,(name,caption,x) in enumerate([('start','Empezar',152),('settings','Ajustar primero',12)]):
  hit=button(0,0,132,24,6+i)
  hit['controls'][-1]['caption']['offset']=[1,7]
  choices.append(ctrl(name,{**box(x,-i,132,24),'visible':False,
   'bindings':[bind('#form_button_text'),view("(#form_button_text = '"+caption+"')")],
   'controls':[ctrl('press',hit)]}))
 data['notice_choice']={**box(0,0,296,1),'controls':choices}
