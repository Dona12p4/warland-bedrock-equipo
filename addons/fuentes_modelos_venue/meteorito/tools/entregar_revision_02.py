"""Compone láminas de revisión y codifica vídeos desde renders, sin alterar referencias."""
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
import json,shutil,subprocess

ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT.parents[1]/'previews/meteorito/revision_02'
FONT='/usr/share/fonts/google-noto/NotoSans-Regular.ttf'
def font(size):
 try:return ImageFont.truetype(FONT,size)
 except OSError:return ImageFont.load_default(size=size)
def text(d,xy,txt,size=22,color='#d9cce9'):d.text(xy,txt,font=font(size),fill=color)

sheet=Image.new('RGB',(2400,950),'#15151f');d=ImageDraw.Draw(sheet)
text(d,(24,18),'REVISIÓN 02 · CAÍDA CON ACELERACIÓN',34)
text(d,(24,65),'Misma cámara en todos los fotogramas · contacto a 4,60 s · reposo a 5,10 s',22)
times=[0,1.5,2.3,3.5,4.3,4.6,4.7,6]
for i,t in enumerate(times):
 pic=Image.open(OUT/'frames_caida'/f'frame_{round(t*20):03}.png').convert('RGB');pic.thumbnail((300,300))
 sheet.paste(pic,(i*300,110));text(d,(i*300+12,330),f'{t:.2f} s',22)
 if t<=4.6:
  y=20*(1-(t/4.6)**2);text(d,(i*300+12,365),f'Anclaje Y: {y:.2f} bloques',16,'#ac9ebd')
text(d,(24,420),'DETALLE DEL GOLPE Y ASENTAMIENTO',28)
text(d,(24,465),'Ampliación con cámara fija · compresión Y máxima: 5,5 % · cabeceo máximo: 1,5°',20)
for i,t in enumerate([0,.05,.1,.15,.2,.25,.5,1.2]):
 pic=Image.open(OUT/'frames_impacto'/f'frame_{round(t*20):03}.png').convert('RGB');pic.thumbnail((300,300))
 sheet.paste(pic,(i*300,510));text(d,(i*300+12,825),f'{4.6+t:.2f} s',22)
text(d,(24,895),'Los fotogramas muestran el modelo real. No son capturas de Minecraft.',22,'#ac9ebd')
sheet.save(OUT/'poses_caida.png')

comparison=Image.new('RGB',(1000,650),'#15151f');cd=ImageDraw.Draw(comparison)
text(cd,(28,18),'NÚCLEO Y CORTEZA · MUESTRAS DE BLOQUE',28)
comparison.paste(Image.open(OUT/'bloques_sin_rotular.png').convert('RGB'),(0,70))
text(cd,(155,555),'Núcleo astral',27);text(cd,(585,555),'Corteza quemada',27)
text(cd,(155,596),'Vetas intensas violeta / cian',18,'#bda9d0');text(cd,(585,596),'Roca oscura · vetas apagadas',18,'#bda9d0')
comparison.save(OUT/'comparativa_bloques.png')

names={'front':'Frente','right':'Derecha','back':'Detrás','left':'Izquierda','top':'Arriba','three-quarter':'Tres cuartos'}
views=Image.new('RGB',(1536,1140),'#15151f');vd=ImageDraw.Draw(views)
text(vd,(28,18),'METEORITO ASTRAL · REVISIÓN VISUAL 02',32)
for i,line in enumerate(json.loads((OUT/'vistas_mcp.json').read_text())):
 name,path=line.split(': ',1);dest=OUT/('vista_'+name+'.png');shutil.copyfile(path,dest)
 pic=Image.open(dest).convert('RGB');x=16+(i%3)*512;y=80+(i//3)*520
 views.paste(pic,(x,y));text(vd,(x+8,y+480),names[name],22,'#a99cb9')
views.save(OUT/'vistas.png')

(OUT/'rotulo_efectos.txt').write_text('Partículas: simulación visual para revisión · pendiente de comprobar en Bedrock')
for mode,fps,frames in [('caida',20,120),('caida_efectos',20,120),('giro',16,96),('impacto',20,24)]:
 name='giro_360' if mode=='giro' else mode
 args=['ffmpeg','-y','-hide_banner','-loglevel','error','-framerate',str(fps),'-i',str(OUT/f'frames_{mode}/frame_%03d.png'),'-frames:v',str(frames)]
 if mode=='caida_efectos':args+=['-vf',f'drawtext=textfile={OUT}/rotulo_efectos.txt:x=24:y=24:fontsize=21:fontcolor=white:box=1:boxcolor=black@0.55:boxborderw=8']
 subprocess.run(args+['-c:v','libx264','-crf','18','-pix_fmt','yuv420p','-movflags','+faststart',str(OUT/f'{name}.mp4')],check=True)
 print('Vídeo:',name,flush=True)
for mode,fps,frames,name in [('giro',16,96,'giro_360'),('impacto',10,24,'asentamiento_lento')]:
 subprocess.run(['ffmpeg','-y','-hide_banner','-loglevel','error','-framerate',str(fps),'-i',str(OUT/f'frames_{mode}/frame_%03d.png'),'-frames:v',str(frames),'-filter_complex','[0:v]scale=640:-1,split[a][b];[a]palettegen=max_colors=192[p];[b][p]paletteuse=dither=sierra2_4a','-loop','0',str(OUT/f'{name}.gif')],check=True)
 print('GIF:',name,flush=True)
