"""Genera operaciones MCP R6 sobre copia R5 sin alterar geometría ni poses activas."""
from pathlib import Path
import json,shutil
R=Path(__file__).resolve().parent;OLD=R.parent/'revision_05'
def write(name,data):(R/name).write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n')
source=R/'dagas.bbmodel'
if not source.exists():shutil.copyfile(OLD/'dagas.bbmodel',source)
p=json.loads((OLD/'presentacion.json').read_text())
p.update(revision='R6',status='Corrección de visibilidad; cliente Por validar',previous_source='../revision_05/dagas.bbmodel')
scales={
 'daggers_fp_pose':'v.venue_daggers_fp ? 1 : 0',
 'dagger_fp_right':.8,
 'dagger_fp_left':'v.venue_daggers_left ? 0.8 : 0',
 'dagger_tp_right':'v.venue_daggers_fp ? 0 : 1',
 'dagger_tp_left':'!v.venue_daggers_fp && v.venue_daggers_left ? 1 : 0',
}
p['hold_scales']=scales
p['visibility_method']='Un clip hold siempre activo; escala heredada para FP y escala directa para TP. Sin part_visibility.'
write('presentacion.json',p)
clip='animation.warland_venue.shadow_daggers.hold'
ops=[{'op':'remove_animation','animation':'animation.warland_venue.shadow_daggers.'+n} for n in ['first_person','third_person']]
ops.append({'op':'add_animation','name':clip,'length':1,'loop':'loop','snapping':20})
for bone,scale in scales.items():
 camera='third_person' if bone.startswith('dagger_tp_') else 'first_person'
 for channel,value in {**p['poses_bb'][camera][bone],'scale':scale}.items():
  ops.append({'op':'set_keyframe','animation':clip,'bone':bone,'channel':channel,'time':0,'value':value if isinstance(value,list) else [value]*3,'interpolation':'linear'})
write('operaciones_mcp.json',ops)
print(len(ops),'operaciones; geometría R5 intacta')
