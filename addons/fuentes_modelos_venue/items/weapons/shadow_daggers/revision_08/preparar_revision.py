"""R8: seis canales, sin alterar forma ni orientación/selección R7."""
from pathlib import Path
import json,shutil
R=Path(__file__).resolve().parent;OLD=R.parent/'revision_07'
FP_SCALE=.85
TP_SCALE=1.1
TP_POSITION_BB=[0,1.679517,-.655152]
def write(n,d):(R/n).write_text(json.dumps(d,ensure_ascii=False,indent=2)+'\n')
if not (R/'dagas.bbmodel').exists():shutil.copyfile(OLD/'dagas.bbmodel',R/'dagas.bbmodel')
p=json.loads((OLD/'presentacion.json').read_text())
p.update(revision='R8',status='Posiciones R7 aceptadas; tamaño y agarre TP R8 Por validar',previous_source='../revision_07/dagas.bbmodel')
for side in ['right','left']:
 p['poses_bb']['first_person']['dagger_fp_'+side]['scale']=FP_SCALE
 p['poses_bb']['third_person']['dagger_tp_'+side].update(scale=TP_SCALE,position=TP_POSITION_BB)
p['hold_scales'].update(dagger_fp_right=FP_SCALE,dagger_fp_left=f'v.venue_daggers_left ? {FP_SCALE} : 0',dagger_tp_right=f'v.venue_daggers_fp ? 0 : {TP_SCALE}',dagger_tp_left=f'!v.venue_daggers_fp && v.venue_daggers_left ? {TP_SCALE} : 0')
p['size_reference'].update(tp_scale=TP_SCALE,tp_length_model_units=p['size_reference']['r4_length_y_rotated_vertices']*TP_SCALE,fp_scale=FP_SCALE,fp_length_model_units=p['size_reference']['r4_length_y_rotated_vertices']*FP_SCALE)
p['grip_reference']={
 'source':'https://raw.githubusercontent.com/Mojang/bedrock-samples/main/resource_pack/models/entity/mobs.json',
 'basis':'Coordenadas Blockbench relativas al locator de ítem, antes del movimiento del brazo.',
 'slim_right_arm_bounds':[[-2,-3,-3],[1,9,1]],
 'slim_left_arm_bounds':[[-1,-3,-3],[2,9,1]],
 'steve_arm_bounds':[[-2,-3,-3],[2,9,1]],
 'hand_proxy_y':[-3,0],
 'hand_proxy_note':'Aproximación de palma: tres unidades inferiores del cubo de brazo. No es un hueso ni volumen oficial independiente.',
 'desired_hilt_arm_delta':[0,-1.5,-1],
 'tp_child_position_bb':TP_POSITION_BB,
 'derivation':'inverse(Rx(-125°)) × [0,-1.5,-1]. Traslación sobre padre del hueso; no aplicar su rotación final de pose al offset.',
 'slim_center_x_error':.5,
 'guard_center_local':[0,2.12,0],
 'limitation':'Binding de cliente y manos/animaciones finales requieren prueba en Bedrock; volumen de mano aproximado.'
}
write('presentacion.json',p)
clip='animation.warland_venue.shadow_daggers.hold';ops=[]
for bone in ['dagger_fp_right','dagger_fp_left','dagger_tp_right','dagger_tp_left']:
 channels={'scale':p['hold_scales'][bone]}
 if bone.startswith('dagger_tp_'):channels['position']=TP_POSITION_BB
 for channel,value in channels.items():ops.append({'op':'set_keyframe','animation':clip,'bone':bone,'channel':channel,'time':0,'value':value if isinstance(value,list) else [value]*3,'interpolation':'linear'})
write('operaciones_mcp.json',ops)
print(len(ops),'canales ajustados; forma/orientación/FPpos/visibilidad R7 conservadas')
