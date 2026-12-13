"""Barrido horizontal: deltas compensados desde poses vigentes. Una configuración para todo."""
import math,json
from pathlib import Path
D=math.pi/180
mul=lambda a,b:[[sum(a[i][k]*b[k][j] for k in range(3)) for j in range(3)] for i in range(3)]
t=lambda a:list(map(list,zip(*a)))
rx=lambda d:[[1,0,0],[0,math.cos(d*D),-math.sin(d*D)],[0,math.sin(d*D),math.cos(d*D)]]
ry=lambda d:[[math.cos(d*D),0,math.sin(d*D)],[0,1,0],[-math.sin(d*D),0,math.cos(d*D)]]
rz=lambda d:[[math.cos(d*D),-math.sin(d*D),0],[math.sin(d*D),math.cos(d*D),0],[0,0,1]]
def mat(a):return mul(rz(a[2]),mul(ry(a[1]),rx(a[0])))

ROOT=Path(__file__).resolve().parent
cfg=json.loads((ROOT/'barrido.config.json').read_text())
assert abs(sum(cfg['phases'].values())-1)<1e-9

def state(time,view):
 c=cfg[view];a=cfg['phases']['prepare'];b=a+cfg['phases']['sweep']
 knots=[(0,0,0,[0,0,0]),(a,c['prepare_yaw'],c['prepare_roll'],c['prepare_position']),(b,c['sweep_yaw'],c['sweep_roll'],c['sweep_position']),(b+cfg['follow_through'],c['sweep_yaw'],c['sweep_roll'],c['sweep_position']),(1,0,0,[0,0,0])]
 assert b+cfg['follow_through']<1
 for (t0,y0,r0,p0),(t1,y1,r1,p1) in zip(knots,knots[1:]):
  if t0<=time<=t1:
   u=(time-t0)/(t1-t0);u=u*u*(3-2*u)
   return y0+(y1-y0)*u,r0+(r1-r0)*u,[x+(y-x)*u for x,y in zip(p0,p1)]
 return 0,0,[0,0,0]

poses=[]
for name,view,base,pre in [('first','fp',[160.67,-74.25,79.02],mul(mat([-95,45,115]),rx(-125))),('third','tp',[45,0,180],rx(-110))]:
 keys=[];previous=base
 times=sorted(set([i/100 for i in range(101)]+[cfg['phases']['prepare'],cfg['phases']['prepare']+cfg['phases']['sweep'],cfg['phases']['prepare']+cfg['phases']['sweep']+cfg['follow_through']]))
 for tm in times:
  yaw,roll,world_position=state(tm,view)
  m=mul(t(pre),mul(mul(rz(roll),ry(yaw)),mul(pre,mat(base))))
  a=[math.atan2(m[2][1],m[2][2])/D,math.asin(max(-1,min(1,-m[2][0])))/D,math.atan2(m[1][0],m[0][0])/D]
  candidates=[a,[a[0]+180,180-a[1],a[2]+180]]
  candidates=[[v+360*round((old-v)/360) for v,old in zip(c,previous)] for c in candidates]
  a=min(candidates,key=lambda c:sum((v-old)**2 for v,old in zip(c,previous)));previous=a
  value=[round(v-b,4) for v,b in zip(a,base)]
  position=[round(sum(t(pre)[i][k]*world_position[k] for k in range(3)),4) for i in range(3)]
  if tm in [0,1]:value=[0,0,0];position=[0,0,0]
  keys.append({'time':tm,'rotation':value,'position':position,'study_yaw':yaw,'study_roll':roll,'study_position':world_position})
 poses.append({'name':f'animation.warland_venue.scythe.attack_{name}_person','keys':keys})
(ROOT/'barrido.json').write_text(json.dumps(poses,indent=2)+'\n')
