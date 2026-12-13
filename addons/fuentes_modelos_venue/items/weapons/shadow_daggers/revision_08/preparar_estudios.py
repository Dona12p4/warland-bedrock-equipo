"""Copias de estudio con mano/antebrazo aproximados; nunca se exportan al RP.
Sólo materiales planos de referencia generados aquí; PNG de las dagas intacto.
"""
from pathlib import Path
import json,shutil,base64,zlib,struct
R=Path(__file__).resolve().parent;P=[0,24,0];CLIP='animation.warland_venue.shadow_daggers.hold'
def png(rgb):
 def chunk(t,b):return struct.pack('>I',len(b))+t+b+struct.pack('>I',zlib.crc32(t+b)&0xffffffff)
 raw=b''.join(b'\0'+bytes(rgb)*32 for _ in range(32))
 data=b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>IIBBBBB',32,32,8,2,0,0,0))+chunk(b'IDAT',zlib.compress(raw))+chunk(b'IEND',b'')
 return 'data:image/png;base64,'+base64.b64encode(data).decode()
cases=[]
for stage,src,scale in [('antes',R.parent/'revision_07/dagas.bbmodel',.85),('despues',R/'dagas.bbmodel',1.1)]:
 dest=R/('estudio_tp_'+stage+'.bbmodel');shutil.copyfile(src,dest)
 ops=[{'op':'remove_node','target':'daggers_fp'}]
 for name,rgb in [('referencia_palma',(218,183,141)),('referencia_antebrazo',(100,124,147))]:ops.append({'op':'add_texture','name':name,'source':png(rgb),'width':32,'height':32})
 for side,xmin,xmax,rot,offset in [('right',-2,1,[18,0,0],[-4,0,0]),('left',-1,2,[0,0,0],[4,0,0])]:
  parent='brazo_aproximado_'+side
  ops += [
   {'op':'add_group','name':parent,'origin':P,'rotation':rot},
   {'op':'update_node','target':'daggers_tp_'+side,'parent':parent},
   {'op':'set_keyframe','animation':CLIP,'bone':parent,'channel':'position','time':0,'value':offset,'interpolation':'linear'},
   {'op':'set_keyframe','animation':CLIP,'bone':'dagger_tp_'+side,'channel':'scale','time':0,'value':[scale]*3,'interpolation':'linear'},
  ]
  for part,ymin,ymax,texture,index in [('palma',21,24,'referencia_palma',1),('antebrazo',24,30,'referencia_antebrazo',2)]:
   ops.append({'op':'add_cube','name':part+'_aproximado_'+side,'parent':parent,'from':[xmin,ymin,-3],'to':[xmax,ymax,1],'origin':P,'box_uv':False,'texture':texture,'faces':{face:{'uv':[0,0,1,1],'texture':index}for face in ['north','south','east','west','up','down']}})
 cases.append({'file':str(dest),'operations':ops})
(R/'operaciones_estudios_mcp.json').write_text(json.dumps(cases,ensure_ascii=False,indent=2)+'\n')
print('Copias antes/después y operaciones de referencias listas')
