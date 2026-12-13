"""R9: reposo tipo espada, corte doble y atenuación FP estimada, sólo recursos.
Fase = attack_time público; no reloj propio ni daño adicional.
Convención BB: Rz·Ry·Rx. La compensación supone f=sin(180p), no acceso a variable privada.
"""
import math,json,shutil
from pathlib import Path
ROOT=Path(__file__).resolve().parent;OLD=ROOT.parent/'revision_08'
GAIN=.70
SAMPLES=64
FP_SCALE=.95
LEFT_DELAY=.08
PHASES=[0,.20,.55,1]
CONFIG={
 'gain':GAIN,'samples':SAMPLES,'left_delay':LEFT_DELAY,'phases':PHASES,
 'fp_position_phases':[[0,0,0],[.55,.25,-.15],[-1.8,-.45,.7],[0,0,0]],
 'fp_rotation_phases':[[0,0,0],[-8,-6,-12],[10,8,42],[0,0,0]],
 'tp_pitch_phases':[0,18,-4,0],
 'compensation_position_limit':12,'compensation_rotation_limit':75,
 'native_factor_assumption':'sin(180 * attack_time), inferencia; no se afirma igualdad con first_person_item_rotation_factor privada.',
 'native_fp_base_bb':[-95,45,115],'item_arm_offset_bb':[1,-7,0],
}
def write(n,d):(ROOT/n).write_text(json.dumps(d,ensure_ascii=False,indent=2)+'\n')
def mul(a,b):return [[sum(a[i][k]*b[k][j]for k in range(3))for j in range(3)]for i in range(3)]
def mv(a,v):return[sum(r[i]*v[i]for i in range(3))for r in a]
def tr(a):return[list(x)for x in zip(*a)]
def add(a,b):return[x+y for x,y in zip(a,b)]
def sub(a,b):return[x-y for x,y in zip(a,b)]
def scale(v,s):return[x*s for x in v]
def mat(v):
 x,y,z=[math.radians(n)for n in v];c=math.cos;s=math.sin
 return mul([[c(z),-s(z),0],[s(z),c(z),0],[0,0,1]],mul([[c(y),0,s(y)],[0,1,0],[-s(y),0,c(y)]],[[1,0,0],[0,c(x),-s(x)],[0,s(x),c(x)]]))
def euler(m,reference):
 a=[math.degrees(math.atan2(m[2][1],m[2][2])),math.degrees(math.asin(max(-1,min(1,-m[2][0])))),math.degrees(math.atan2(m[1][0],m[0][0]))]
 variants=[a,[a[0]+180,180-a[1],a[2]+180]]
 candidates=[[v[i]+360*round((reference[i]-v[i])/360)for i in range(3)]for v in variants]
 return min(candidates,key=lambda v:sum((v[i]-reference[i])**2 for i in range(3)))
def sin(d):return math.sin(math.radians(d))
def smooth(t):t=max(0,min(1,t));return t*t*(3-2*t)
def curve(p,values):
 if p<=0 or p>=1:return values[0]
 for i in range(len(PHASES)-1):
  if p<=PHASES[i+1]:
   a,b=values[i:i+2];f=smooth((p-PHASES[i])/(PHASES[i+1]-PHASES[i]));return [x+(y-x)*f for x,y in zip(a,b)]if isinstance(a,list)else a+(b-a)*f
 raise AssertionError()
def native(p):
 if p<=0 or p>=1:return [0,0,0],[0,0,0]
 f=sin(180*p);s=sin(f*(1-p)**2*280);sx=sin(f*p*112)
 return [60*s,-40*s,20*s],[-max(-7,min(999,-15.5*sx))*sx,sin(f*(1-p)**2*200)*7.5-f*p*15,sin(f*p*120)*1.75]
def build():
 if not (ROOT/'dagas.bbmodel').exists():shutil.copyfile(OLD/'dagas.bbmodel',ROOT/'dagas.bbmodel')
 p=json.loads((OLD/'presentacion.json').read_text());p.update(revision='R9',status='Corte doble y atenuación FP estimada Por validar',previous_source='../revision_08/dagas.bbmodel')
 fp=p['poses_bb']['first_person'];tp=p['poses_bb']['third_person']
 for side,sign in [('right',1),('left',-1)]:
  fp['dagger_fp_'+side]['position'][1]=-.5
  fp['dagger_fp_'+side]['rotation'][2]=sign*23
  fp['dagger_fp_'+side]['scale']=FP_SCALE
 p['hold_scales']['dagger_fp_right']=FP_SCALE;p['hold_scales']['dagger_fp_left']=f'v.venue_daggers_left ? {FP_SCALE} : 0'
 p['size_reference'].update(fp_scale=FP_SCALE,fp_length_model_units=p['size_reference']['r4_length_y_rotated_vertices']*FP_SCALE)
 p['grip_reference']['source']='https://raw.githubusercontent.com/Mojang/bedrock-samples/main/resource_pack/models/mobs.json'
 p['attack']=CONFIG
 for side in ['right','left']:p['study']['target_fp_'+side]=mul(p['study']['common_frame_bb'],mat(fp['dagger_fp_'+side]['rotation']))
 G=mat(p['grip_rotation_bb']);R0=mat(CONFIG['native_fp_base_bb']);h=CONFIG['item_arm_offset_bb'];C0=mat(fp['daggers_fp_pose']['rotation']);q0=fp['daggers_fp_pose']['position']
 rest={**{n:fp[n]for n in ['daggers_fp_pose','dagger_fp_right','dagger_fp_left']},**{n:tp[n]for n in ['dagger_tp_right','dagger_tp_left']}}
 samples=[];previous={name:pose['rotation'][:]for name,pose in rest.items()};clamps=[]
 for index in range(SAMPLES+1):
  t=index/SAMPLES;delta,d=native(t);R=mat(add(CONFIG['native_fp_base_bb'],delta));Rres=mat(add(CONFIG['native_fp_base_bb'],scale(delta,1-GAIN)))
  poses={n:{k:list(v)if isinstance(v,list)else v for k,v in pose.items()}for n,pose in rest.items()}
  if 0<t<1:
   C=mul(mul(mul(mul(tr(G),tr(R)),Rres),G),C0)
   rot=euler(C,previous['daggers_fp_pose'])
   q=mv(tr(G),sub(mv(tr(R),add(scale(d,-GAIN),mv(Rres,add(h,mv(G,q0))))),h))
   for channel,value,base,limit in [('rotation',rot,fp['daggers_fp_pose']['rotation'],CONFIG['compensation_rotation_limit']),('position',q,q0,CONFIG['compensation_position_limit'])]:
    limited=[base[i]+max(-limit,min(limit,value[i]-base[i]))for i in range(3)]
    if any(abs(limited[i]-value[i])>1e-8 for i in range(3)):clamps.append([t,channel])
    poses['daggers_fp_pose'][channel]=limited
  for side,sign in [('right',1),('left',-1)]:
   u=t if side=='right' else max(0,min(1,(t-LEFT_DELAY)/(1-LEFT_DELAY)))
   name='dagger_fp_'+side;offset=curve(u,CONFIG['fp_rotation_phases']);offset=[offset[0],sign*offset[1],sign*offset[2]]
   if 0<u<1:
    poses[name]['rotation']=euler(mul(mat(offset),mat(rest[name]['rotation'])),previous[name])
    shift=curve(u,CONFIG['fp_position_phases']);poses[name]['position']=add(rest[name]['position'],[sign*shift[0],shift[1],shift[2]])
   name='dagger_tp_'+side;pitch=curve(u,CONFIG['tp_pitch_phases'])
   # Rx_world(pitch) en esta pose equivale a +/-EulerY; conserva mango/pivote/posición.
   poses[name]['rotation']=add(rest[name]['rotation'],[0,sign*pitch,0])
  if index in [0,SAMPLES]:poses={n:{k:list(v)if isinstance(v,list)else v for k,v in pose.items()}for n,pose in rest.items()}
  for name in previous:previous[name]=poses[name]['rotation'][:]
  samples.append({'p':t,'native_delta_bb':delta,'native_position_bb':d,'native_item_delta_bb':add(d,mv(submat(R,R0),h)),'poses_bb':poses})
 ops=[];clip='animation.warland_venue.shadow_daggers.hold'
 for s in samples:
  for name,pose in s['poses_bb'].items():
   for channel in ['rotation','position']:
    # TP no desplaza: posición constante R8. Evita claves duplicadas innecesarias.
    if channel=='position' and name.startswith('dagger_tp_') and s['p']>0:continue
    value=pose[channel]if s['p'] in [0,1]else[round(n,6)for n in pose[channel]]
    ops.append({'op':'set_keyframe','animation':clip,'bone':name,'channel':channel,'time':s['p'],'value':value,'interpolation':'linear'})
 for name,value in p['hold_scales'].items():ops.append({'op':'set_keyframe','animation':clip,'bone':name,'channel':'scale','time':0,'value':[value]*3,'interpolation':'linear'})
 p['attack']['clamped_samples']=clamps
 write('presentacion.json',p);write('muestras_ataque.json',samples);write('operaciones_mcp.json',ops)
 print('ops',len(ops),'samples',len(samples),'clamps',clamps)
def submat(a,b):return[sub(x,y)for x,y in zip(a,b)]
if __name__=='__main__':build()
