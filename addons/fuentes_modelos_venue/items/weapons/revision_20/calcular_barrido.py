"""R20: tumbar en plano XZ, barrer 180 grados sobre Y, recuperar reposo.
Matrices en espacio del preset de estudio; geometría y poses base intactas.
"""
import math,json
from pathlib import Path
D=math.pi/180
mul=lambda a,b:[[sum(a[i][k]*b[k][j] for k in range(3)) for j in range(3)] for i in range(3)]
t=lambda a:list(map(list,zip(*a)))
rx=lambda d:[[1,0,0],[0,math.cos(d*D),-math.sin(d*D)],[0,math.sin(d*D),math.cos(d*D)]]
ry=lambda d:[[math.cos(d*D),0,math.sin(d*D)],[0,1,0],[-math.sin(d*D),0,math.cos(d*D)]]
rz=lambda d:[[math.cos(d*D),-math.sin(d*D),0],[math.sin(d*D),math.cos(d*D),0],[0,0,1]]
def mat(a):return mul(rz(a[2]),mul(ry(a[1]),rx(a[0])))
def quat(m):
 tr=sum(m[i][i] for i in range(3))
 if tr>0:
  s=math.sqrt(tr+1)*2;return [s/4,(m[2][1]-m[1][2])/s,(m[0][2]-m[2][0])/s,(m[1][0]-m[0][1])/s]
 i=max(range(3),key=lambda j:m[j][j]);j=(i+1)%3;k=(i+2)%3;s=math.sqrt(1+m[i][i]-m[j][j]-m[k][k])*2
 q=[0]*4;q[0]=(m[k][j]-m[j][k])/s;q[i+1]=s/4;q[j+1]=(m[j][i]+m[i][j])/s;q[k+1]=(m[k][i]+m[i][k])/s;return q
def qmat(q):
 w,x,y,z=q;return [[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],[2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],[2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]]
def slerp(a,b,u):
 q,r=quat(a),quat(b);dot=sum(x*y for x,y in zip(q,r))
 if dot<0:r=[-x for x in r];dot=-dot
 if dot>.9995:
  v=[x+(y-x)*u for x,y in zip(q,r)];n=math.sqrt(sum(x*x for x in v));return qmat([x/n for x in v])
 theta=math.acos(max(-1,min(1,dot)));den=math.sin(theta)
 return qmat([(x*math.sin((1-u)*theta)+y*math.sin(u*theta))/den for x,y in zip(q,r)])
def smooth(u):return u*u*(3-2*u)
ROOT=Path(__file__).resolve().parent
cfg=json.loads((ROOT/'barrido.config.json').read_text())

def state(time,view):
 c=cfg[view];a=cfg['phases']['prepare'];b=a+cfg['phases']['sweep']
 if time<=a:
  u=smooth(time/a);return u,0,[x*u for x in c['prepare_position']]
 if time<=b:
  u=smooth((time-a)/(b-a));return 1,cfg['sweep_degrees']*u,[x+(y-x)*u for x,y in zip(c['prepare_position'],c['sweep_position'])]
 u=smooth((time-b)/(1-b));return 1-u,cfg['sweep_degrees']*(1-u),[x*(1-u) for x in c['sweep_position']]

def generate():
 poses=[]
 for name,view,base,pre in [('first','fp',[160.67,-74.25,79.02],mul(mat([-95,45,115]),rx(-125))),('third','tp',[45,0,180],rx(-107))]:
  # Después de scythe_art Rx45: normal de la hoja=+X, mango=+Z.
  # Esta base lleva normal a +Y y mango hacia -X (derecha en pantalla).
  prepared=mul(ry(-90 if view=='fp' else 90),rz(90));rest=mul(pre,mat(base));keys=[];previous=base
  steps=cfg['sampling_steps']
  for n in range(steps+1):
   tm=n/steps;flatten,yaw,position=state(tm,view)
   world=mul(ry(yaw),slerp(rest,prepared,flatten));m=mul(t(pre),world)
   a=[math.atan2(m[2][1],m[2][2])/D,math.asin(max(-1,min(1,-m[2][0])))/D,math.atan2(m[1][0],m[0][0])/D]
   candidates=[a,[a[0]+180,180-a[1],a[2]+180]];candidates=[[v+360*round((old-v)/360) for v,old in zip(c,previous)] for c in candidates]
   a=min(candidates,key=lambda c:sum((v-old)**2 for v,old in zip(c,previous)));previous=a
   value=[round(v-b,4) for v,b in zip(a,base)];local=[round(sum(t(pre)[i][k]*position[k] for k in range(3)),4) for i in range(3)]
   if n in [0,steps]:value=[0,0,0];local=[0,0,0]
   keys.append({'time':tm,'rotation':value,'position':local,'study_flatten':flatten,'study_yaw':yaw,'study_position':position})
  poses.append({'name':f'animation.warland_venue.scythe.attack_{name}_person','keys':keys})
 return poses
if __name__=='__main__':(ROOT/'barrido.json').write_text(json.dumps(generate(),indent=2)+'\n')
