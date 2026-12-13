"""Recursos R10 desde MCP. El generador inyecta scripts desde reloj.mjs y su constante."""
from pathlib import Path
import json,hashlib,shutil
R=Path(__file__).resolve().parent;OLD=R.parent/'revision_09'
read=lambda p:json.loads(p.read_text())
def write(n,d):(R/n).write_text(json.dumps(d,ensure_ascii=False,indent=2)+'\n')
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
assert (R/'blockbench.geo.json').read_bytes()==(OLD/'blockbench.geo.json').read_bytes()
for n in ['shadow_daggers.geo.json','shadow_daggers.render_controllers.json','fidelidad_r4.json']:shutil.copyfile(OLD/n,R/n)
m=read(R/'dagas.bbmodel');old=read(OLD/'dagas.bbmodel')
for field in ['elements','groups','outliner','textures','resolution']:assert m[field]==old[field],field
assert len(m['animations'])==2
a=read(R/'blockbench.animation.json');a['format_version']='1.10.0'
for clip in m['animations']:a['animations'][clip['name']]['anim_time_update']=clip['anim_time_update']
write('shadow_daggers.animation.json',a)
at=read(OLD/'shadow_daggers.attachable.json');d=at['minecraft:attachable']['description']
d['animations']['compensation']='animation.warland_venue.shadow_daggers.compensation'
d.pop('scripts')
write('shadow_daggers.attachable.json',at)
write('preservacion_r9.json',{
 'source_model_sha256':sha(OLD/'dagas.bbmodel'),
 'geometry_mcp_identical_bytes':True,'geometry_resource_identical_bytes':True,'controller_identical_bytes':True,
 'unchanged_model_fields':['elements','groups','outliner','textures','resolution'],
 'source_geometry_sha256':sha(OLD/'shadow_daggers.geo.json'),'current_geometry_sha256':sha(R/'shadow_daggers.geo.json'),
 'rest':'Rotación/posición/escala FP y TP exactas R9 en p=0 y p=1; TP posición constante.',
 'export_adapter':['format_version animación 1.8.0→1.10.0','anim_time_update copiado desde BB; MCP no lo exporta','scripts de attachable inyectados por makeDaggersScripts(DAGGERS_ATTACK_SECONDS); plantilla sin duración duplicada'],
})
names=['calcular_ataque.py','preparar_metadatos_bb.py','finalizar_exportacion.py','dagas.bbmodel','presentacion.json','muestras_ataque.json','operaciones_mcp.json','blockbench.geo.json','blockbench.animation.json','shadow_daggers.geo.json','shadow_daggers.animation.json','shadow_daggers.attachable.json','shadow_daggers.render_controllers.json','fidelidad_r4.json','preservacion_r9.json']
if (R/'reloj.mjs').exists():names.append('reloj.mjs')
write('exportacion.json',{
 'source_texture':'../revision_01/shadow_daggers.png','texture_sha256':sha(R.parent/'revision_01/shadow_daggers.png'),
 'files':{n:sha(R/n)for n in names},
 'source_approval':'Forma R4, agarre/tamaños/reposos R9 intactos. Cambio limitado al gesto y fase visual.',
 'method':'MCP edit/export sobre copia R9. Compensación y gesto comparten fase visual suave, separados en huesos disjuntos. Duración visual derivada de DAGGERS_ATTACK_SECONDS.',
 'triangles_visible_upper_bound':672,'status':'Estudio; por validar en cliente. No integrado hasta revisión.',
})
print('R10 candidato listo; geo/RC intactos, reposos R9 y clips con escritores disjuntos.')
