"""Exportación determinista del arte aprobado. No genera una ilustración nueva.
La cuerda se desplaza al tensar; conserva la paleta del PNG fuente.
"""
from pathlib import Path
from PIL import Image,ImageDraw
import json,hashlib
root=Path(__file__).resolve().parents[5]
out=Path(__file__).resolve().parent
source=root/'previews/armas/revision_01/fuentes/arco_de_horizonte.png'
im=Image.open(source).convert('RGBA').resize((32,32),Image.Resampling.NEAREST)
im.putalpha(im.getchannel('A').point(lambda x:255 if x>=128 else 0))
names=['standby','pulling_0','pulling_1','pulling_2'];frames=[]
for i,name in enumerate(names):
 frame=im.copy()
 if True:
  frame=Image.new('RGBA',(32,32));pixels=im.load()
  for y in range(32):
   for x in range(32):
    r,g,b,a=pixels[x,y]
    if not a:continue
    # Solo el tramo de cuerda libre, nunca engastes ni palas.
    string=abs(x+y-32)<=2 and 7<x<24 and 7<y<24 and g>r*1.5 and b>r*1.5
    if not string:frame.putpixel((x,y),pixels[x,y])
  d=ImageDraw.Draw(frame)
  pull=[0,1,3,5][i];center=(16+pull,16+pull)
  d.line([(6,26),center,(26,6)],fill=(91,198,185,255),width=1)
  # Flecha de carga: indicación visual; el proyectil sigue siendo vanilla.
  if i:
   d.line([(center[0]-10,center[1]-10),(center[0]+2,center[1]+2)],fill=(191,171,130,255),width=1)
   d.point((center[0]-11,center[1]-11),fill=(224,229,224,255))
 frame.save(out/f'horizon_bow_{name}.png');frames.append(frame)
canvas=Image.new('RGBA',(1024,256),(27,32,40,255))
for i,frame in enumerate(frames):canvas.alpha_composite(frame.resize((256,256),Image.Resampling.NEAREST),(256*i,0))
canvas.convert('RGB').save(root/'evidencias/0.1.53/arco_carga.png')
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
(out/'procedencia.json').write_text(json.dumps({'source':str(source.relative_to(root)),'source_sha256':sha(source),'method':'32px nearest, alfa binario; cuerda y flecha de carga derivadas, paleta de roca intacta','textures':{p.name:sha(p) for p in out.glob('*.png')}},indent=2)+'\n')
refs=out/'referencias_oficiales';commit='15701fa9c13923f12662984c32c124327e40e3d3'
(out/'fuentes.json').write_text(json.dumps({'repository':'https://github.com/Mojang/bedrock-samples','commit':commit,'files':{p.name:sha(p) for p in refs.glob('*.json')}},indent=2)+'\n')
