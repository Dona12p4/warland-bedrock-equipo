"""Conserva geometría/poses R5 y empaqueta selección de cámara en un único hold."""
from pathlib import Path
import json,hashlib,shutil
R=Path(__file__).resolve().parent;OLD=R.parent/'revision_05'
read=lambda p:json.loads(p.read_text())
def write(n,d):(R/n).write_text(json.dumps(d,ensure_ascii=False,indent=2)+'\n')
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
assert (R/'blockbench.geo.json').read_bytes()==(OLD/'blockbench.geo.json').read_bytes()
shutil.copyfile(OLD/'shadow_daggers.geo.json',R/'shadow_daggers.geo.json')
a=read(R/'blockbench.animation.json');a['format_version']='1.10.0';write('shadow_daggers.animation.json',a)
at=read(OLD/'shadow_daggers.attachable.json');d=at['minecraft:attachable']['description']
d['animations']={'hold':'animation.warland_venue.shadow_daggers.hold'}
d['scripts']['pre_animation']=['v.venue_daggers_fp = c.is_first_person;',*d['scripts']['pre_animation']]
d['scripts']['animate']=['hold']
write('shadow_daggers.attachable.json',at)
rc=read(OLD/'shadow_daggers.render_controllers.json')
del rc['render_controllers']['controller.render.warland_venue.shadow_daggers']['part_visibility']
write('shadow_daggers.render_controllers.json',rc)
m=read(R/'dagas.bbmodel');old=read(OLD/'dagas.bbmodel')
for field in ['elements','groups','outliner','textures','resolution']:assert m[field]==old[field],field
shutil.copyfile(OLD/'fidelidad_r4.json',R/'fidelidad_r4.json')
write('preservacion_r5.json',{
 'source_model_sha256':sha(OLD/'dagas.bbmodel'),
 'geometry_mcp_identical_bytes':True,'geometry_resource_identical_bytes':True,
 'unchanged_model_fields':['elements','groups','outliner','textures','resolution'],
 'source_geometry_sha256':sha(OLD/'shadow_daggers.geo.json'),
 'current_geometry_sha256':sha(R/'shadow_daggers.geo.json'),
 'active_pose_source':'../revision_05/presentacion.json; rotación/posición de cada rama tomadas de su cámara activa, sin cambios',
})
names=['dagas.bbmodel','presentacion.json','operaciones_mcp.json','blockbench.geo.json','blockbench.animation.json','shadow_daggers.geo.json','shadow_daggers.animation.json','shadow_daggers.attachable.json','shadow_daggers.render_controllers.json','fidelidad_r4.json','preservacion_r5.json']
write('exportacion.json',{
 'source_texture':'../revision_01/shadow_daggers.png','texture_sha256':sha(R.parent/'revision_01/shadow_daggers.png'),
 'files':{n:sha(R/n) for n in names},
 'source_approval':'Forma R4 aprobada. Corrección de visibilidad tras prueba R5 con ambas dagas invisibles.',
 'method':'Copia R5, MCP edit elimina dos clips y crea hold único con escalas Molang; export_geometry idéntica byte a byte. Animación RP mantiene formato 1.10.0.',
 'triangles_visible_upper_bound':672,
 'status':'Por validar: visibilidad real FP/TP, offhand y cambios de cámara en Bedrock.',
})
print('R6 exportada; geometría y poses activas R5 preservadas.')
