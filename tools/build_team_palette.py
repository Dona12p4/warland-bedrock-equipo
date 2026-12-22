"""Paleta de equipos. Una pantalla de botones independiente del teclado."""
from pathlib import Path
import json
from build_bitacora_ui import ctrl,box,button,image,centered,label,bind,linked,collection
folder=Path(__file__).resolve().parent/'warland_api/integrado/equipos/ui'
ns='warland_team_palette'
colors=['15161e','1a28ad','079d29','019fa9','b01c25','ac17a5','f8aa00','acabb0','52535c','5355ff','50f452','52ffff','ff5555','ff55ff','ffff55','ffffff']
def rect(x,y,w,h,hex,layer=1):
 return {**image('textures/ui/warland_ui/blanco',x,y,w,h,layer),'color':[round(c/255,4) for c in bytes.fromhex(hex)]}
def build():
 root=[ctrl('marco',rect(0,0,280,172,'1c1211')),ctrl('borde',rect(2,2,276,168,'c8964f')),ctrl('hoja',rect(3,3,274,166,'281c21')),
  ctrl('icono',image('team',10,6,21,21,3)),
  ctrl('titulo',{**centered('#text',32,11,216,12),'bindings':linked("(#title_text - '[WLUI1|equipos|paleta]')")}),
  ctrl('salir',button(252,7,18,18,-1)),ctrl('hueco',rect(12,30,256,21,'50444a',2)),
  ctrl('nombre',{**centered('#form_text',16,36,248,12),'bindings':[{'binding_name':'#form_text'}]})]
 keys=[]
 for i,c in enumerate(colors):
  x=13+(i%8)*32;y=56+27*(i//8)
  b=button(x,y,30,25,9); b['collection_index']=i
  b['controls']=[ctrl(k,rect(0,0,30,25,cc)) for k,cc in [('rest','785438'),('over','fff5bd'),('down','ffbb2e')]]
  b['controls']+= [ctrl('muestra',rect(2,2,26,21,c,2)),ctrl('brillo',{**rect(2,2,26,2,'ffffff',3),'alpha':0.28}),ctrl('codigo',{**label('#form_button_text',2,7,26,11,i in (6,7,10,11,13,14,15)),'text_alignment':'center','bindings':[bind('#form_button_text')]})]
  keys.append(ctrl('tono_'+format(i,'x'),b))
 for i,(x,y,w,h) in enumerate([(12,111,156,23),(171,111,97,23),(12,138,126,23),(142,138,126,23)],16):
  b=button(x,y,w,h,6 if i==19 else 7);b['collection_index']=i
  keys.append(ctrl(['tramo','limpiar','editar','guardar'][i-16],b))
 root.append(ctrl('opciones',{**box(0,0,280,172,'panel',4),'collection_name':collection,'controls':keys}))
 doc={'namespace':ns,ns:{'type':'panel','size':[280,172],'layer':3,'anchor_from':'center','anchor_to':'center','controls':root}}
 folder.mkdir(exist_ok=True,parents=True)
 for file,payload in [(ns,doc),('_ui_defs',{'ui_defs':['ui/'+ns+'.json']})]:
  (folder/(file+'.json')).write_text(json.dumps(payload,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
if __name__=='__main__':build()
