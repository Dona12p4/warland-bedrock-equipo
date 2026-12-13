"""R7: ajusta únicamente poses y escala R6. Forma R4 y hold único permanecen."""
from pathlib import Path
import json,shutil,math
R=Path(__file__).resolve().parent;OLD=R.parent/'revision_06'
def write(n,d):(R/n).write_text(json.dumps(d,ensure_ascii=False,indent=2)+'\n')
if not (R/'dagas.bbmodel').exists():shutil.copyfile(OLD/'dagas.bbmodel',R/'dagas.bbmodel')
p=json.loads((OLD/'presentacion.json').read_text())
p.update(revision='R7',status='Visibilidad R6 aceptada por usuario; agarre y tamaño R7 Por validar',previous_source='../revision_06/dagas.bbmodel')
fp=p['poses_bb']['first_person'];tp=p['poses_bb']['third_person']
fp['dagger_fp_right'].update(position=[1.5,1,0],scale=.65)
fp['dagger_fp_left'].update(position=[-20.5,1,0],scale=.65)
tp['dagger_tp_right'].update(rotation=[90,-83,-90],scale=.85)
tp['dagger_tp_left'].update(rotation=[90,65,90],scale=.85)
p['hold_scales'].update(dagger_fp_right=.65,dagger_fp_left='v.venue_daggers_left ? 0.65 : 0',dagger_tp_right='v.venue_daggers_fp ? 0 : 0.85',dagger_tp_left='!v.venue_daggers_fp && v.venue_daggers_left ? 0.85 : 0')
p['study']['left_screen_offset_bb']=[22,0,0]
p['study']['target_tp_long_axis_bb']=[0,-math.sin(math.radians(10)),-math.cos(math.radians(10))]
p['study']['target_tp_cutting_edge_bb']=[0,-math.cos(math.radians(10)),math.sin(math.radians(10))]
p['study']['tp_correction']='Rx_world(-38°) × pose_world_R6 × Ry_local(180°). Compensa padre derecho18°BB/izquierdo0°BB y agarre-125°BB.'
p['study']['fp_screen_target_estimate']={'right':.73,'left':.29,'basis':'Capturas Arma.mp4 R6: derecha ≈.70, izquierda ≈.50. Separación aumenta 10.5→22 en mismo marco; FOV y movimiento pueden variar.'}
p['size_reference']={'r4_length_y_rotated_vertices':11.893233176253403,'tp_scale':.85,'tp_length_model_units':11.893233176253403*.85,'fp_scale':.65,'fp_length_model_units':11.893233176253403*.65,'vanilla_sprite_pixels':[16,16],'vanilla_equipped_world_scale':'No expuesta en el recurso oficial consultado. Mitad visual de espada es estimación pendiente de cliente.','source':'https://raw.githubusercontent.com/Mojang/bedrock-samples/main/resource_pack/textures/items/iron_sword.png'}
write('presentacion.json',p)
clip='animation.warland_venue.shadow_daggers.hold';ops=[]
for bone in ['dagger_fp_right','dagger_fp_left','dagger_tp_right','dagger_tp_left']:
 camera='third_person' if bone.startswith('dagger_tp_') else 'first_person'
 channels={'scale':p['hold_scales'][bone]}
 if camera=='first_person':channels['position']=fp[bone]['position']
 else:channels['rotation']=tp[bone]['rotation']
 for channel,value in channels.items():ops.append({'op':'set_keyframe','animation':clip,'bone':bone,'channel':channel,'time':0,'value':value if isinstance(value,list) else [value]*3,'interpolation':'linear'})
write('operaciones_mcp.json',ops)
print(len(ops),'canales ajustados; geometría/visibilidad R6 conservadas')
