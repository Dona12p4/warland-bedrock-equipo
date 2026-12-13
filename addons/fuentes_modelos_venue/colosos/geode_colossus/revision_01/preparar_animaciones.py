"""Studio animation curves. Geometry stays in the model; no game logic."""
from pathlib import Path
import math,json
R=Path(__file__).resolve().parent;ops=[];meta=[]
legs=['front_left','front_right','back_left','back_right']
def key(clip,bone,channel,t,v):ops.append(dict(op='set_keyframe',animation=clip,bone=bone,channel=channel,time=round(t,6),value=[round(x,6) for x in v],interpolation='linear'))
def smooth(x):x=max(0,min(1,x));return x*x*(3-2*x)
def curve(t,keys):
 for (a,x),(b,y) in zip(keys,keys[1:]):
  if a<=t<=b:return x+(y-x)*smooth((t-a)/(b-a))
 return keys[-1][1] if t>=keys[-1][0] else keys[0][1]
def leg_pose(c,name,t,angle,body_y,lift=0):
 key(c,name,'rotation',t,[angle,0,0]);key(c,name,'position',t,[0,lift-body_y-22*(1-math.cos(math.radians(angle))),0]);key(c,name+'_foot','rotation',t,[-angle,0,0])
for short,duration,loop in [('idle',4,'loop'),('walk',3.2,'loop'),('stomp',2.6,'once'),('shake',1.4,'once'),('petrify',4,'hold')]:
 c='animation.warland_venue.geode_colossus.'+short;ops.append(dict(op='add_animation',name=c,length=duration,loop=loop,snapping=30));steps=round(duration*30)
 meta.append(dict(name=c,length=duration,loop=loop,sample_rate=30))
 for i in range(steps+1):
  t=duration*i/steps;phase=t/duration;w=2*math.pi*phase
  if short=='idle':
   by=.35*math.sin(w);key(c,'body','position',t,[0,by,0]);key(c,'head','rotation',t,[math.sin(w)*1.2,0,0]);key(c,'tail','rotation',t,[0,math.sin(w)*3,0])
   for leg in legs:leg_pose(c,leg,t,0,by)
  elif short=='walk':
   by=.3*math.sin(2*w);key(c,'body','position',t,[0,by,0]);key(c,'head','rotation',t,[1.7*math.sin(2*w),math.sin(w),0]);key(c,'tail','rotation',t,[0,math.sin(w-.4)*5,0])
   for j,leg in enumerate(legs):
    p=(phase+[0,.5,.75,.25][j])%1;angle=11*math.cos(2*math.pi*p);lift=3.5*max(0,math.sin(2*math.pi*p))**2
    leg_pose(c,leg,t,angle,by,lift)
  elif short=='stomp':
   # 0-.4 settle, .4-1.1 preparation, 1.1-1.3 strike, 1.3-2.6 recovery.
   by=curve(t,[(0,0),(.4,-1),(.9,2),(1.12,2),(1.3,-1.2),(1.55,.6),(2.1,0),(2.6,0)])
   lift=curve(t,[(0,0),(.4,0),(1.0,14),(1.12,14),(1.3,0),(2.6,0)])
   angle=curve(t,[(0,0),(.4,3),(1,-22),(1.12,-22),(1.3,0),(2.6,0)])
   key(c,'body','position',t,[0,by,0]);key(c,'head','rotation',t,[curve(t,[(0,0),(.9,-7),(1.12,-7),(1.3,7),(1.6,-2),(2.3,0),(2.6,0)]),0,0])
   for leg in legs:leg_pose(c,leg,t,angle if leg.startswith('front') else 0,by,lift if leg.startswith('front') else 0)
   for j in range(11):
    a=(math.sin((t-1.3)*22-j*.13)*3*max(0,1-(t-1.3)/.7)) if 1.3<t<2 else 0
    key(c,f'crystal_{j:02}','rotation',t,[a,0,a*.5])
  elif short=='shake':
   env=math.sin(math.pi*phase)**2;v=math.sin(phase*6*math.pi)*env
   key(c,'body','rotation',t,[0,2.8*v,0]);key(c,'head','rotation',t,[0,-6*v,0]);key(c,'geode','rotation',t,[0,0,2.5*v]);key(c,'tail','rotation',t,[0,-9*v,0])
   for j in range(11):key(c,f'crystal_{j:02}','rotation',t,[math.sin(phase*6*math.pi-j*.2)*env*2,0,(-1)**j*v*2])
  else:
   k=smooth(t/3.2);by=-7*k
   key(c,'body','position',t,[0,by,0]);key(c,'head','rotation',t,[12*k,0,0]);key(c,'tail','rotation',t,[-10*k,0,0])
   for leg in legs:leg_pose(c,leg,t,16*k if leg.startswith('front') else -16*k,by)
   for j in range(11):key(c,f'crystal_{j:02}','rotation',t,[(-1)**j*3*k,0,(-1)**j*2*k])
(R/'animaciones.ops.json').write_text(json.dumps(ops))
(R/'animaciones_meta.json').write_text(json.dumps(meta,indent=2));print(len(ops),'operations',len(meta),'clips')
