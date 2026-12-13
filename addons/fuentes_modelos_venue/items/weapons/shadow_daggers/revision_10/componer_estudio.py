"""Paneles de estudio técnico; no son captura del cliente ni validación."""
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
import subprocess,json,math
R=Path(__file__).resolve().parent;tmp=Path('/tmp/venue65/render');out=tmp/'panel';out.mkdir(exist_ok=True)
font='/usr/share/fonts/google-noto/NotoSans-Regular.ttf'
if not Path(font).exists():font='/usr/share/fonts/dejavu-sans-fonts/DejaVuSans.ttf'
f=ImageFont.truetype(font,21);small=ImageFont.truetype(font,17)
cases=[('r9_sincronizado','R9: padre y fase continuos'),('r10_gesto_suave','R10: sólo gesto suave; raw supuesto 20 Hz'),('r10_ambas_suaves_20hz','R10: ambas suaves; raw supuesto 20 Hz'),('r10_ambas_suaves_continuo','R10: ambas suaves; raw continuo')]
for i in range(61):
 im=Image.new('RGB',(1280,850),'#111621');d=ImageDraw.Draw(im)
 d.text((20,12),'DAGAS — estudio con encuadre fijo (aproximado, no Bedrock)',font=f,fill='white')
 for j,(name,title) in enumerate(cases):
  x=(j%2)*640;y=65+(j//2)*390
  im.paste(Image.open(tmp/f'{name}_{i:03}.png'),(x,y));d.text((x+15,y-26),title,font=small,fill='#bf9bff')
  d.line([(x+316,y+180),(x+324,y+180)],fill='#657184');d.line([(x+320,y+176),(x+320,y+184)],fill='#657184')
 d.text((20,822),f'Fase {i/60:.2f} | Reposos, tamaño y cámara fijos | Reproducción lenta; no 20 Hz confirmado en cliente',font=small,fill='#c8d0de')
 im.save(out/f'{i:03}.png')
 if i in [0,12,30,60]:im.save(R/f'estudio_fijo_fase_{i:02}.png')
subprocess.run(['ffmpeg','-y','-loglevel','error','-framerate','30','-i',str(out/'%03d.png'),'-vf','tpad=stop_mode=clone:stop_duration=1','-c:v','libx264','-crf','19','-pix_fmt','yuv420p',str(R/'estudio_fijo_comparativa.mp4')],check=True)
# Resumen cuantitativo de recorridos y orientación en el mismo encuadre.
d=json.loads((R/'estudio_fijo_metricas.json').read_text());result=[]
for c in d['cases']:
 row={'case':c['name'],'sides':{}}
 for side in ['right','left']:
  frames=[x['leaves'][side] for x in c['frames']];steps=[math.dist(frames[i]['guard_uv'],frames[i-1]['guard_uv'])for i in range(1,len(frames))]
  row['sides'][side]={'max_frame_step_uv':max(steps),'path_length_uv':sum(steps),'minimum_face_cosine':min(f['face_cos']for f in frames),'fully_outside_frames':sum(f['outside']for f in frames),'guard_y_range_uv':[min(f['guard_uv'][1]for f in frames),max(f['guard_uv'][1]for f in frames)]}
 result.append(row)
(R/'estudio_fijo_resumen.json').write_text(json.dumps(result,indent=2)+'\n')
