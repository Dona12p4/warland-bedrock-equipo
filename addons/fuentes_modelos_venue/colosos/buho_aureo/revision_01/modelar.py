"""Modelo de estudio Bedrock. Pivotes en píxeles Blockbench; 16 px = 1 bloque."""
import base64
import io
import json
import math
import random
import uuid
from pathlib import Path
from PIL import Image, ImageDraw

OUT = Path(__file__).resolve().parent
ID = 'warland_meteor.golden_owl'
def uid(key):
    return str(uuid.uuid5(uuid.NAMESPACE_URL, ID + '/' + key))
colors = {
    'pluma':'283941 39505a 506770 697e84 8da2a4',
    'manto':'293c44 3b5259 53696c 687e7c 849994',
    'nieve':'698894 8ba8ae aac3c3 c3d9d4 e1eee3',
    'hielo':'477e93 629dae 8ac7cd b1e2e1 dcf6e9',
    'oro':'685339 91713f b58d49 d4ac59 f0cd76',
    'cara':'54686e 778b8d 98aaa7 b7c6bc d9e0cb',
    'pecho':'394c54 50656a 698182 89a09b aab9a7',
    'sombra':'17272e 25343c 384951 4b5e64 627479',
    'pico':'26343b 39484e 4e6166 697d7d 8f9c91',
    'ojo':'137681 229fa3 42ced0 83e9de c5f9e6',
    'runa':'273e48 475e61 69817e 55caca 8af4e4',
}
palette={k:['#'+v for v in a.split()] for k,a in colors.items()}
atlas=Image.new('RGB',(512,512),'#283a43')
tiles={}; cursor=[1,1,0]
def tile(mat,width,height,face):
    w=max(2,round(width*.55)); h=max(2,round(height*.55))
    key=(mat,w,h,face if face in ('up','down') else 'side')
    if key in tiles:return tiles[key]
    x,y,row=cursor
    if x+w+1>512:x,y,row=1,y+row+2,0
    assert y+h+1<512
    rng=random.Random(str(key)); p=palette[mat]
    mid=2 if face!='down' else 1
    im=Image.new('RGB',(w,h),p[mid]); d=ImageDraw.Draw(im)
    for _ in range(w*h//12+1):
        u,v=rng.randrange(w),rng.randrange(h)
        d.rectangle([u,v,u+rng.randrange(1,4),v+rng.randrange(0,2)],fill=p[max(0,mid+rng.choice((-1,0,1)))])
    if mat in ('pluma','cara','pecho','manto','nieve') and min(w,h)>=4:
        # Asymmetric slate flecks and interlocking V-shaped feather barbs.
        for v in range(-2,h,5):
            for u in range(-6+(v%2)*3,w,7):
                d.line([(u,v),(u+2,v+2),(u+4,v)],fill=p[mid-1])
                if rng.random()>.27:d.point((u+1,v),fill=p[mid+1])
    if mat=='hielo' and max(w,h)>4:
        d.line([(0,max(0,h//2-1)),(w//2,h//2),(w-1,h//2)],fill=p[3])
        for u in range(2,w,4):d.line([(u,h//2),(u+2,0)],fill=p[3])
    if mat=='runa' and w>=5 and h>=3:
        d.rectangle([0,0,w-1,h-1],outline=palette['oro'][2])
        for u in range(2,w-1,7):
            d.line([(u,h//2),(u+2,1),(u+4,h//2),(u+2,h-2),(u,h//2)],fill=p[4])
    if mat=='ojo':
        d.rectangle([0,0,w-1,h-1],fill=p[2]);d.line((0,h-1,w-1,h-1),fill=p[1])
        d.rectangle((0,0,max(0,w//3),max(0,h//3)),fill=p[4])
    if mat in ('oro','hielo') and min(w,h)>2:d.line((0,0,w-1,0),fill=p[4])
    atlas.paste(im,(x,y)); tiles[key]=[x,y,x+w,y+h];cursor[:]=x+w+2,y,max(row,h)
    return tiles[key]

bones=[]; cubes=[]; tree=[]; children={}; rest={}
def bone(name,origin,parent=None,rot=(0,0,0)):
    bones.append(dict(uuid=uid(name),name=name,origin=origin,rotation=rot,visibility=True,export=True))
    node=dict(uuid=uid(name),children=[],isOpen=False)
    (children[parent] if parent else tree).append(node);children[name]=node['children'];rest[name]=rot
    return name
def box(b,name,center,size,mat,rot=(0,0,0),front=None):
    name=b+'_'+name;w,h,d=size
    faces={face:{'uv':tile(front if front and face=='north' else mat,a,c,face),'texture':0}
           for face,a,c in [('north',w,h),('south',w,h),('east',d,h),('west',d,h),('up',w,d),('down',w,d)]}
    e=dict(uuid=uid(name),name=name,type='cube',origin=center,rotation=rot,faces=faces,box_uv=False)
    for key,sign in [('from',-1),('to',1)]:e[key]=[round(v+sign*l/2,4) for v,l in zip(center,size)]
    cubes.append(e);children[b].append(e['uuid'])

root=bone('raiz',(0,0,0));body=bone('tronco',(0,48,2),root)
box(body,'dorso',(0,53,3),(36,39,28),'manto',(-7,0,0))
box(body,'cadera',(0,32,5),(29,21,23),'pluma',(-12,0,0))
box(body,'gola',(0,69,-1),(39,15,27),'nieve',(-4,0,0))
for s in (-1,1):
    box(body,'flanco'+str(s),(s*15,50,1),(12,35,24),'pluma',(0,s*6,-s*10))
    for k in range(3):
        box(body,f'peto{s}_{k}',(s*(10-k*1.5),62-k*8,-12.8+k*.9),(17-k*2,12,6),'pecho',(-9,s*8,s*(22-k*3)))
    # Angular torque around a nested turquoise diamond.
    box(body,'torque'+str(s),(s*11,63,-15.6),(17,2.4,2.3),'oro',(0,s*8,s*20))
box(body,'medallon',(0,59,-17),(9,9,3),'oro',(0,0,45))
box(body,'cristal',(0,59,-18.7),(6.4,6.4,1.1),'ojo',(0,0,45))
box(body,'sello',(0,59,-19.4),(3.0,3.0,.7),'runa',(0,0,45))
head=bone('cabeza',(0,73,0),body)
box(head,'nuca',(0,85,0),(39,24,26),'manto')
box(head,'corona',(0,96,-.8),(34,7.6,22),'nieve')
box(head,'barbilla',(0,75,-6),(31,8,22),'cara')
for s in (-1,1):
    box(head,'sien'+str(s),(s*17.6,86,-1),(10,20,21),'pluma',(0,s*12,-s*9))
    # Stepped facial discs, shadowed sockets and a gold ring, all in different depth planes.
    for j,(w,h,z,m) in enumerate([(19,19,-12,'cara'),(15.3,15.3,-15.4,'sombra'),(12.6,12.6,-17.2,'oro'),(10.3,10.3,-18.7,'sombra'),(7.8,8.8,-19.9,'ojo')]):
        depth=4.2 if j<2 else 2.15
        # Tres hileras sin solapamiento recortan las cuatro esquinas del disco facial.
        for part,dy,bw,bh in [('medio',0,w,h*.55),('alto',h*.3875,w*.70,h*.225),('bajo',-h*.3875,w*.70,h*.225)]:
            box(head,f'disco{s}_{j}_{part}',(s*11,85+dy,z),(bw,bh,depth),m)
    box(head,'pupila'+str(s),(s*10.7,85,-21),(2.8,5.6,1),'sombra')
    box(head,'destello'+str(s),(s*9.7,87.3,-21.6),(2.1,2.1,.65),'nieve')
    box(head,'ceja'+str(s),(s*11.2,93,-16.6),(22,4.8,5.1),'oro',(0,s*6,s*26))
    box(head,'cresta'+str(s),(s*20.3,99.5,-9.0),(6.4,14,6),'hielo',(-10,0,-s*28))
    box(head,'oreja'+str(s),(s*23.5,108.1,-7.4),(3.6,10.8,4),'hielo',(-12,0,-s*18))
    box(head,'penacho_base'+str(s),(s*17.5,97.2,-8.3),(10.2,12,6.7),'nieve',(-12,0,-s*35))
    box(head,'ceja_luz'+str(s),(s*13,95.1,-17),(13,1.7,4.9),'nieve',(0,s*6,s*27))
    box(head,'plumon'+str(s),(s*16.2,77.8,-12.4),(8,11,5),'cara',(-6,s*9,-s*21))
box(head,'frente',(0,94,-14.1),(7,8,5),'runa',(0,0,45))
box(head,'pico_superior',(0,81,-18.3),(7,8.3,7),'pico',(16,0,0))
box(head,'gancho',(0,77.3,-19.8),(3.9,7.1,4.4),'sombra',(18,0,0))

tail=bone('cola',(0,37,13),body)
for i in range(-2,3):
    box(tail,'rectriz'+str(i),(i*5.2,27,23-abs(i)*1.4),(7,24-abs(i)*2,5.5),'hielo',(-35,i*8,i*6))
for s in (-1,1):
    leg=bone('pata'+str(s),(s*9,31,1),body)
    box(leg,'muslo',(s*9.5,24,1),(11,17,11),'pluma')
    box(leg,'tobillo',(s*10,12.5,.5),(7,13,7.5),'pico',(-5,0,0))
    box(leg,'pie',(s*10,6,-1),(8.6,5.8,9.2),'pico')
    for j in (-1,0,1):
        box(leg,'dedo'+str(j),(s*10+j*3.1,4,-5.6),(2.8,3.6,8.2),'pico',(-7,j*-15,0))
        box(leg,'garra'+str(j),(s*10+j*4,2.8,-9.7),(2,4,3.5),'oro',(26,j*-15,0))
    box(leg,'espolon',(s*10,4.3,5.5),(3,4,6),'pico',(23,0,0))
    wing=bone('hombro'+str(s),(s*17,68,2),body,(0,s*-12,s*-70))
    wrist=bone('muneca'+str(s),(s*54,72,2),wing,(0,s*-30,s*-16))
    for parent,inner,outer,yy in [(wing,17,55,70),(wrist,53,87,74)]:
        width=outer-inner;cx=s*(inner+width/2)
        box(parent,'borde',(cx,yy,2),(width+2,7,10),'pluma',(0,0,s*5))
        box(parent,'banda',(cx,yy+1.4,-2.6),(width,4.5,4.4),'runa',(0,0,s*5))
        for i in range(4):
            a=inner+4+i*(width-6)/4
            # Vanes overlap in depth like roof tiles, with staggered icy tips.
            length=(31+i*.55 if parent==wing else 32+i*1.15)
            yaw=s*(19+i*4 if parent==wing else 45+i*6)
            angle=math.radians(yaw)
            dip=math.radians(46-i*2.5 if parent==wing else 40-i*7)
            for j,(along,w,th,m) in enumerate([(.30,9.5,4.9,'manto'),(.68,8.2,3.6,'cara' if parent==wing else 'hielo'),(.91,5.8,2.4,'nieve' if parent==wing else 'hielo')]):
                box(parent,f'remera{i}_{j}',(s*a+math.sin(angle)*math.cos(dip)*length*along,yy-1-i*.24-math.sin(dip)*length*along,3+math.cos(angle)*math.cos(dip)*length*along),
                    (w,th,length*(.63 if j==0 else .43 if j==1 else .28)),m,(math.degrees(dip),yaw,0))
        for i in range(4):
            x=s*(inner+5+i*(width-6)/4)
            box(parent,'trazo'+str(i),(x,yy+(x*s-(inner+width/2))*.087+1.7,-4.85),(4.1,2.8,.65),'ojo',(0,0,s*(31 if i%2 else -31)))
        for i in range(3):
            box(parent,'cobertora'+str(i),(s*(inner+8+i*8),yy+2.8-i*.17,7.1+i*.6),(10,3.4,12),'pecho',(5,s*(19+i*4),0))

# Each pose is authored in absolute joint angles; keys in the file are offsets from the folded rig.
# State = shoulder lift, wrist lift, shoulder sweep, wrist sweep, wing pitch,
# body pitch, head compensation, tail pitch, feet tucked.
perch=(-70,-16,-12,-30,0,0,0,0,0)
open_wing=(13,9,-3,1,37,-24,18,13,39)
high=(46,20,-5,2,25,-16,9,10,14)
beat=(-12,-21,-6,-5,40,-34,24,18,51)
glide=(8,1,-3,-3,33,-32,23,19,54)
compact=(-41,-24,-27,-44,4,-76,19,2,67)
brace=(-48,-16,-14,-33,9,-10,3,6,4)
flared=(18,22,-9,-4,54,-10,6,-14,13)
durations={'reposo':3,'despegue':3,'planeo':3,'aterrizaje':2.6,'vortice':3,'picado':3.7,'andanada':3}
poses={
 'reposo':[(0,perch),(3,perch)],
 'despegue':[(0,perch),(.45,brace),(.95,high),(1.27,beat),(1.75,high),(2.05,beat),(2.55,open_wing),(3,glide)],
 'planeo':[(0,glide),(3,glide)],
 'aterrizaje':[(0,glide),(.65,flared),(1.05,high),(1.35,beat),(1.65,brace),(2.6,perch)],
 'vortice':[(0,perch),(.28,brace),(1.12,high),(1.30,(56,24,-3,6,27,-17,14,9,10)),(1.51,(-29,-34,-7,6,61,-20,16,19,8)),(1.83,flared),(2.23,open_wing),(3,perch)],
 'picado':[(0,open_wing),(.40,high),(.67,beat),(1.06,high),(1.31,open_wing),(1.50,compact),(1.86,compact),(2.04,(-28,-21,-27,-25,36,-39,22,8,20)),(2.20,flared),(2.53,high),(2.9,brace),(3.7,perch)],
 'andanada':[(0,glide),(.30,high),(.78,(26,20,-20,-30,48,-10,7,2,40)),(1.0,(27,23,-22,-30,52,-8,6,-7,40)),(1.18,(5,-8,12,17,41,-22,17,15,54)),(1.47,flared),(1.95,high),(2.23,beat),(3,glide)]
}
motion={
 'reposo':[(0,(0,0,0)),(3,(0,0,0))],
 'despegue':[(0,(0,0,0)),(.9,(0,0,0)),(1.28,(0,18,-7)),(2.1,(0,49,-22)),(3,(0,63,-47))],
 'planeo':[(0,(0,54,0)),(3,(0,54,0))],
 'aterrizaje':[(0,(0,42,31)),(.67,(0,32,17)),(1.30,(0,13,6)),(1.65,(0,0,0)),(2.6,(0,0,0))],
 'vortice':[(0,(0,0,0)),(3,(0,0,0))],
 'picado':[(0,(0,23,45)),(.42,(0,45,38)),(1.15,(0,153,21)),(1.50,(0,183,13)),(1.70,(0,134,7)),(1.93,(0,32,-3)),(2.14,(0,5,-9)),(2.5,(0,13,-9)),(2.97,(0,0,-9)),(3.7,(0,0,-9))],
 'andanada':[(0,(0,49,2)),(.88,(0,52,1)),(1.0,(0,52,0)),(1.27,(0,56,13)),(1.68,(0,51,9)),(3,(0,49,2))]
}
def sample(keys,t):
    for (t0,a),(t1,b) in zip(keys,keys[1:]):
        if t<=t1:
            f=max(0,(t-t0)/(t1-t0));f=f*f*(3-2*f)
            return [u+(v-u)*f for u,v in zip(a,b)]
    return list(keys[-1][1])
def frame(name,t):
    lift,flex,sy,wy,twist,pitch,neck,tail_pitch,feet=sample(poses[name],t)
    bob=roll=yaw=gaze=0
    if name=='reposo':
        gaze=14*math.sin(2*math.pi*t/3)**3
        neck+=1.7*(1-math.cos(2*math.pi*t/3))
    if name=='planeo':
        wave=math.sin(2*math.pi*t/3);roll=12*wave;yaw=8*wave
        bob=3.1*wave;lift+=3*wave;flex+=4*math.sin(2*math.pi*t/3-.4)
    pos=sample(motion[name],t);pos[1]+=bob
    data={('raiz','position'):pos,('tronco','rotation'):[pitch,yaw,roll],('cabeza','rotation'):[neck,gaze-yaw*.45,-roll*.7],('cola','rotation'):[tail_pitch,-yaw*.42,roll*.3]}
    # Plant the feet while the upper body leans. Fade into the aerial tuck beyond one block.
    planted=max(0,min(1,1-pos[1]/16))
    planted=planted*planted*(3-2*planted)
    leg_pitch=(-feet)*(1-planted)-pitch*planted
    rad=math.radians(-pitch)
    dy,dz=-17*1.012,-1*1.012
    for s in (-1,1):
        data['pata'+str(s),'position']=[0,planted*(dy*math.cos(rad)-dz*math.sin(rad)-dy),
                                          planted*(dy*math.sin(rad)+dz*math.cos(rad)-dz)]
        for bn,angles in [('hombro',(twist,s*sy,s*lift)),('muneca',(twist*.12,s*wy,s*flex)),('pata',(leg_pitch,0,s*feet*.07*(1-planted)))]:
            b=bn+str(s); data[b,'rotation']=[x-y for x,y in zip(angles,rest[b])]
    return data
animations=[]
for name,length in durations.items():
    n=round(length*30)
    # Keep the exact strike boundaries, even when durations do not fall on the sampling grid.
    times=sorted({round(i*length/n,5) for i in range(n+1)}|{t for t,v in poses[name]}|{t for t,v in motion[name]})
    frames=[frame(name,t) for t in times];tracks={}
    for b,channel in frames[0]:
        vals=[tuple(round(x,4) for x in f[b,channel]) for f in frames]
        if not any(any(v) for v in vals):continue
        track=tracks.setdefault(uid(b),dict(name=b,type='bone',keyframes=[]))
        for i,(t,v) in enumerate(zip(times,vals)):
            if 0<i<len(vals)-1 and v==vals[i-1]==vals[i+1]:continue
            track['keyframes'].append(dict(uuid=uid(f'{name}/{b}/{channel}/{i}'),channel=channel,time=t,
                data_points=[dict(zip('xyz',map(str,v)))],interpolation='linear'))
    animations.append(dict(name='animation.'+ID+'.'+name,uuid=uid('clip/'+name),length=length,
        loop='loop' if name in ('reposo','planeo') else 'once',snapping=30,animators=tracks))
# Calibración contra la caja posada. Los desplazamientos coreográficos mantienen unidades del mundo.
for part in [*bones,*cubes]:
    for key in ('origin','from','to'):
        if key in part:part[key]=[round(v*1.012,5) for v in part[key]]
buf=io.BytesIO();atlas.save(buf,format='PNG')
texture=dict(uuid=uid('atlas'),name='Pizarra y escarcha',id='0',width=512,height=512,uv_width=512,uv_height=512,
             source='data:image/png;base64,'+base64.b64encode(buf.getvalue()).decode(),internal=True)
model=dict(meta=dict(format_version='5.0',model_format='bedrock',box_uv=False),name='Búho Áureo del Páramo · R1',
           model_identifier=ID,visible_box=[28,32,8],resolution=dict(width=512,height=512),elements=cubes,groups=bones,
           outliner=tree,textures=[texture],animations=animations)
(OUT/'buho_aureo.bbmodel').write_text(json.dumps(model,separators=(',',':')))
print(len(cubes),'cubos;',len(bones),'huesos;',len(animations),'clips')
