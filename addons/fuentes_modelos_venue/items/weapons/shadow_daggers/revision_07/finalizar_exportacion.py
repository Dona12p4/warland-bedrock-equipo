"""Comprueba forma R6 intacta y conserva selección hold aceptada en el cliente."""
from pathlib import Path
import json,hashlib,shutil
R=Path(__file__).resolve().parent;OLD=R.parent/'revision_06'
read=lambda p:json.loads(p.read_text())
def write(n,d):(R/n).write_text(json.dumps(d,ensure_ascii=False,indent=2)+'\n')
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
assert (R/'blockbench.geo.json').read_bytes()==(OLD/'blockbench.geo.json').read_bytes()
for n in ['shadow_daggers.geo.json','shadow_daggers.attachable.json','shadow_daggers.render_controllers.json','fidelidad_r4.json']:shutil.copyfile(OLD/n,R/n)
a=read(R/'blockbench.animation.json');a['format_version']='1.10.0';write('shadow_daggers.animation.json',a)
m=read(R/'dagas.bbmodel');old=read(OLD/'dagas.bbmodel')
for field in ['elements','groups','outliner','textures','resolution']:assert m[field]==old[field],field
write('preservacion_r6.json',{
 'source_model_sha256':sha(OLD/'dagas.bbmodel'),
 'geometry_mcp_identical_bytes':True,'geometry_resource_identical_bytes':True,
 'unchanged_model_fields':['elements','groups','outliner','textures','resolution'],
 'source_geometry_sha256':sha(OLD/'shadow_daggers.geo.json'),'current_geometry_sha256':sha(R/'shadow_daggers.geo.json'),
 'attachable_and_controller_identical_bytes':True,
 'changed_channels':['dagger_fp_right/position','dagger_fp_left/position','dagger_fp_right/scale','dagger_fp_left/scale','dagger_tp_right/rotation','dagger_tp_left/rotation','dagger_tp_right/scale','dagger_tp_left/scale'],
})
names=['dagas.bbmodel','presentacion.json','operaciones_mcp.json','blockbench.geo.json','blockbench.animation.json','shadow_daggers.geo.json','shadow_daggers.animation.json','shadow_daggers.attachable.json','shadow_daggers.render_controllers.json','fidelidad_r4.json','preservacion_r6.json']
write('exportacion.json',{
 'source_texture':'../revision_01/shadow_daggers.png','texture_sha256':sha(R.parent/'revision_01/shadow_daggers.png'),
 'files':{n:sha(R/n) for n in names},
 'source_approval':'Forma R4 y visibilidad R6 aceptadas. R7 ajusta lados FP, filo TP y tamaño según vídeo Arma.',
 'method':'MCP edit sobre copia R6: 8 canales de pose/escala; export_geometry idéntica byte a byte. Formatos de recursos conservados.',
 'triangles_visible_upper_bound':672,'status':'Por validar: separación FP, filo abajo TP y tamaño aparente frente a espada vanilla.',
})
print('R7 exportada; geometría, attachable y controlador idénticos a R6.')
