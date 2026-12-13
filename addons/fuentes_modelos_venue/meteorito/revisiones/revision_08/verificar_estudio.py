"""Comprueba la maqueta; no ejecuta Bedrock ni modifica assets del addon."""
from pathlib import Path
import json,base64,hashlib,io,math,collections
from PIL import Image
out=Path(__file__).resolve().parent
venue=out.parents[3]
data=json.loads((out/'estudio.json').read_text())
models=[('plano','cuerpo_fracturado.bbmodel','cellsMap'),('pendiente','cuerpo_pendiente.bbmodel','slopeMap')]
steps=[(1,0,0),(-1,0,0),(0,1,0),(0,-1,0),(0,0,1),(0,0,-1)]
xyz=lambda c:tuple(c['p'][a] for a in ['x','y','z'])
terrain=lambda x,z:math.floor((x+2)*.24+z*.1)
report={'scope':'Comprobaciones de geometría/material de estudio; no validación Bedrock','models':[]}
for scenario,file,mapkey in models:
 m=json.loads((out/file).read_text());cells=data[mapkey];by={xyz(c):c for c in cells}
 assert len(by)==len(cells)==len(m['elements'])
 assert sum(c['core'] for c in cells)==24
 assert all(not c['core'] for c in cells if c['part']!='masa')
 assert all(all(float(n).is_integer() and n%16==0 for n in e['from']+e['to']) and all(b-a==16 for a,b in zip(e['from'],e['to'])) for e in m['elements'])
 assert all(1<=c['surfaceIndex']<=335 for c in cells)
 for c in cells:
  i=c['surfaceIndex'];s=c['surfaceStates'];assert i==s['warland_meteor:surface_a']+16*s['warland_meteor:surface_b']+112*s['warland_meteor:surface_c']
 textures=[Image.open(io.BytesIO(base64.b64decode(t['source'].split(',')[1]))).convert('RGBA') for t in m['textures']]
 texture_hashes=[hashlib.sha256(base64.b64decode(t['source'].split(',')[1])).hexdigest() for t in m['textures']]
 rp=venue/'addon/resource_packs/textures'
 assert texture_hashes==[hashlib.sha256((rp/'blocks/warland_meteor_readable_rock.png').read_bytes()).hexdigest(),hashlib.sha256((rp/'entity/warland_meteor/meteorito_astral.png').read_bytes()).hexdigest()]
 minimum=255
 for e in m['elements']:
  for face in e['faces'].values():
   u,v,a,b=face['uv'];lo=[int(min(u,a)),int(min(v,b))];hi=[int(max(u,a)),int(max(v,b))]
   assert 0<=lo[0]<hi[0]<=512 and 0<=lo[1]<hi[1]<=512
   alpha=textures[face['texture']].crop((*lo,*hi)).getchannel('A').getextrema()[0]
   minimum=min(minimum,alpha)
 assert minimum==255
 parts=[]
 for name in sorted({c['part'] for c in cells}):
  points={xyz(c) for c in cells if c['part']==name};left=set(points);connected=0
  while left:
   connected+=1;queue=[left.pop()]
   while queue:
    p=queue.pop()
    for d in steps:
     q=tuple(a+b for a,b in zip(p,d))
     if q in left:left.remove(q);queue.append(q)
  assert connected==1
  columns={}
  for x,y,z in points:columns[(x,z)]=min(y,columns.get((x,z),y))
  assert all(y==(terrain(x,z) if scenario=='pendiente' else 0) for (x,z),y in columns.items())
  parts.append({'part':name,'cells':len(points),'connected_components':connected,'all_columns_grounded':True})
 exposed=[]
 for p,c in by.items():
  if not c['core']:continue
  visible=False
  for d in steps:
   q=tuple(a+b for a,b in zip(p,d));ground=terrain(q[0],q[2]) if scenario=='pendiente' else 0
   if q not in by and q[1]>=ground:visible=True
  if visible:exposed.append(p)
 assert len(exposed)==3
 maxradius=max(math.hypot(c['p']['x']+dx,c['p']['z']+dz) for c in cells if c['part']!='masa' for dx in [0,1] for dz in [0,1])
 assert maxradius<=7
 report['models'].append({'name':file,'sha256':hashlib.sha256((out/file).read_bytes()).hexdigest(),'cells':len(cells),'cores':24,'visible_cores':exposed,'interior_cores':21,'parts':parts,'max_fragment_corner_radius':maxradius,'uv_alpha_minimum':minimum,'texture_hashes':texture_hashes,'grid':'cubos16×16×16 sin rotación ni solapamiento'})
(out/'verificacion_estudio.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n')
print(json.dumps(report,ensure_ascii=False,indent=2))
