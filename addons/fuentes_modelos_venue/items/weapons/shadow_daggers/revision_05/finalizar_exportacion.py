"""Adapta únicamente metadatos de formato/visibilidad y registra la exportación MCP.
Ejecutar tras exportar dagas.bbmodel mediante MCP a blockbench.geo/animation.json.
"""
from pathlib import Path
import json,hashlib
R=Path(__file__).resolve().parent
read=lambda p:json.loads(p.read_text())
def write(n,d):(R/n).write_text(json.dumps(d,ensure_ascii=False,indent=2)+'\n')
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
g=read(R/'blockbench.geo.json')
# Conserva la geometría exportada sin reescribir huesos ni cubos.
write('shadow_daggers.geo.json',g)
a=read(R/'blockbench.animation.json');a['format_version']='1.10.0';write('shadow_daggers.animation.json',a)
at=read(R.parent/'revision_03/shadow_daggers.attachable.json')
at['minecraft:attachable']['description']['scripts']['pre_animation']=[
 "v.venue_daggers_offhand = (c.owning_entity->q.is_item_equipped('off_hand'));",
 "v.venue_daggers_left = v.venue_daggers_offhand == 0.0;",
]
write('shadow_daggers.attachable.json',at)
rc=read(R.parent/'revision_03/shadow_daggers.render_controllers.json')
rc['render_controllers']['controller.render.warland_venue.shadow_daggers']['part_visibility']=[
 {'dagger_fp_right':'c.is_first_person'},
 {'dagger_fp_left':'c.is_first_person && v.venue_daggers_left'},
 {'dagger_tp_right':'!c.is_first_person'},
 {'dagger_tp_left':'!c.is_first_person && v.venue_daggers_left'},
]
write('shadow_daggers.render_controllers.json',rc)
m=read(R/'dagas.bbmodel');r4=read(R.parent/'revision_04/dagas_propuesta.bbmodel')
def normalized(model,prefix,pivot):
 out=[]
 for c in model['elements']:
  if not c['name'].startswith(prefix+'_'):continue
  d={'part':c['name'][len(prefix)+1:],'rotation':c.get('rotation',[0,0,0]),'inflate':c.get('inflate',0),'faces':c['faces'],'box_uv':c['box_uv']}
  for k in ['from','to','origin']:d[k]=[round(c[k][i]-pivot[i],8) for i in range(3)]
  out.append(d)
 return sorted(out,key=lambda c:c['part'])
def canonical(v):
 if isinstance(v,dict):return {k:canonical(x) for k,x in v.items()}
 if isinstance(v,list):return [canonical(x) for x in v]
 if isinstance(v,(int,float)) and not isinstance(v,bool):
  n=round(float(v),8);return int(n) if n.is_integer() else n
 return v
def fingerprint(v):return hashlib.sha256(json.dumps(canonical(v),sort_keys=True,separators=(',',':')).encode()).hexdigest()
copies={}
for copy,original in [('dagger_fp_right','daga_derecha'),('dagger_fp_left','daga_izquierda'),('dagger_tp_right','daga_derecha'),('dagger_tp_left','daga_izquierda')]:
 op=next(g['origin'] for g in r4['groups'] if g['name']==original)
 src=normalized(r4,original,op);dst=normalized(m,copy,[0,24,0]);assert src==dst,copy
 copies[copy]={'source':original,'cubes':len(dst),'normalized_sha256':fingerprint(dst),'source_normalized_sha256':fingerprint(src),'identical':True}
write('fidelidad_r4.json',{'normalization':'Retira sólo traslación del pivote; redondea a 8 decimales, conserva cada tamaño/rotación/cara/UV/inflate. Orden por nombre de pieza.', 'source_model_sha256':sha(R.parent/'revision_04/dagas_propuesta.bbmodel'),'source_preview_sha256':sha(R.parent/'revision_04/propuesta_pareja.png'),'copies':copies})
names=['dagas.bbmodel','presentacion.json','operaciones_mcp.json','blockbench.geo.json','blockbench.animation.json','shadow_daggers.geo.json','shadow_daggers.animation.json','shadow_daggers.attachable.json','shadow_daggers.render_controllers.json','fidelidad_r4.json']
write('exportacion.json',{
 'source_texture':'../revision_01/shadow_daggers.png','texture_sha256':sha(R.parent/'revision_01/shadow_daggers.png'),
 'files':{n:sha(R/n) for n in names},
 'source_approval':'R4 aprobada por el usuario antes de integrar R5; R4 intacta.',
 'method':'MCP create/add_texture/edit; metadato bedrock_binding en raíces; export_bedrock_geometry y export_bedrock_animation. Sólo format_version animación se adapta 1.8.0 → 1.10.0.',
 'triangles_visible_upper_bound':672,'status':'Por validar: encuadre FP/TP, mano izquierda con offhand vacío y transición al ocuparlo en Bedrock.',
})
print('R4 preservada: cuatro copias exactas × 28 cubos; manifiesto exportado.')
