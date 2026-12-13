"""R9: recursos desde MCP; copia explícita del anim_time_update guardado en BB."""
from pathlib import Path
import json,hashlib,shutil
R=Path(__file__).resolve().parent;OLD=R.parent/'revision_08'
read=lambda p:json.loads(p.read_text())
def write(n,d):(R/n).write_text(json.dumps(d,ensure_ascii=False,indent=2)+'\n')
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
assert (R/'blockbench.geo.json').read_bytes()==(OLD/'blockbench.geo.json').read_bytes()
for n in ['shadow_daggers.geo.json','shadow_daggers.render_controllers.json','fidelidad_r4.json']:shutil.copyfile(OLD/n,R/n)
m=read(R/'dagas.bbmodel');old=read(OLD/'dagas.bbmodel')
for field in ['elements','groups','outliner','textures','resolution']:assert m[field]==old[field],field
assert len(m['animations'])==1
animation=m['animations'][0];assert animation['anim_time_update']=='v.venue_daggers_attack'
a=read(R/'blockbench.animation.json');a['format_version']='1.10.0'
a['animations'][animation['name']]['anim_time_update']=animation['anim_time_update']
write('shadow_daggers.animation.json',a)
at=read(OLD/'shadow_daggers.attachable.json')
at['minecraft:attachable']['description']['scripts']['pre_animation'] += [
 'v.venue_daggers_raw_attack = (c.owning_entity->v.attack_time);',
 'v.venue_daggers_attack = math.clamp(v.venue_daggers_raw_attack, 0.0, 1.0);',
]
write('shadow_daggers.attachable.json',at)
write('preservacion_r8.json',{
 'source_model_sha256':sha(OLD/'dagas.bbmodel'),
 'geometry_mcp_identical_bytes':True,'geometry_resource_identical_bytes':True,'controller_identical_bytes':True,
 'unchanged_model_fields':['elements','groups','outliner','textures','resolution'],
 'source_geometry_sha256':sha(OLD/'shadow_daggers.geo.json'),'current_geometry_sha256':sha(R/'shadow_daggers.geo.json'),
 'tp_rest':'Rotación/posición/escala exactas R8 en p=0 y p=1; TP posición constante durante ataque.',
 'export_adapter':['format_version de animación 1.8.0 a 1.10.0','anim_time_update copiado desde BB; MCP no lo exporta'],
})
names=['dagas.bbmodel','presentacion.json','muestras_ataque.json','operaciones_mcp.json','blockbench.geo.json','blockbench.animation.json','shadow_daggers.geo.json','shadow_daggers.animation.json','shadow_daggers.attachable.json','shadow_daggers.render_controllers.json','fidelidad_r4.json','preservacion_r8.json']
write('exportacion.json',{
 'source_texture':'../revision_01/shadow_daggers.png','texture_sha256':sha(R.parent/'revision_01/shadow_daggers.png'),
 'files':{n:sha(R/n)for n in names},
 'source_approval':'Forma R4, agarre TP R8 y visibilidad conservados. Reposo FP tipo espada y corte doble visual autorizados.',
 'method':'MCP edit/export sobre copia R8; fase desde attack_time público, sin reloj nuevo. Compensación FP estimada .70 con f=sin(180p).',
 'triangles_visible_upper_bound':672,'status':'Por validar: movimiento FP real con nativo, corte doble y agarre durante animación.',
})
print('R9 recursos listos; geo/RC intactos, un único hold con fase pública.')
