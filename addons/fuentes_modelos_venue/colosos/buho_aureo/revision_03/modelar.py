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
    'cobertera':'3a5059 4f6770 70898c 8da5a3 b8c8bc',
    'remera':'536e7c 6d8d99 91b0b8 aac7c9 d9e5dd',
    'ventral':'566a70 677d80 859892 a3b0a4 c7d1bd',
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
    if mat in ('remera','cobertera','ventral'):
        # Barras transversales quebradas y eje claro. El dibujo sigue la longitud de la pluma.
        base=2 if face!='up' else 3
        d.rectangle((0,0,w-1,h-1),fill=p[base])
        for v in range(-3,h,4 if mat=='ventral' else 6):
            for u in range(w):
                ybar=v+round(abs(u-w*.47)*.28)
                if (u+v)%11!=0 and 0<=ybar<h:d.point((u,ybar),fill=p[base-(1 if mat=='ventral' or (v+1)%3==0 else 2)])
                if mat=='ventral' and 0<=ybar+1<h and u%4==1:d.point((u,ybar+1),fill=p[base-1])
        if mat!='ventral' and h>=5:
            d.line((int(w*.49),0,int(w*.49),h-1),fill=p[min(4,base+1)])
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
# Hombros altos y quilla recogida. Tres volúmenes se estrechan hacia la cadera.
box(body,'dorso',(0,54,4),(28.0,36,22),'manto',(-11,0,0))
box(body,'cadera',(0,35,6),(23,22,18),'pluma',(-16,0,0))
box(body,'gola',(0,69,-.5),(30,12,21),'cara',(-8,0,0))
for s in (-1,1):
    box(body,'flanco'+str(s),(s*11.6,52,3),(9,31,19.6),'ventral',(-8,s*8,-s*9))
    for k,(w,y,z) in enumerate([(14.8,62,-9.4),(12.4,53,-7.7),(9.0,44,-4.6)]):
        box(body,f'quilla{s}_{k}',(s*(7.2-k*1.15),y,z),(w,14,5.0),'ventral',(-14,s*8,s*(13-k*2)))
    box(body,'pluma_inguinal'+str(s),(s*6.8,34,-4.7),(9.5,16,5.3),'ventral',(-19,s*7,-s*13))
    box(body,'torque'+str(s),(s*8.1,63,-11.65),(13,1.8,1.9),'oro',(0,s*8,s*23))
box(body,'medallon',(0,59,-12.4),(7,7,2.3),'oro',(0,0,45))
box(body,'cristal',(0,59,-13.8),(5,5,1.0),'ojo',(0,0,45))
box(body,'sello',(0,59,-14.4),(2.4,2.4,.55),'runa',(0,0,45))
head=bone('cabeza',(0,73,0),body)
box(head,'nuca',(0,85,0),(39,24,26),'manto')
box(head,'corona',(0,96,-.8),(34,7.6,22),'nieve')
box(head,'barbilla',(0,75,-6),(31,8,22),'cara')
for s in (-1,1):
    box(head,'sien'+str(s),(s*17.1,86,-1),(8,19,20),'manto',(0,s*16,-s*13))
    for k in range(3):
        box(head,'gorguera'+str(s)+'_'+str(k),(s*(17.5-k*1.55),86-k*4,-9.2-k*1.3),
            (6.3-k*.5,9.2,7.4),'cara',(-10,s*(19-k*2),-s*(22-k*3)))
    box(head,'plumas_nuca'+str(s),(s*15.9,92.0,6.5),(9,15,11),'pluma',(11,s*20,-s*18))
    # Stepped facial discs, shadowed sockets and a gold ring, all in different depth planes.
    for j,(w,h,z,m) in enumerate([(19,19,-12,'cara'),(15.3,15.3,-15.4,'sombra'),(12.6,12.6,-17.2,'pluma'),(10.3,10.3,-18.7,'sombra'),(7.8,8.8,-19.9,'ojo')]):
        depth=4.2 if j<2 else 2.15
        # Tres hileras sin solapamiento recortan las cuatro esquinas del disco facial.
        for part,dy,bw,bh in [('medio',0,w,h*.55),('alto',h*.3875,w*.70,h*.225),('bajo',-h*.3875,w*.70,h*.225)]:
            box(head,f'disco{s}_{j}_{part}',(s*11,85+dy,z),(bw,bh,depth),m)
    box(head,'pupila'+str(s),(s*10.7,85,-21),(4.1,5.5,1),'sombra')
    box(head,'destello'+str(s),(s*9.7,87.3,-21.6),(2.1,2.1,.65),'nieve')
    # La visera de plumas proyecta sombra sobre el borde interior del iris.
    box(head,'visera'+str(s),(s*10.3,90.8,-18.2),(18.5,5.2,6.5),'pluma',(4,s*8,s*22))
    box(head,'ceja'+str(s),(s*10.8,91.5,-20.5),(19.5,2.1,2.8),'oro',(3,s*8,s*22))
    box(head,'cresta'+str(s),(s*20.3,99.5,-9.0),(6.4,14,6),'hielo',(-10,0,-s*28))
    box(head,'oreja'+str(s),(s*23.8,108.1,-5.7),(3.1,10.8,4.2),'hielo',(-20,0,-s*21))
    box(head,'penacho_base'+str(s),(s*17.5,97.2,-8.3),(10.2,12,6.7),'nieve',(-12,0,-s*35))
    box(head,'penacho_interior'+str(s),(s*20.2,103.8,-5.3),(5.3,12.6,4.0),'cara',(-17,0,-s*36))
    box(head,'penacho_oscuro'+str(s),(s*19.8,99.9,-7),(5.0,9.4,5),'pluma',(-17,0,-s*47))
    box(head,'ceja_luz'+str(s),(s*14.3,93.7,-18.9),(12.1,2.4,4.0),'nieve',(2,s*8,s*22))
    box(head,'plumon'+str(s),(s*16.2,77.8,-12.4),(8,11,5),'cara',(-6,s*9,-s*21))
box(head,'frente',(0,94,-14.1),(7,8,5),'runa',(0,0,45))
box(head,'pico_superior',(0,82.1,-18.9),(6.7,7.1,7.8),'pico',(16,0,0))
jaw=bone('pico_movil',(0,80.8,-17.9),head)
box(jaw,'gancho',(0,78.3,-21.0),(3.1,6.4,4.3),'sombra',(18,0,0))

tail=bone('cola',(0,37,13),body)
for i in range(-2,3):
    feather=bone('timon'+str(i),(i*2.3,37,13),tail)
    box(feather,'rectriz'+str(i),(i*5.2,27,23-abs(i)*1.4),(7,24-abs(i)*2,5.5),'hielo',(-35,i*8,i*6))
for s in (-1,1):
    leg=bone('pata'+str(s),(s*9,31,1),body)
    box(leg,'muslo',(s*9.5,24,1),(11,17,11),'pluma')
    box(leg,'calza',(s*9.7,17.5,1.3),(9.4,12.5,9.2),'cara',(-3,s*6,s*6))
    box(leg,'tobillo',(s*10,12.5,.5),(7,13,7.5),'pico',(-5,0,0))
    box(leg,'pie',(s*10,6,-1),(8.6,5.8,9.2),'pico')
    for j in (-1,0,1):
        box(leg,'dedo'+str(j),(s*10+j*3.1,4,-5.6),(2.8,3.6,8.2),'pico',(-7,j*-15,0))
        box(leg,'garra'+str(j),(s*10+j*4,2.8,-9.7),(2,4,3.5),'oro',(26,j*-15,0))
    box(leg,'espolon',(s*10,4.3,5.5),(3,4,6),'pico',(23,0,0))
    # Los pivotes siguen el borde de ataque. Cada remera gira entera desde su raíz.
    wing=bone('hombro'+str(s),(s*14,68,2),body,(0,s*-24,s*-69))
    elbow=bone('codo'+str(s),(s*33,70,1),wing)
    wrist=bone('muneca'+str(s),(s*52,72,3),elbow,(0,s*-27,s*-13))
    hand=bone('metacarpo'+str(s),(s*65,73,1),wrist)
    fan=bone('abanico'+str(s),(s*78,74,4),hand)
    inner_tips=bone('primarias_internas'+str(s),(s*81,74,2),fan)
    outer_tips=bone('primarias_externas'+str(s),(s*86,74,2),fan)
    for parent,inner,outer,yy,dip,chords in [
        (wing,11,54,70,34,[27,32,34,33]),
        (wrist,49,80,73,31,[32,34,32,28]),
        (fan,75,90,74,24,[26,24,21,16])]:
        width=outer-inner
        segments=([(inner,33,wing),(33,outer,elbow)] if parent==wing else
                  [(inner,65,wrist),(65,outer,hand)] if parent==wrist else
                  [(inner,81,fan),(81,86,inner_tips),(86,outer,outer_tips)])
        def owner(x):
            return next(b for start,end,b in segments if x<=end)
        di=math.radians(dip)
        for i,chord in enumerate(chords):
            x=inner+width*(i+.5)/len(chords)
            # The continuous panel closes the roots and the hinge, including the underside.
            box(owner(x),'cobija'+str(i),(s*x,yy-math.sin(di)*chord*.5+i*.11,1+math.cos(di)*chord*.5),
                (width/len(chords)+2.0,4.4-i*.22,chord),'cobertera',(dip,0,0))
        for i in range(5):
            f=i/4
            a=inner+2.3+f*(width-4.6)
            length=(35+f*1.5 if parent==wing else 35-f*2 if parent==wrist else 32-f*6)
            yaw=s*((10+f*10) if parent==wing else (17+f*12) if parent==wrist else (28+f*30))
            angle=math.radians(yaw)
            slope=math.radians(dip+(5-4*f))
            for j,(along,w,th,fraction,mat) in enumerate([
                (.45,width/5+5,3.3,.82,'remera'),(.84,width/5+3,2.45,.35,'remera'),
                (1.00,width/5+.7,1.8,.16,'hielo')]):
                box(owner(a),f'remera{i}_{j}',(s*a+math.sin(angle)*math.cos(slope)*length*along,
                    yy-2.35-i*.33-math.sin(slope)*length*along,
                    1.2+math.cos(angle)*math.cos(slope)*length*along),
                    (w,th,length*fraction),mat,(math.degrees(slope),yaw,0))
        # Gold edging and runic inlay remain readable when the wings fold against the back.
        for start,end,b in segments:
            mid=(start+end)/2
            y=yy+(mid-inner-width/2)*.035
            box(b,'nervio',(s*mid,y,.8),(end-start+.65,5.2,6.5),'pluma',(0,0,s*2))
            box(b,'banda',(s*mid,y+.62,-2.3),(end-start,2.6,1.55),'manto',(0,0,s*2))
        for i in range(3):
            x=inner+width*(i+.5)/3
            box(owner(x),'engaste'+str(i),(s*x,yy+.60+(x-inner-width/2)*.035,-3.08),
                (5.9,2.9,.85),'oro',(0,0,s*2))
            box(owner(x),'trazo'+str(i),(s*x,yy+.6+(x-inner-width/2)*.035,-3.62),
                (3.8,1.6,.75),'ojo',(0,0,s*(36 if i%2 else -36)))

# Each pose is authored in absolute joint angles; keys in the file are offsets from the folded rig.
# State = shoulder lift, wrist lift, shoulder sweep, wrist sweep, wing pitch,
# body pitch, head compensation, tail pitch, feet tucked.
perch=(-69,-13,-24,-27,0,0,0,0,0)
open_wing=(13,9,-3,1,37,-24,18,13,39)
high=(46,20,-5,2,25,-16,9,10,14)
beat=(-12,-21,-6,-5,40,-34,24,18,51)
glide=(8,1,-3,-3,33,-32,23,19,54)
compact=(-59,-24,-42,-38,8,-124,1,1,67)
brace=(-48,-16,-14,-33,9,-10,3,6,4)
flared=(18,22,-9,-4,54,-10,6,-14,13)
durations={'reposo':3,'despegue':3,'planeo':3,'aterrizaje':2.6,'vortice':3,'picado':3.7,'andanada':3}
poses={
 'reposo':[(0,perch),(3,perch)],
 'despegue':[(0,perch),(.45,brace),(.95,high),(1.27,beat),(1.75,high),(2.05,beat),(2.55,open_wing),(3,glide)],
 'planeo':[(0,glide),(3,glide)],
 'aterrizaje':[(0,glide),(.65,flared),(1.05,high),(1.35,beat),(1.65,brace),(2.6,perch)],
 'vortice':[(0,perch),(.29,(-60,-24,-30,-34,9,-12,5,12,0)),(.68,(2,-15,-18,-21,26,-8,2,15,0)),
            (1.12,(53,12,6,5,19,4,-4,-12,0)),(1.30,(57,22,7,8,19,2,-2,-12,0)),
            (1.50,(-13,-21,15,6,44,-19,14,18,0)),(1.67,(-18,-18,12,2,51,-21,17,23,0)),
            (2.01,(4,7,-10,-5,32,-9,6,7,0)),(2.36,(-22,-3,-21,-16,15,-3,2,2,0)),(3,perch)],
 'picado':[(0,open_wing),(.36,high),(.61,beat),(1.02,high),(1.24,(19,18,6,5,24,-42,15,6,46)),
           (1.51,compact),(1.81,(-64,-26,-48,-45,3,-132,4,-5,72)),
           (1.99,(-16,-14,-26,-18,33,-90,15,22,48)),(2.12,(28,21,8,9,56,-32,25,-19,15)),
           (2.30,(42,27,12,16,58,-12,8,-22,5)),(2.55,(20,10,-2,-8,36,-10,6,-4,2)),(2.98,brace),(3.7,perch)],
 'andanada':[(0,glide),(.33,(23,8,-7,-8,37,-20,13,16,45)),(.71,(33,17,-21,-30,45,-10,6,2,42)),
             (1,(30,20,-26,-32,47,-7,4,-8,40)),(1.20,(-8,-12,16,17,38,-31,21,18,57)),
             (1.39,(-4,0,9,13,35,-26,14,15,48)),(1.72,(23,14,-4,-8,32,-22,17,8,42)),
             (2.19,(8,-2,-7,-9,35,-34,23,17,54)),(3,glide)]
}
motion={
 'reposo':[(0,(0,0,0)),(3,(0,0,0))],
 'despegue':[(0,(0,0,0)),(.9,(0,0,0)),(1.28,(0,18,-7)),(2.1,(0,49,-22)),(3,(0,63,-47))],
 'planeo':[(0,(0,54,0)),(3,(0,54,0))],
 'aterrizaje':[(0,(0,42,31)),(.67,(0,32,17)),(1.30,(0,13,6)),(1.65,(0,0,0)),(2.6,(0,0,0))],
 'vortice':[(0,(0,0,0)),(3,(0,0,0))],
 'picado':[(0,(0,23,45)),(.42,(0,47,38)),(1.15,(0,155,20)),(1.50,(0,183,14)),(1.72,(0,149,8)),(1.95,(0,51,-2)),(2.12,(0,4.5,-9)),(2.39,(0,12,-11)),(2.97,(0,0,-9)),(3.7,(0,0,-9))],
 'andanada':[(0,(0,49,2)),(.88,(0,52,1)),(1.0,(0,52,0)),(1.27,(0,56,13)),(1.68,(0,51,9)),(3,(0,49,2))]
}
def sample(keys,t):
    # Hermite monotónica: pasa por las claves sin frenar entre dos tramos de la misma caída.
    def slope(i,c):
        if i==0 or i==len(keys)-1:return 0
        left=(keys[i][1][c]-keys[i-1][1][c])/(keys[i][0]-keys[i-1][0])
        right=(keys[i+1][1][c]-keys[i][1][c])/(keys[i+1][0]-keys[i][0])
        return 0 if left*right<=0 else 2*left*right/(left+right)
    for i,((t0,a),(t1,b)) in enumerate(zip(keys,keys[1:])):
        if t<=t1:
            dt=t1-t0;u=max(0,(t-t0)/dt)
            return [(2*u**3-3*u*u+1)*v+(u**3-2*u*u+u)*dt*slope(i,c)
                    +(-2*u**3+3*u*u)*b[c]+(u**3-u*u)*dt*slope(i+1,c) for c,v in enumerate(a)]
    return list(keys[-1][1])

# El aviso y el contacto gobiernan también el pico y el timón de plumas.
# Columnas: apertura de la cola, apertura del pico, mirada lateral y balanceo del tronco.
accents={
    'vortice':[(0,(0,0,0,0)),(.36,(5,2,9,0)),(1.05,(14,18,0,0)),(1.31,(14,22,0,0)),
               (1.57,(4,0,0,0)),(2.05,(7,0,-4,0)),(3,(0,0,0,0))],
    'picado':[(0,(8,0,0,0)),(.96,(9,0,-9,5)),(1.50,(-7,0,0,0)),(1.84,(-8,0,0,0)),
              (2.12,(20,13,0,0)),(2.38,(22,0,0,0)),(2.97,(6,0,0,0)),(3.7,(0,0,0,0))],
    'andanada':[(0,(6,0,-9,-4)),(.60,(12,8,-5,5)),(1.0,(13,17,0,2)),(1.23,(20,1,3,-6)),
                (1.69,(11,0,7,3)),(2.25,(8,0,2,0)),(3,(6,0,0,0))]
}
def lift_at(name,t):
    if name=='planeo':
        return poses[name][0][1][0]+3*math.sin(2*math.pi*t/3)
    return sample(poses[name],t)[0]

def follow(name,t,delay,weight,limit):
    # Cerca del último fotograma los vuelos de una sola pasada llegan a la pose de empalme.
    lag=lift_at(name,t-delay)-lift_at(name,t)
    fade=1 if name=='planeo' else min(1,max(0,(durations[name]-t)/delay))
    return limit*math.tanh(weight*lag/limit)*fade

def frame(name,t):
    lift,flex,sy,wy,twist,pitch,neck,tail_pitch,feet=sample(poses[name],t)
    bob=roll=yaw=gaze=0
    if name=='reposo':
        gaze=14*math.sin(2*math.pi*t/3)**3
        neck+=1.7*(1-math.cos(2*math.pi*t/3))
    if name=='planeo':
        wave=math.sin(2*math.pi*t/3);roll=12*wave;yaw=8*wave
        bob=3.1*wave;lift+=3*wave;flex+=4*math.sin(2*math.pi*t/3-.4)
    spread,beak,track,bank=sample(accents[name],t) if name in accents else (feet*.12,0,0,0)
    roll+=bank;gaze+=track
    pos=sample(motion[name],t);pos[1]+=bob
    data={('raiz','position'):pos,('tronco','rotation'):[pitch,yaw,roll],('cabeza','rotation'):[neck,gaze-yaw*.45,-roll*.7],('cola','rotation'):[tail_pitch,-yaw*.42,roll*.3]}
    data['pico_movil','rotation']=[beak,0,0]
    for i in range(-2,3):data['timon'+str(i),'rotation']=[0,i*spread*.53,0]
    # Plant the feet while the upper body leans. Fade into the aerial tuck beyond one block.
    planted=max(0,min(1,1-pos[1]/16))
    planted=planted*planted*(3-2*planted)
    leg_pitch=(-feet)*(1-planted)-pitch*planted
    rad=math.radians(-pitch)
    dy,dz=-17*1.012,-1*1.012
    for s in (-1,1):
        data['pata'+str(s),'position']=[0,planted*(dy*math.cos(rad)-dz*math.sin(rad)-dy),
                                          planted*(dy*math.sin(rad)+dz*math.cos(rad)-dz)]
        # Parte de la flexión de la antigua muñeca se reparte en el codo.
        curl=(flex+13)*.23
        sweep=(wy+27)*.20
        for bn,lag,yaw_factor,pitch_factor in [
            ('codo',follow(name,t,.040,.28,4),.10,.14),
            ('metacarpo',follow(name,t,.072,.23,5),.17,.22),
            ('abanico',follow(name,t,.098,.19,5),.21,.28),
            ('primarias_internas',follow(name,t,.115,.19,5),.34,.31),
            ('primarias_externas',follow(name,t,.145,.26,8),.49,.40)]:
            data[bn+str(s),'rotation']=[lag*pitch_factor,s*lag*yaw_factor,s*lag]
        elbow_rot=data['codo'+str(s),'rotation']
        elbow_rot[1]+=s*sweep;elbow_rot[2]+=s*curl
        for bn,angles in [('hombro',(twist,s*sy,s*lift)),('muneca',(twist*.12,s*(wy-sweep),s*(flex-curl))),('pata',(leg_pitch,0,s*feet*.07*(1-planted)))]:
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
model=dict(meta=dict(format_version='5.0',model_format='bedrock',box_uv=False),name='Búho Áureo del Páramo · R3',
           model_identifier=ID,visible_box=[28,32,8],resolution=dict(width=512,height=512),elements=cubes,groups=bones,
           outliner=tree,textures=[texture],animations=animations)
(OUT/'buho_aureo.bbmodel').write_text(json.dumps(model,separators=(',',':')))
print(len(cubes),'cubos;',len(bones),'huesos;',len(animations),'clips')
