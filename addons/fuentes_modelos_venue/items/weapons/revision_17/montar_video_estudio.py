from pathlib import Path
import subprocess
frames=[]
def hold(n):frames.extend([0]*n)
def attack(n):frames.extend([round(i*168/(n-1)) for i in range(n)])
hold(72);attack(42);hold(48);attack(42);hold(48);attack(168);hold(48);attack(42);hold(60)
for view in ['front','top']:
 out=Path('/tmp/venue-r17-'+view+'-timeline');out.mkdir(exist_ok=True)
 for i,n in enumerate(frames):
  p=out/f'{i:04}.png'
  if p.exists():p.unlink()
  p.symlink_to(Path('/tmp/venue-r17-'+view)/f'{n:03}.png')
f='/usr/share/fonts/dejavu-sans-fonts/DejaVuSans.ttf'
def txt(text,x,y,size=22,color='white',enable=None):
 s=f'drawtext=fontfile={f}:text={text!r}:x={x}:y={y}:fontsize={size}:fontcolor={color}'
 if enable:s+=f':enable={enable!r}'
 return s
filters=['[0:v][1:v]hstack=inputs=2', 'drawbox=x=0:y=0:w=iw:h=100:color=0x111520:t=fill',txt('GUADAÑA R17 | Tumbar - barrer 0 a 180 grados - recuperar',28,18,25),txt('VISTA FRONTAL',28,60,20,'0xbaa7ef'),txt('VISTA SUPERIOR INCLINADA',668,60,20,'0xbaa7ef'),txt('VELOCIDAD NORMAL | ciclo 0.70 s',28,122,20,'0xbaa7ef','lt(t,4.2)+gte(t,7.8)'),txt('CAMARA LENTA | 25 por ciento',28,122,20,'0x68ded6','between(t,4.2,7.8)'), 'drawbox=x=0:y=660:w=iw:h=60:color=0x111520:t=fill',txt('Estudio de Blockbench con cámara fija. Sin efectos ni brazo vanilla. Aún no integrado.',28,680,18,'0xbab5ce'),txt('1. TUMBAR EL ARMA',28,625,20,'white','between(t,4.2,5.04)'),txt('2. BARRER EN PLANO HORIZONTAL - 180 GRADOS',28,625,20,'white','between(t,5.04,5.88)'),txt('3. LEVANTAR Y VOLVER AL REPOSO',28,625,20,'white','between(t,5.88,7.0)')]
subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-y','-framerate','60','-i','/tmp/venue-r17-front-timeline/%04d.png','-framerate','60','-i','/tmp/venue-r17-top-timeline/%04d.png','-filter_complex',','.join(filters),'-c:v','libx264','-crf','18','-preset','fast','-pix_fmt','yuv420p','-movflags','+faststart','venue/previews/armas/revision_17/revision_guadana_r17.mp4'],check=True)
