"""Ground locomotion, moving mandibles and a single burrow entrance. Studio only."""
import base64
import bisect
import json
import math
import uuid
from functools import lru_cache
from pathlib import Path
from PIL import Image

OUT = Path(__file__).resolve().parent
model = json.loads((OUT.parent/'revision_01/ciempies_astral.bbmodel').read_text())
model['name'] = 'Ciempiés Astral R2'
groups = {g['name']:g for g in model['groups']}
parts = {e['uuid']:e for e in model['elements']}
def flatten(nodes):
    for node in nodes:
        if isinstance(node,dict):
            yield node
            yield from flatten(node['children'])
nodes = {n['uuid']:n for n in flatten(model['outliner'])}
def uid(name):
    return str(uuid.uuid5(uuid.NAMESPACE_URL,'warland/ciempies/R2/'+name))
def add(a,b): return tuple(x+y for x,y in zip(a,b))
def sub(a,b): return tuple(x-y for x,y in zip(a,b))
def mul(a,k): return tuple(x*k for x in a)
def norm(a): return math.sqrt(sum(x*x for x in a))
def unit(a): return mul(a,1/norm(a))
def blend(a,b,u): return add(a,mul(sub(b,a),u))
def ease(t):
    t=min(1,max(0,t));return t*t*(3-2*t)
def curve(t,keys):
    for (a,v),(b,w) in zip(keys,keys[1:]):
        if t<=b:return v+(w-v)*ease((t-a)/(b-a))
    return keys[-1][1]
def shift(n,delta):
    for field in ('origin','from','to'):
        if field in n:n[field]=add(n[field],delta)
def center_box(e,center,dims):
    e.update(origin=center,rotation=[0,0,0],to=add(center,mul(dims,.5)))
    e['from']=sub(center,mul(dims,.5))
def new_group(name,pivot,parent):
    g=dict(name=name,uuid=uid(name),origin=pivot,rotation=[0,0,0],export=True,visibility=True)
    groups[name]=g;model['groups'].append(g)
    n=dict(uuid=g['uuid'],isOpen=False,children=[])
    nodes[g['uuid']]=n;nodes[groups[parent]['uuid']]['children'].append(n)
    return g

names=[f'seg_{i:02}' for i in range(13)]+['cabeza']
PITCH=13.3
Y=9.7
spine=[(0,Y if i<13 else Y+1.2,(6.5-i)*PITCH) for i in range(14)]
# Unfold the authored raised pose. Move every pivot along with its geometry.
for name,center in zip(names,spine):
    g=groups[name];delta=sub(center,g['origin']);node=nodes[g['uuid']]
    g['rotation']=[0,0,0]
    def translate_branch(n):
        shift(next(x for x in groups.values() if x['uuid']==n['uuid']),delta)
        for child in n['children']:
            if isinstance(child,str): shift(parts[child],delta)
            else: translate_branch(child)
    translate_branch(node)

legs=[]
L1,L2=8.0,9.8
for i,segment in enumerate(names[:-1]):
    for sign in (-1,1):
        hip=f'pata_{i:02}_{sign}'
        old=groups[hip]; h=old['origin']; local_hip=sub(h,spine[i])
        ids=nodes[old['uuid']]['children']
        tib=next(k for k in ids if parts[k]['name'].endswith('_tibia'))
        toe=next(k for k in ids if parts[k]['name'].endswith('_punta'))
        thigh=next(k for k in ids if parts[k]['name'].endswith('_muslo'))
        # Geometry is authored down each bone. Bake the bind orientations below.
        knee=hip+'_rodilla';ankle=hip+'_tarso'
        ids.remove(tib); ids.remove(toe)
        for child,eid in ((knee,tib),(ankle,toe)):
            g=new_group(child,h,segment)
            nodes[g['uuid']]['children'].append(eid)
        center_box(parts[thigh],add(h,(0,-L1/2,0)),(3.4,L1+.42,3.9))
        center_box(parts[tib],add(h,(0,-L2/2,0)),(2.6,L2+.28,2.7))
        center_box(parts[toe],add(h,(0,-.85,-.7)),(1.9,1.7,3.6))
        legs.append((i,sign,hip,knee,ankle,local_hip))

for e in parts.values():
    n=e['name']
    if n.startswith('cr_') and n.endswith('_raiz'):
        for axis in (0,2):
            e['from']=list(e['from']);e['to']=list(e['to'])
            e['from'][axis]-=.32;e['to'][axis]+=.32
    elif n.endswith('_matriz1'):
        shift(e,(0,.36,.18))
    elif n.endswith('_membrana'):
        i=int(n.split('_')[1]);center=e['origin']
        w=e['to'][0]-e['from'][0]
        center_box(e,add(center,(0,-.02*i,0)),(w-.06*i,8.6+.035*i,14.8))
    elif n.endswith('_vientre'):
        i=int(n.split('_')[1]);shift(e,(0,-.04*i,0))

# Arc length, not Z projection, sets spacing. Travelling one full period
# produces the same local loop while the ground moves one wavelength.
WAVE=132
AMPL=12.5
GRID=1024
arc=[0.]
def offset_x(z):return AMPL*math.sin(math.tau*z/WAVE)
for j in range(GRID):
    z=j*WAVE/GRID;dz=WAVE/GRID
    arc.append(arc[-1]+math.hypot(dz,offset_x(z+dz)-offset_x(z)))
WALK_PLAYBACK = 1.25
CYCLE=5.6
STEP=CYCLE/8
SPEED=arc[-1]/CYCLE
DUTY=.59
def road(s):
    laps,rest=divmod(s,arc[-1])
    j=min(GRID-1,bisect.bisect_right(arc,rest)-1)
    z=(j+(rest-arc[j])/(arc[j+1]-arc[j]))*WAVE/GRID
    dx=AMPL*math.tau/WAVE*math.cos(math.tau*z/WAVE)
    return (offset_x(z),0,-z-laps*WAVE),-math.atan(dx)
def rotate(v,pitch,yaw,inverse=False):
    x,y,z=v;cp,sp=math.cos(pitch),math.sin(pitch);cy,sy=math.cos(yaw),math.sin(yaw)
    if inverse:
        x,z=x*cy-z*sy,x*sy+z*cy
        return x,y*cp+z*sp,-y*sp+z*cp
    y,z=y*cp-z*sp,y*sp+z*cp
    return x*cy+z*sy,y,-x*sy+z*cy
def s_at(i):return (i-6.5)*PITCH
def surface(i,t):
    point,yaw=road(s_at(i)+t*SPEED)
    return (point[0],spine[i][1],point[2]),0.,yaw
def walk_pose(i,t):
    pt,rx,ry=surface(i,t)
    return add(pt,(0,0,t*WAVE/CYCLE)),rx,ry
def burrow_advance(t):
    # Integrate a smooth speed envelope: a single acceleration, cruise and stop.
    elapsed=max(0,t-.12)
    rise,cruise,fall=.80,3.12,.72
    speed=235/(rise*.5+cruise+fall*.5)
    def integral(u):return u**3-.5*u**4
    if elapsed<rise:return speed*rise*integral(elapsed/rise)
    elapsed-=rise
    u=min(1,max(0,(elapsed-cruise)/fall))
    return speed*(rise*.5+min(elapsed,cruise)+fall*(u-integral(u)))

def dive(i,t):
    # All joints pass along the very same descending circular bend and tangent.
    advance=burrow_advance(t)
    s=s_at(i)+advance; entry=s_at(13)+10
    distance=max(0,s-entry)
    angle=min(distance/24,math.radians(55))
    remaining=max(0,distance-angle*24)
    projected=s if s<entry else entry+24*math.sin(angle)+remaining*math.cos(angle)
    pt,yaw=road(projected)
    depth=24*(1-math.cos(angle))+remaining*math.sin(angle)
    return (pt[0],spine[i][1]-depth,pt[2]),-angle,yaw

@lru_cache(maxsize=1024)
def dramatic(clip,t):
    # Build connected segment centres from the fixed hind end. Anticipation
    # folds the neck; the strike straightens it towards the open jaws.
    if clip=='alerta':
        lift=curve(t,[(0,0),(.9,1),(2.15,1),(3.25,0)])
        angles=[0,0,0,0,0,0,10,34,66,103,100,55,12,-20]
        yaw_delta=0
    elif clip=='ataque':
        lift=curve(t,[(0,0),(.25,.32),(.57,1),(.70,1),(.89,.13),(.99,.10),(1.19,.38),(1.80,0)])
        angles=[0,0,0,0,0,0,0,16,47,82,102,78,18,-28]
        yaw_delta=curve(t,[(0,0),(.57,-32),(.70,-32),(.89,19),(.99,17),(1.19,4),(1.80,0)])
    else:
        lift=math.sin(math.pi*t/1.4)**2
        angles=[0 if i<6 else 4*math.sin(16*t-i*.58) for i in range(14)]
        yaw_delta=lift*8*math.sin(17*t)
    pts=[]
    for i in range(14):
        base,_,yaw=surface(i,0)
        a=math.radians(angles[i]*lift)
        y=yaw+math.radians(yaw_delta)*max(0,i-6)/7
        if i:
            last,b,prev_y=pts[-1]
            tangent=rotate((0,0,-1),(b+a)/2,(prev_y+y)/2)
            base=add(last,mul(tangent,PITCH))
            if clip=='sacudida':base=(base[0],Y,base[2])
            if i==13:base=add(base,(0,1.2,0))
        pts.append((base,a,y))
    return pts

def leg_anchor(i,side,h,t):
    pt,_,yaw=surface(i,t)
    world=add(pt,rotate((h[0]+side*11,0,h[2]+2),0,yaw))
    return world[0],1.7,world[2]
def walking_target(i,side,h,t):
    phase=(t/STEP-i*.109+(side+1)*.25)%1
    mid=t+(DUTY*.5-phase)*STEP
    prev=leg_anchor(i,side,h,mid)
    if phase<DUTY: goal=prev
    else:
        swing=(phase-DUTY)/(1-DUTY)
        goal=blend(prev,leg_anchor(i,side,h,mid+STEP),ease(swing))
        goal=add(goal,(0,3*math.sin(math.pi*swing)**2,0))
    return add(goal,(0,0,t*WAVE/CYCLE))
def angles_down(v):
    u=unit(v)
    return [math.degrees(-math.asin(max(-1,min(1,u[2])))),0,math.degrees(math.atan2(u[0],-u[1]))]
def leg_pose(i,side,h,frame,clip,t):
    center,pitch,yaw=frame
    goal=(h[0]+side*11,1.7-center[1],h[2]+2)
    if clip=='marcha':
        goal=rotate(sub(walking_target(i,side,h,t),center),pitch,yaw,True)
    else:
        # As the trunk lifts or enters the tunnel, carry and fold its legs.
        height=max(0,center[1]-Y)
        fold=ease(height/16) if clip!='enterrarse' else ease((Y-center[1])/13)
        goal=(h[0]+side*(11-4*fold),1.7-Y+3*fold,h[2]+2+3*fold)
    if clip=='enterrarse':
        # Legs keep propelling on the approach, then tuck at the lip of the hole.
        clock=burrow_advance(t)/SPEED
        world=sub(walking_target(i,side,h,clock),(0,0,clock*WAVE/CYCLE))
        grounded=rotate(sub(world,center),pitch,yaw,True)
        tuck=ease(abs(pitch)/math.radians(48))
        goal=blend(grounded,goal,tuck)
    elif clip=='ataque':
        # Plant the hind legs wider while the front half coils for the lunge.
        brace=curve(t,[(0,0),(.46,1),(.88,1),(1.22,.3),(1.8,0)])
        if i<7:
            goal=add(goal,(side*2.5*brace,0,2.1*brace))
        else:
            recoil=ease(max(0,center[1]-Y)/20)
            goal=add(goal,(0,1.25*recoil,-3.1*recoil))
    elif clip=='sacudida':
        anchored=leg_anchor(i,side,h,0)
        goal=rotate(sub(anchored,center),pitch,yaw,True)
    v=sub(goal,h);axis=unit(v);length=min(L1+L2-.001,norm(v))
    goal=add(h,mul(axis,length))
    pole=(side*.8,1,.12)
    vertical=unit(sub(pole,mul(axis,sum(a*b for a,b in zip(axis,pole)))))
    along=(L1*L1-L2*L2+length*length)/(2*length)
    k=add(h,add(mul(axis,along),mul(vertical,math.sqrt(max(0,L1*L1-along*along)))))
    return angles_down(sub(k,h)),sub(k,h),angles_down(sub(goal,k)),sub(goal,h)

# Bake the flat grounded pose into the editable mesh as well as clip starts.
neutral={}
for i,side,hip,knee,ankle,h in legs:
    ar,k,br,f=leg_pose(i,side,h,((0,Y,0),0,0),'reposo',0)
    for bone,rot,delta in [(hip,ar,(0,0,0)),(knee,br,k),(ankle,[0,0,0],f)]:
        neutral[bone]=(rot,delta)
        shift(groups[bone],delta);groups[bone]['rotation']=rot
        for e in nodes[groups[bone]['uuid']]['children']:shift(parts[e],delta)
def wrapped(v): return (v+180)%360-180
def make_clip(clip,length,loop):
    animators={}
    previous={}
    playback=WALK_PLAYBACK if clip=='marcha' else 1.0
    snapping=round(20*playback)
    def key(bone,channel,v,k):
        if channel=='rotation':
            prev=previous.get(bone,v)
            v=[a+wrapped(b-a) for a,b in zip(prev,v)]
            previous[bone]=v
        keys=animators.setdefault(groups[bone]['uuid'],dict(name=bone,type='bone',keyframes=[]))['keyframes']
        keys.append(dict(uuid=uid(f'{clip}/{bone}/{channel}/{k}'),channel=channel,time=round(k/snapping,5),
            data_points=[dict(zip('xyz',[str(round(c,5)) for c in v]))],interpolation='linear'))
    for k in range(round(length*20)+1):
        t=k/20
        if clip=='marcha':frames=[walk_pose(i,t) for i in range(14)]
        elif clip=='enterrarse':frames=[dive(i,t) for i in range(14)]
        elif clip=='reposo':frames=[surface(i,0) for i in range(14)]
        else:frames=dramatic(clip,t)
        for i,(point,rx,ry) in enumerate(frames):
            key(names[i],'position',sub(point,spine[i]),k)
            roll=0
            if clip=='ataque' and i>=11:
                # Twist into the bite; the head leads and its two neck plates follow.
                roll=(i-10)/3*curve(t,[(0,0),(.58,-15),(.72,-15),(.91,10),(1.15,-3),(1.8,0)])
            key(names[i],'rotation',(math.degrees(rx),math.degrees(ry),roll),k)
        for i,side,hip,knee,ankle,h in legs:
            if clip=='reposo': continue
            ar,kp,br,fp=leg_pose(i,side,h,frames[i],clip,t)
            for bone,val in [(hip,ar),(knee,br)]:
                key(bone,'rotation',sub(val,neutral[bone][0]),k)
            for bone,val in [(knee,kp),(ankle,fp)]:
                key(bone,'position',sub(val,neutral[bone][1]),k)
        jaw=2.4*math.sin(math.tau*t/length) if clip=='reposo' else 0
        if clip=='ataque':jaw=curve(t,[(0,0),(.26,14),(.57,57),(.72,59),(.80,50),(.90,-34),(1.04,-30),(1.20,-12),(1.80,0)])
        if clip=='enterrarse':jaw=curve(t,[(0,0),(.3,20),(.55,-8),(.82,13),(1.06,-6),(1.35,0)])
        if clip in ('reposo','ataque','enterrarse'):
            for side in (-1,1):key('pinza_'+str(side),'rotation',[0,-side*jaw,0],k)
    # Constant tracks need only the initial sample. Linear runs retain their ends.
    for anim in animators.values():
        reduced=[]
        for ch in ('position','rotation'):
            ks=[key for key in anim['keyframes'] if key['channel']==ch]
            if not ks:continue
            if all(item['data_points']==ks[0]['data_points'] for item in ks):
                if any(float(v)!=0 for v in ks[0]['data_points'][0].values()):reduced.append(ks[0])
            else:reduced.extend(ks)
        anim['keyframes']=reduced
    return dict(uuid=uid(clip),name='animation.warland_venue.astral_centipede.'+clip,length=round(length/playback,5),loop=loop,
                snapping=snapping,animators={k:a for k,a in animators.items() if a['keyframes']})
model['animations']=[make_clip(*desc) for desc in [('reposo',3.2,'loop'),('marcha',CYCLE,'loop'),('alerta',3.25,'once'),
    ('ataque',1.8,'once'),('sacudida',1.4,'once'),('enterrarse',5.1,'hold')]]
# Extend the boundary texels into the author's existing two-pixel gutters.
# Neighbour samples at UV edges should have the colour of the same island.
atlas=Image.open(OUT.parent/'revision_01/quitina.png').convert('RGB')
source=atlas.copy()
islands={tuple(f['uv']) for e in model['elements'] for f in e['faces'].values()}
for x,y,r,b in islands:
    for xx in range(x-1,r+1):
        for yy in (y-1,b):
            atlas.putpixel((xx,yy),source.getpixel((min(r-1,max(x,xx)),min(b-1,max(y,yy)))))
    for yy in range(y,b):
        atlas.putpixel((x-1,yy),source.getpixel((x,yy)))
        atlas.putpixel((r,yy),source.getpixel((r-1,yy)))
atlas.save(OUT/'quitina.png')
model['textures'][0]['source']='data:image/png;base64,'+base64.b64encode((OUT/'quitina.png').read_bytes()).decode()
model['visible_box']=[20,17,0]
(OUT/'ciempies_astral.bbmodel').write_text(json.dumps(model,separators=(',',':')))
