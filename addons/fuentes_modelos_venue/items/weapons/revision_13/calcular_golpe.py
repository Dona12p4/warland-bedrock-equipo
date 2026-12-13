"""Rotaciones aditivas respecto a fino84/TP vigentes, sin deformar ni desplazar agarre."""
import math,json
from pathlib import Path
D=math.pi/180
mul=lambda a,b:[[sum(a[i][k]*b[k][j] for k in range(3)) for j in range(3)] for i in range(3)]
t=lambda a:list(map(list,zip(*a)))
rx=lambda d:[[1,0,0],[0,math.cos(d*D),-math.sin(d*D)],[0,math.sin(d*D),math.cos(d*D)]]
ry=lambda d:[[math.cos(d*D),0,math.sin(d*D)],[0,1,0],[-math.sin(d*D),0,math.cos(d*D)]]
rz=lambda d:[[math.cos(d*D),-math.sin(d*D),0],[math.sin(d*D),math.cos(d*D),0],[0,0,1]]
def mat(a):return mul(rz(a[2]),mul(ry(a[1]),rx(a[0])))
def curve(time,amount):
 keys=[(0,0),(.18,-amount*.5),(.42,amount),(.72,amount*.12),(1,0)]
 for (a,x),(b,y) in zip(keys,keys[1:]):
  if a<=time<=b:
   u=(time-a)/(b-a);u=u*u*(3-2*u);return x+(y-x)*u
 return 0
poses=[]
for name,base,pre,amp in [('first',[160.67,-74.25,79.02],mul(mat([-95,45,115]),rx(-125)),52),('third',[45,0,180],rx(-110),30)]:
 keys=[];previous=base
 for i in range(51):
  tm=i/50;m=mul(t(pre),mul(rx(curve(tm,amp)),mul(pre,mat(base))))
  a=[math.atan2(m[2][1],m[2][2])/D,math.asin(max(-1,min(1,-m[2][0])))/D,math.atan2(m[1][0],m[0][0])/D]
  # Dos representaciones Euler equivalentes; elegir la más cercana evita saltos180.
  candidates=[a,[a[0]+180,180-a[1],a[2]+180]]
  candidates=[[v+360*round((old-v)/360) for v,old in zip(c,previous)] for c in candidates]
  a=min(candidates,key=lambda c:sum((v-old)**2 for v,old in zip(c,previous)));previous=a
  value=[round(v-b,4) for v,b in zip(a,base)]
  if i in [0,50]:value=[0,0,0]
  keys.append({'time':tm,'value':value})
 poses.append({'name':f'animation.warland_venue.scythe.attack_{name}_person','keys':keys})
Path(__file__).with_name('golpe.json').write_text(json.dumps(poses,indent=2))
