"""Autoría de revisión 02: atlas procedural y operaciones geométricas para MCP.

La revisión 01 archivada es entrada inmutable; conserva la silueta exterior.
No contiene lógica del servidor ni definiciones de bloques jugables.
"""
from pathlib import Path
from PIL import Image
import json, math

ROOT=Path(__file__).resolve().parents[1]
BASE=ROOT/'revisiones/revision_01'
model=json.loads((BASE/'meteorito_astral.bbmodel').read_text())
# Reutiliza únicamente funciones y datos de autoría: se corta antes de crear PNG.
ns={'__file__':str(ROOT/'tools/generar_base.py')}
exec((BASE/'tools/generar_base.py').read_text().split('atlas = Image.new',1)[0],ns)
h,stone,astral,surface_point,OFF,FACES=[ns[k] for k in ('h','stone','astral','surface_point','OFF','FACES')]
front={'masa_17','masa_26','masa_35'}
east={'masa_21','masa_29','masa_30','masa_31','masa_38','masa_39','masa_40'}
atlas=Image.new('RGBA',(512,512));emission=Image.new('RGBA',(512,512));mer=Image.new('RGB',(512,512),(0,0,255))

def is_core(face,u,v):
    if face not in ('north','east'): return False
    # Ventanas interiores escalonadas; el resto de la esfera sigue siendo corteza.
    if not (48<=u<96 and 48<=v<96): return False
    if face=='north' and v>=80 and u>=80: return False
    if face=='east' and v>=80 and not 64<=u<80: return False
    return True

for f in FACES:
 ox,oy=OFF[f]
 for v in range(144):
  for u in range(144):
   p=surface_point(f,u+.5,v+.5);old=astral(p);base=stone(p)
   lit=max(old)>65 and max(old)-min(old)>22
   inner=is_core(f,u,v)
   if inner:
    # Las vetas del núcleo conservan color y ganan contraste con su matriz violeta.
    col=old if lit else (max(16,base[0]),max(10,int(base[1]*.68)),min(84,int(base[2]*1.4)))
   else:
    # Roca quemada: variación de estratos y vetas residuales sin brillo dominante.
    base=tuple(int(c*.88) for c in base)
    if lit:
     col=tuple(round(a*.90+b*.10) for a,b in zip(base,old))
    else: col=base
   atlas.putpixel((ox+u,oy+v),(*col,255))
   if inner and lit:
    emission.putpixel((ox+u,oy+v),(*old,255));mer.putpixel((ox+u,oy+v),(0,230,230))

for tile in range(8):
 ox,oy=tile*48,304
 for v in range(48):
  for u in range(48):
   col=stone((u+tile*59,v,tile*17),1 if tile<5 else 0)
   # Más grano mineral en los salientes, sin grietas luminosas.
   if h(u//3,v//2,tile,31)>.82:col=tuple(c+5 for c in col)
   atlas.putpixel((ox+u,oy+v),(*col,255))
for v in range(16):
 for u in range(64):
  cyan=u>=32;edge=min(u%32,31-u%32,v,15-v)
  pal=[(48,102,126),(54,186,201),(165,246,242)] if cyan else [(74,43,112),(159,94,221),(228,191,255)]
  atlas.putpixel((u,368+v),(*pal[min(2,edge//2)],255))
atlas.save(ROOT/'textures/meteorito_astral.png')
emission.save(ROOT/'textures/meteorito_astral_emissive.png')
mer.save(ROOT/'textures/meteorito_astral_mer.png')

# Muestras de bloque de 16²: autoría original y paleta común al modelo.
blocks=ROOT/'textures/blocks';blocks.mkdir(exist_ok=True)
rock=Image.new('RGBA',(16,16));core=Image.new('RGBA',(16,16));core_mer=Image.new('RGB',(16,16),(0,0,255))
for v in range(16):
 for u in range(16):
  b=stone((u,v,13));vein=min(abs(u-(5+int(math.sin(v*.75)*2))),abs(v-(10+int(math.sin(u*.6)*2))))
  burnt=tuple(int(c*.78) for c in b)
  rock.putpixel((u,v),(*(tuple(c+5 for c in burnt) if vein==0 else burnt),255))
  cyan=u>8 and v<11
  if vein==0:color=(128,245,238) if cyan else (218,177,255)
  elif vein==1:color=(0,210,196) if cyan else (157,78,221)
  elif vein==2:color=(13,86,99) if cyan else (72,38,108)
  else:color=(max(16,b[0]),max(9,int(b[1]*.55)),min(77,int(b[2]*1.3)))
  core.putpixel((u,v),(*color,255))
  if vein<=1:core_mer.putpixel((u,v),(0,240,230))
rock.save(blocks/'rock.png');core.save(blocks/'core.png');core_mer.save(blocks/'core_mer.png')
materials=Image.new('RGBA',(32,16));materials.paste(rock,(0,0));materials.paste(core,(16,0));materials.save(ROOT/'textures/comparativa_materiales.png')

# Sprites propios para que la vista de efectos no dependa del atlas vanilla.
particles=ROOT/'textures/particle';particles.mkdir(exist_ok=True)
puff=Image.new('RGBA',(16,16));spark=Image.new('RGBA',(8,8))
for v in range(16):
 for u in range(16):
  if ((u-7.5)/7)**2+((v-7.5)/6.5)**2 < 1+(h(u//3,v//3,3,11)-.5)*.4:
   value=int(175+60*h(u//3,v//3,2,29));puff.putpixel((u,v),(value,value,value,255))
for v in range(8):
 for u in range(8):
  if (u in (3,4) and 1<=v<=6) or (v in (3,4) and 1<=u<=6):spark.putpixel((u,v),(255,255,255,255))
puff.save(particles/'humo_pixel.png');spark.save(particles/'chispa_pixel.png')

ops=[{'op':'set_model_properties','name':'Meteorito astral · revisión visual 02'},
 {'op':'add_group','name':'corteza','origin':[0,72,0],'parent':'cuerpo'},
 {'op':'add_group','name':'nucleo','origin':[0,72,0],'parent':'cuerpo'}]
for e in model['elements']:
 if e['type']!='cube' or e['name'].startswith('brillo'):continue
 name=e['name'];fr=e['from'][:];to=e['to'][:];faces=e['faces']
 # IDs de texturas por nombre para que el lote MCP resuelva el atlas existente.
 faces={f:{**d,'texture':'astral_atlas'} for f,d in faces.items()}
 if name in front:
  fr[2]=-62
  faces['north']['texture']='nucleo_luz'
  # Acorta las UV laterales junto con el espesor de la pieza hundida.
  faces['east']['uv'][0]+=10;faces['west']['uv'][2]+=10
 if name in east:
  to[0]=62
  faces['east']['texture']='nucleo_luz'
  faces['north']['uv'][2]-=10;faces['south']['uv'][0]-=10
  faces['up']['uv'][2]-=10;faces['down']['uv'][2]-=10
 # Las placas conservan su cara exterior; su raíz se prolonga hasta la roca.
 if name=='placa_23_north':to[2]=-59
 if name.startswith('placa') and 'east' in name and fr[0]>=69 and 48<=fr[1]<=96 and -24<=fr[2]<=24:fr[0]=59
 ops.append({'op':'update_node','target':name,'from':fr,'to':to,'faces':faces,'parent':'nucleo' if name in front|east else 'corteza'})
# Los detalles de pulso se alojan en las grietas hundidas, no en la corteza.
for i,(u,v) in enumerate([(57,66),(76,73),(61,55)]):
 candidates=[]
 for dv in range(-24,25):
  for du in range(-24,25):
   x,y=u+du,v+dv
   c=atlas.getpixel((x,y))
   if is_core('north',x,y) and max(c[:3])>180:candidates.append((du*du+dv*dv,x,y))
 _,u,v=min(candidates)
 x,y,z=u-72+.5,144-v-.5,-62.1
 ops.append({'op':'update_node','target':f'pulso_{i}','parent':'nucleo','origin':[x,y,z]})
 uv=[36,372,42,380] if i==1 else [4,372,10,380]
 ops.append({'op':'update_node','target':f'brillo_{i}','from':[x-.6,y-1.2,z-.2],'to':[x+.6,y+1.2,z+.2],
             'faces':{f:{'uv':uv,'texture':'nucleo_luz'} for f in FACES}})
(ROOT/'tools/operaciones_revision_02.json').write_text(json.dumps(ops,ensure_ascii=False))
print('Atlas, mapas de emisión, muestras rock/core, sprites y operaciones preparados.')
