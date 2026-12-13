"""Entrega artística R3 desde renders reales; audio propio provisional, sin assets del juego."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
from array import array
import json, math, random, shutil, subprocess, wave

ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT.parents[1]/'previews/meteorito/revision_03'
FONT='/usr/share/fonts/google-noto/NotoSans-Regular.ttf'
def font(size):
    try: return ImageFont.truetype(FONT,size)
    except OSError: return ImageFont.load_default(size=size)
def label(d,xy,text,size=22,color='#ddd2ea'):
    d.text(xy,text,font=font(size),fill=color)

sheet=Image.new('RGB',(1920,1030),'#15151f');d=ImageDraw.Draw(sheet)
label(d,(24,18),'REVISIÓN 03 · DESCENSO EN 1,60 SEGUNDOS',32)
label(d,(24,64),'Cámara general fija · anclaje inicial a 48 bloques · contacto en el fotograma 32',21)
for i,t in enumerate([0,.8,1.55,1.6]):
    pic=Image.open(OUT/'frames_caida_efectos'/f'frame_{round(t*20):03}.png').convert('RGB')
    pic.thumbnail((480,338));sheet.paste(pic,(i*480,106))
    label(d,(i*480+18,426),f'{t:.2f} s · fotograma {round(t*20)}',23)
label(d,(24,485),'DETALLE · ESTALLIDO, ASIENTO Y CRÁTER',28)
label(d,(24,530),'Cámara cercana fija · radio de maqueta 6,5 bloques · el terreno abre en T0',21)
for i,t in enumerate([1.6,1.75,2.1,3.5]):
    pic=Image.open(OUT/'frames_impacto_efectos'/f'frame_{round((t-1.3)*20):03}.png').convert('RGB')
    pic.thumbnail((480,338));sheet.paste(pic,(i*480,567))
    label(d,(i*480+18,905),f'{t:.2f} s',23)
label(d,(24,976),'Modelo real · partículas/terreno simulados para revisión artística · no es una captura de Bedrock',21,'#b3a3c3')
sheet.save(OUT/'poses_caida.png')
shutil.copyfile(OUT/'frames_impacto_efectos/frame_044.png',OUT/'crater.png')

# Sonido de maqueta: ruido filtrado + golpe grave con caída de tono y cola.
# Ninguna muestra de Minecraft ni del vídeo de referencia se copia.
sample_rate=48000;duration=4.5;rng=random.Random(32016)
samples=[];low=0.;phase=0.
for i in range(round(sample_rate*duration)):
    t=i/sample_rate;noise=rng.uniform(-1,1);low=.88*low+.12*noise
    if t<1.6:
        whoosh=(t/1.6)**2*.12*(.55*noise+.45*low)
        value=whoosh
    else:
        age=t-1.6;frequency=43+57*math.exp(-age*8)
        phase+=2*math.pi*frequency/sample_rate
        bass=math.sin(phase)*math.exp(-age*3.1)*.50
        crack=noise*math.exp(-age*32)*.42
        rumble=low*math.exp(-age*1.9)*.62
        chime=math.sin(2*math.pi*(144*age-7*age*age))*math.exp(-age*4)*.06
        value=bass+crack+rumble+chime
    samples.append(value)
# Reflexiones discretas, sin alterar el instante de ataque.
dry=samples[:]
for delay,gain in [(.08,.14),(.19,.10),(.34,.07)]:
    offset=round(delay*sample_rate)
    for i in range(offset,len(samples)): samples[i]+=dry[i-offset]*gain
peak=max(abs(v) for v in samples);gain=.72/peak
pcm=array('h',(round(v*gain*32767) for v in samples))
with wave.open(str(OUT/'audio_provisional.wav'),'wb') as f:
    f.setnchannels(1);f.setsampwidth(2);f.setframerate(sample_rate);f.writeframes(pcm.tobytes())
(OUT/'audio_provisional.json').write_text(json.dumps({
    'tipo':'Síntesis original de maqueta; no son sonidos vanilla',
    'impacto_segundos':1.6,'sample_rate':sample_rate,'pico_normalizado':.72,
    'sonidos_previstos_en_Bedrock':['random.explode','beacon.deactivate'],
    'integracion_Bedrock':'No probado; sin mapas de sonidos ni entidad cliente de runtime'
},ensure_ascii=False,indent=2)+'\n')

for mode,frames,start in [('caida_efectos',80,0),('impacto_efectos',60,1.3)]:
    title='R3 · Descenso 1,60 s · impacto en F32' if start==0 else 'R3 · Detalle del impacto · comienza en t=1,30 s'
    (OUT/f'rotulo_{mode}.txt').write_text(title)
    (OUT/'rotulo_limites.txt').write_text('Vista artística · terreno/partículas simulados · audio provisional')
    vf=(f'drawtext=textfile={OUT}/rotulo_{mode}.txt:x=24:y=24:fontsize=25:fontcolor=white:box=1:boxcolor=black@0.55:boxborderw=8,'
        f'drawtext=textfile={OUT}/rotulo_limites.txt:x=24:y=h-48:fontsize=20:fontcolor=white:box=1:boxcolor=black@0.55:boxborderw=8')
    args=['ffmpeg','-y','-hide_banner','-loglevel','error','-framerate','20','-i',str(OUT/f'frames_{mode}/frame_%03d.png'),
          '-ss',str(start),'-i',str(OUT/'audio_provisional.wav'),'-frames:v',str(frames),'-t',str(frames/20),'-vf',vf,
          '-c:v','libx264','-crf','18','-pix_fmt','yuv420p','-c:a','aac','-b:a','160k','-movflags','+faststart',str(OUT/f'{mode}.mp4')]
    subprocess.run(args,check=True)
    print('Vídeo:',mode,flush=True)

reports={}
for name in ('caida_efectos','impacto_efectos'):
    result=subprocess.run(['ffprobe','-v','error','-show_entries','stream=codec_name,codec_type,width,height,r_frame_rate,nb_frames,duration','-of','json',str(OUT/f'{name}.mp4')],check=True,capture_output=True,text=True)
    reports[name]=json.loads(result.stdout)
(OUT/'comprobacion_videos.json').write_text(json.dumps(reports,indent=2)+'\n')
print('Lámina, audio de maqueta y vídeos listos; sin ejecutar Bedrock.')
