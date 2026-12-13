"""FP antes/después incluye el padre nativo estimado; TP conserva pivotes de mano.
Son estudios ortográficos aproximados, no grabación del cliente.
"""
from pathlib import Path
import json,shutil,math
R=Path(__file__).resolve().parent;P=[0,24,0];CLIP='animation.warland_venue.shadow_daggers.hold'
samples=json.loads((R/'muestras_ataque.json').read_text());p=json.loads((R/'presentacion.json').read_text());cases=[]
for stage,source,fp_scale in [('antes',R.parent/'revision_08/dagas.bbmodel',.85),('despues',R/'dagas.bbmodel',.95)]:
 file=R/('estudio_fp_'+stage+'.bbmodel');shutil.copyfile(source,file)
 m=json.loads(file.read_text());m['animations'][0]['snapping']=64;m['animations'][0]['anim_time_update']='';file.write_text(json.dumps(m,ensure_ascii=False,indent=2)+'\n')
 ops=[{'op':'remove_node','target':'daggers_tp_right'},{'op':'remove_node','target':'daggers_tp_left'},
      {'op':'add_group','name':'padre_nativo_estimado_fp','origin':P,'rotation':[0,0,0]},
      {'op':'update_node','target':'daggers_fp','parent':'padre_nativo_estimado_fp'},
      {'op':'set_keyframe','animation':CLIP,'bone':'daggers_fp_pose','channel':'scale','time':0,'value':[1,1,1],'interpolation':'linear'},
      {'op':'set_keyframe','animation':CLIP,'bone':'dagger_fp_left','channel':'scale','time':0,'value':[fp_scale]*3,'interpolation':'linear'},
 ]
 for sample in samples:
  for channel,value in [('rotation',[sample['native_delta_bb'][i]+p['attack']['native_fp_base_bb'][i]for i in range(3)]),('position',sample['native_item_delta_bb'])]:ops.append({'op':'set_keyframe','animation':CLIP,'bone':'padre_nativo_estimado_fp','channel':channel,'time':sample['p'],'value':value,'interpolation':'linear'})
 cases.append({'file':str(file),'operations':ops})
file=R/'estudio_tp.bbmodel';shutil.copyfile(R/'dagas.bbmodel',file)
m=json.loads(file.read_text());m['animations'][0]['anim_time_update']='';file.write_text(json.dumps(m,ensure_ascii=False,indent=2)+'\n')
ops=[{'op':'remove_node','target':'daggers_fp'}]
for side,rot,offset in [('right',[18,0,0],[-4,0,0]),('left',[0,0,0],[4,0,0])]:
 parent='mano_aproximada_'+side
 ops += [{'op':'add_group','name':parent,'origin':P,'rotation':rot},{'op':'update_node','target':'daggers_tp_'+side,'parent':parent},
 {'op':'set_keyframe','animation':CLIP,'bone':parent,'channel':'position','time':0,'value':offset,'interpolation':'linear'},
 {'op':'set_keyframe','animation':CLIP,'bone':'dagger_tp_'+side,'channel':'scale','time':0,'value':[1.1]*3,'interpolation':'linear'}]
reference=json.loads((R.parent/'revision_08/operaciones_estudios_mcp.json').read_text())[0]['operations']
for item in reference:
 if item['op'] in ['add_texture','add_cube']:
  if 'parent' in item:item['parent']=item['parent'].replace('brazo_aproximado_','mano_aproximada_')
  ops.append(item)
cases.append({'file':str(file),'operations':ops})
(R/'operaciones_estudios_mcp.json').write_text(json.dumps(cases,ensure_ascii=False,indent=2)+'\n')
print('Estudios preparados')
