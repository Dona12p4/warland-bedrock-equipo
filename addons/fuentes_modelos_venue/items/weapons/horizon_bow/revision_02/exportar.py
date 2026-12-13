"""R2: reutiliza palas/cuerda R1; flecha vanilla derivada y acento astral.
Conversión reproducible para el generador del addon; no altera el proyectil real.
"""
from pathlib import Path
from PIL import Image
import json,hashlib
out=Path(__file__).resolve().parent
root=out.parents[4]
old=out.parent/'revision_01'
refs=out/'referencias_oficiales'
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
arrow=Image.open(refs/'arrow.png').convert('RGBA').transpose(Image.Transpose.ROTATE_90)
# Se conserva la máscara vanilla completa: punta, asta y plumas. Solo acentos fríos.
for y in range(16):
 for x in range(16):
  r,g,b,a=arrow.getpixel((x,y))
  if a and r==g==b:
   arrow.putpixel((x,y),((round(r*.66),min(255,round(g*.94)+12),min(255,round(b*.96)+16),a)))
arrow.save(out/'flecha_carga_astral.png')
frames=[]
base=Image.open(old/'horizon_bow_standby.png').convert('RGBA')
# Mismo trazado de palas/cuerda R1; sin ejecutar ni escribir su exportador.
from PIL import ImageDraw
art=Image.open(root/'previews/armas/revision_01/fuentes/arco_de_horizonte.png').convert('RGBA').resize((32,32),Image.Resampling.NEAREST)
art.putalpha(art.getchannel('A').point(lambda x:255 if x>=128 else 0))
def bow_frame(i):
 frame=Image.new('RGBA',(32,32))
 for y in range(32):
  for x in range(32):
   r,g,b,a=art.getpixel((x,y))
   string=abs(x+y-32)<=2 and 7<x<24 and 7<y<24 and g>r*1.5 and b>r*1.5
   if a and not string:frame.putpixel((x,y),(r,g,b,a))
 center=16+[0,1,3,5][i]
 ImageDraw.Draw(frame).line([(6,26),(center,center),(26,6)],fill=(91,198,185,255),width=1)
 return frame
for i in range(4):
 frame=bow_frame(i)
 if i:
  pull=[0,1,3,5][i];center=16+pull
  frame.alpha_composite(arrow,(center-11,center-11))
 name=['standby','pulling_0','pulling_1','pulling_2'][i];frame.save(out/f'horizon_bow_{name}.png');frames.append(frame)
assert (out/'horizon_bow_standby.png').read_bytes()==(old/'horizon_bow_standby.png').read_bytes()
# Altura visible del sprite de reposo: R1 26px/32*16 =13u; vanilla15u.
scale=15/13
(out/'presentacion.json').write_text(json.dumps({'scale':scale,'basis':{'custom_visible_pixels':26,'custom_texture_pixels':32,'model_uv_units':16,'vanilla_visible_pixels':15,'vanilla_texture_pixels':16},'arrow_nock_pixel':[11,11],'scope':'Escala de rightitem en wield, FP y TP; posiciones/rotaciones/carga y habilidades conservadas.'},ensure_ascii=False,indent=2)+'\n')
(out/'procedencia.json').write_text(json.dumps({'base_revision':'revision_01','method':'Palas y cuerda R1 intactas; máscara de flecha vanilla rotada90°, acentos turquesa en punta/plumas; asta vanilla conservada','textures':{p.name:sha(p) for p in out.glob('horizon_bow_*.png')},'arrow_source_sha256':sha(refs/'arrow.png')},ensure_ascii=False,indent=2)+'\n')
# Estudio del tamaño físico nominal; no simula cámara ni FOV del cliente.
canvas=Image.new('RGBA',(1280,330),(27,32,40,255))
from PIL import ImageDraw
for i,(label,frame,s) in enumerate([('Vanilla',Image.open(refs/'bow_standby.png').convert('RGBA'),1),('R1',base,1),('R2 reposo',frames[0],scale),('R2 carga1',frames[1],scale),('R2 carga3',frames[3],scale)]):
 size=round(224*s);tile=frame.resize((size,size),Image.Resampling.NEAREST);canvas.alpha_composite(tile,(256*i+(256-size)//2,45+(260-size)//2));ImageDraw.Draw(canvas).text((256*i+16,14),label,fill='white')
canvas.convert('RGB').save(root/'evidencias/0.1.54/arco_estudio.png')
