"""R5: prepara operaciones MCP reproducibles sin modificar el modelo aprobado R4.
Las matrices son Blockbench Z·Y·X; el codec Bedrock invierte X de posiciones y X/Y de Euler.
No reconstruye ni simplifica la forma: copia cada cubo R4 trasladando su agarre a P.
"""
import json, math, hashlib
from pathlib import Path
ROOT=Path(__file__).resolve().parent
R4=ROOT.parent/'revision_04'
P=[0,24,0]
def write(name,data): (ROOT/name).write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n')
def mul(a,b): return [[sum(a[i][k]*b[k][j] for k in range(3)) for j in range(3)] for i in range(3)]
def tr(a): return [list(x) for x in zip(*a)]
def mat(v):
 x,y,z=[math.radians(n) for n in v];c,s=math.cos,math.sin
 return mul([[c(z),-s(z),0],[s(z),c(z),0],[0,0,1]],mul([[c(y),0,s(y)],[0,1,0],[-s(y),0,c(y)]],[[1,0,0],[0,c(x),-s(x)],[0,s(x),c(x)]]))
def euler(m): return [round(math.degrees(v),6) for v in [math.atan2(m[2][1],m[2][2]),math.asin(max(-1,min(1,-m[2][0]))),math.atan2(m[1][0],m[0][0])]]
def dot(a,b): return sum(x*y for x,y in zip(a,b))
def unit(v): return [n/math.sqrt(dot(v,v)) for n in v]
def cross(a,b): return [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
def target_y(long):
 y=unit(long); camera=[0,0,1];n=unit([camera[i]-dot(camera,y)*y[i] for i in range(3)])
 z=[-v for v in n];x=cross(y,z)
 return tr([x,y,z])
NATIVE_FP=[-95,45,115];GRIP=[-125,0,0];BASE=[-.66,2.19,.86]
pre=mul(mat(NATIVE_FP),mat(GRIP));B=[[-1,0,0],[0,1,0],[0,0,-1]]
right=target_y([.26,.93,-.26]);left=target_y([-.26,.93,-.26])
# Conversión de ejes R3 (longitud Z, cara X) a R4 (longitud Y, cara -Z).
Q=[[0,0,-1],[-1,0,0],[0,1,0]]
fp={
 'daggers_fp_pose':{'rotation':euler(mul(tr(pre),B)),'position':BASE,'scale':1},
 'dagger_fp_right':{'rotation':euler(mul(tr(B),right)),'position':[0,0,0],'scale':.8},
 'dagger_fp_left':{'rotation':euler(mul(tr(B),left)),'position':[-10.5,0,0],'scale':.8},
 'dagger_tp_right':{'rotation':[0,0,0],'position':[0,0,0],'scale':0},
 'dagger_tp_left':{'rotation':[0,0,0],'position':[0,0,0],'scale':0},
}
tp={
 'daggers_fp_pose':{'rotation':[0,0,0],'position':[0,0,0],'scale':0},
 'dagger_fp_right':{'rotation':[0,0,0],'position':[0,0,0],'scale':0},
 'dagger_fp_left':{'rotation':[0,0,0],'position':[0,0,0],'scale':0},
 'dagger_tp_right':{'rotation':euler(mul(mat([45,0,180]),Q)),'position':[0,0,0],'scale':1},
 'dagger_tp_left':{'rotation':euler(mul(mat([-27,0,0]),Q)),'position':[0,0,0],'scale':1},
}
write('presentacion.json',{
 'revision':'R5','status':'Integración visual aprobada; cliente Por validar',
 'source':'../revision_04/dagas_propuesta.bbmodel','grip_pivot_bb':P,'grip_rotation_bb':GRIP,
 'poses_bb':{'first_person':fp,'third_person':tp},
 'study':{'native_fp_euler_bb':NATIVE_FP,'common_frame_bb':B,'target_fp_right':right,'target_fp_left':left,'left_screen_offset_bb':[10.5,0,0],'native_tp_right_bb':[18,0,0],'native_tp_left_bb':[0,0,0],'limitation':'Cámara ortográfica y padre nativo aproximados. No sustituye prueba de cliente.'},
 'shape':'28 cubos R4 por daga; 4 copias de cámara, 56 cubos visibles con offhand vacío; PNG y UV sin cambios',
})
model=json.loads((R4/'dagas_propuesta.bbmodel').read_text())
ops=[{'op':'set_model_properties','model_identifier':'warland_venue.shadow_daggers_pair'}]
def group(name,parent=None,rotation=None):
 d={'op':'add_group','name':name,'origin':P,'rotation':rotation or [0,0,0]}
 if parent:d['parent']=parent
 ops.append(d)
group('daggers_fp',rotation=GRIP);group('daggers_fp_pose','daggers_fp')
group('dagger_fp_right','daggers_fp_pose');group('dagger_fp_left','daggers_fp_pose')
group('daggers_tp_right',rotation=GRIP);group('dagger_tp_right','daggers_tp_right')
group('daggers_tp_left',rotation=GRIP);group('dagger_tp_left','daggers_tp_left')
for copy,source in [('dagger_fp_right','daga_derecha'),('dagger_fp_left','daga_izquierda'),('dagger_tp_right','daga_derecha'),('dagger_tp_left','daga_izquierda')]:
 oldpivot=next(g['origin'] for g in model['groups'] if g['name']==source)
 for c in model['elements']:
  if not c['name'].startswith(source+'_'):continue
  d={'op':'add_cube','name':c['name'].replace(source,copy,1),'parent':copy,'box_uv':False,'texture':'atlas_aprobado_R1','faces':c['faces'],'rotation':c.get('rotation',[0,0,0])}
  for k in ['from','to','origin']:d[k]=[round(c[k][i]-oldpivot[i]+P[i],10) for i in range(3)]
  if 'inflate'in c:d['inflate']=c['inflate']
  ops.append(d)
for name,poses in [('first_person',fp),('third_person',tp)]:
 clip='animation.warland_venue.shadow_daggers.'+name
 ops.append({'op':'add_animation','name':clip,'length':1,'loop':'loop','snapping':20})
 for bone,channels in poses.items():
  for channel,value in channels.items():
   ops.append({'op':'set_keyframe','animation':clip,'bone':bone,'channel':channel,'time':0,'value':value if isinstance(value,list) else [value]*3,'interpolation':'linear'})
write('operaciones_mcp.json',ops)
print(json.dumps({'operations':len(ops),'fp':fp,'tp':tp},indent=2))
