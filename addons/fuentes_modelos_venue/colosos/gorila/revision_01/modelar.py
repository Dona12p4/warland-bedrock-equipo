"""Gorila de estudio R1. Cubos, atlas y clips editables en Blockbench."""
import base64
import io
import json
import math
import random
import subprocess
import tempfile
import uuid
from pathlib import Path
from PIL import Image, ImageDraw

OUT=Path(__file__).resolve().parent
ID='warland_venue.gorila'
def uid(key):
    return str(uuid.uuid5(uuid.NAMESPACE_URL,ID+'/'+key))

palette={
    'pelaje':'28272b 343038 40393c 54494a 6a5b56',
    'flanco':'343036 433a40 52464a 625454 796661',
    'plata':'5c5558 746d6d 8b8582 a39d91 bcb39e',
    'sombra':'211f25 2c2830 393239 4a4045 5d5052',
    'piel':'302a32 403740 51454c 65565a 786967',
    'nariz':'201e24 27242b 322e35 3e383d 4d454a',
    'ambar':'764a2d a16732 d19446 e5ac59 f3d080',
    'ebano':'1b181e 201d21 242126 28242b 302b31',
    'marfil':'8b725b af9579 c6b18c e0cba1 eedbb4',
    'liquen':'424839 555a41 67714c 81905b 9d9e6a',
}
atlas=Image.new('RGB',(256,256),'#363238')
cache={}; cursor=[1,1,0]
def tile(mat,width,height,face):
    w=max(1,round(width*.7)); h=max(1,round(height*.7))
    key=(w,h,mat,face if face in ('down','up') else 'side')
    if key in cache:return cache[key]
    x,y,row=cursor
    if x+w+2>256:x,y,row=1,y+row+2,0
    assert y+h+1<256
    p=['#'+s for s in palette[mat].split()]
    rng=random.Random(str(key)); mid=1 if face=='down' else 2
    im=Image.new('RGB',(w,h),p[mid]);d=ImageDraw.Draw(im)
    for i in range(w*h//7):
        u,v=rng.randrange(w),rng.randrange(h)
        if mat in ('pelaje','plata','sombra','flanco') and face not in ('up','down'):
            n=rng.choice([2,3,4]);d.line((u,v,u,v+n),fill=p[max(0,mid-1)])
            d.point((u+1,v+n-1),fill=p[mid+1]);d.point((u-1,v+1),fill=p[mid+1])
        else:d.line((u,v,u+rng.randrange(3),v),fill=p[mid+rng.choice([-1,0,1])])
    if mat=='plata' and face=='up' and w>=12:
        for u,v in [(2,3),(4,4),(w-4,h-4),(w-5,h-2)]:
            d.rectangle((u,v,u+1,v+1),fill='#777956')
    atlas.paste(im,(x,y));cache[key]=[x,y,x+w,y+h];cursor[:]=x+w+2,y,max(row,h)
    return cache[key]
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

root=bone('raiz',(0,0,0))
body=bone('torax',(0,23,7),root)
box(body,'cadera',(0,24,9),(20,16,20),'flanco')
box(body,'vientre',(0,31,4),(23,19,23),'flanco',(-10,0,0))
box(body,'pecho',(0,38,-3),(31,20,22),'pelaje',(-9,0,0))
box(body,'manto',(0,44,3),(31,13,19),'plata',(-12,0,0))
box(body,'silla',(0,37,12),(24,15,8),'plata',(-24,0,0))
for s in (-1,1):
    box(body,'trapezio'+str(s),(s*12,45,-2),(14,10,16),'plata',(0,0,-s*12))
    box(body,'pectoral'+str(s),(s*7.1,38,-12.8),(14,12,6),'piel',(-8,s*-6,-s*6))
    box(body,'costado'+str(s),(s*11.2,31,2),(7,15,15),'pelaje',(0,0,-s*10))
    box(body,'mechon'+str(s),(s*14.5,40,6),(4.2,10,9),'plata',(9,s*9,-s*13))

head=bone('cabeza',(0,43,-11),body)
box(head,'nuca',(0,49,-12),(18,16,16),'pelaje',(-8,0,0))
box(head,'cresta',(0,55,-13),(11,7,12),'flanco',(-10,0,0))
box(head,'mascara',(0,48,-19),(17,11,8),'piel')
box(head,'puente',(0,49,-23.1),(5,5.8,3.2),'piel')
for s in (-1,1):
    box(head,'oreja'+str(s),(s*9.1,48.6,-12.6),(3.1,5.3,3.8),'piel',(0,0,-s*9))
    box(head,'oreja_interior'+str(s),(s*10.6,48.8,-12.7),(.65,2.9,2.4),'nariz')
    box(head,'mejilla'+str(s),(s*7.1,45,-18.9),(5,9,6.3),'flanco',(0,s*12,-s*15))
    box(head,'orbita'+str(s),(s*4.9,50.8,-23.15),(5.7,3.9,1.5),'ebano')
    box(head,'iris'+str(s),(s*4.8,50.5,-24),(3.2,1.9,.8),'ambar')
    box(head,'pupila'+str(s),(s*4.45,50.4,-24.46),(.92,1.68,.25),'ebano')
    box(head,'ceja'+str(s),(s*4.65,52.4,-23.2),(8.1,2.9,4),'pelaje',(0,s*4,s*9))
box(head,'hocico',(0,45.4,-22.5),(13.2,6.5,7.7),'piel')
box(head,'nariz',(0,47.6,-26.5),(10,3.8,3.5),'nariz',(-8,0,0))
for s in (-1,1):
    box(head,'fosa'+str(s),(s*2.8,47.45,-28.25),(2.6,1.6,.65),'ebano',(0,0,-s*16))
jaw=bone('mandibula',(0,44,-19),head)
box(jaw,'barbilla',(0,41.7,-22),(12.2,4.5,6.8),'sombra')
box(jaw,'labio',(0,43.3,-24.9),(11.5,1.2,2.4),'nariz')
for s,side in [(-1,'izq'),(1,'der')]:
    upper=bone('brazo_'+side,(s*17,43,-4),body)
    box(upper,'deltoides',(s*18.7,41,-4),(13.4,14.5,16),'flanco',(7,0,s*13))
    box(upper,'canas',(s*19,45,0),(12,6.5,11.8),'plata',(-10,0,-s*14))
    box(upper,'biceps',(s*20.6,33,-4.8),(10.8,14,12),'pelaje',(1,0,s*9))
    elbow=bone('codo_'+side,(s*21.4,26,-5),upper)
    box(elbow,'antebrazo',(s*21.6,18,-8.7),(11.3,18.2,11.6),'flanco',(22,0,0))
    box(elbow,'muneca',(s*21.4,10,-12.4),(9,9,10),'sombra',(17,0,0))
    hand=bone('mano_'+side,(s*21.4,7,-14),elbow)
    box(hand,'palma',(s*21.4,5.4,-14),(9.4,7,9.4),'piel',(9,0,0))
    for k in range(4):
        box(hand,'nudillo'+str(k),(s*(17.9+k*2.27),2.1+abs(k-1)*.24,-16.7),(2.12,3.7,5),'nariz',(2,0,0))
    box(hand,'pulgar',(s*16.5,4.8,-13),(2.8,4.3,4.9),'piel',(0,s*12,-s*12))
    hip=bone('muslo_'+side,(s*8,24,10),root)
    box(hip,'anca',(s*9.5,19.4,9),(11.6,15.6,13.3),'pelaje',(-11,0,s*6))
    shin=bone('rodilla_'+side,(s*10,13,7.2),hip)
    box(shin,'pantorrilla',(s*10,9,10),(8,12,10),'flanco',(-19,0,0))
    foot=bone('pie_'+side,(s*10,4,11.8),shin)
    box(foot,'planta',(s*10,2.6,9.3),(8.6,4.8,11.5),'piel')
    for k in range(3):
        box(foot,'dedo'+str(k),(s*(7.2+2.7*k),1.5,3.8),(2.4,2.7,5),'nariz')

# Joint poses are offsets in Blockbench space. Positive X swings a hanging arm forward (-Z).
durations={'reposo':2.8,'marcha':2.4,'manotazo':2.2,'carga':2.8,'salto':3.0}
def eased(keys,t):
    for (a,x),(b,y) in zip(keys,keys[1:]):
        if t<=b:
            u=max(0,(t-a)/(b-a));u=u*u*(3-2*u)
            return x+(y-x)*u
    return keys[-1][1]
def frame(name,t):
    data={}
    def put(b,x=0,y=0,z=0):data[b,'rotation']=[x,y,z]
    def shift(b,x=0,y=0,z=0):data[b,'position']=[x,y,z]
    def f(*k):return eased(k,t)
    wave=math.tau*t/durations[name]
    if name=='reposo':
        u=1-math.cos(wave);put(body,-u*.65);put(head,u*.9,5*math.sin(wave));put(jaw,-u*.8)
    if name in ('marcha','carga'):
        charge=name=='carga'
        if charge:
            stride=f((0,0),(.62,0),(.86,1),(1.9,1),(2.4,0),(2.8,0))
            run=max(0,min(1,(t-.65)/1.35))
            phase=math.tau*run*2
            travel=-64*(run-math.sin(math.tau*run)/math.tau)
            lean=f((0,0),(.5,10),(.72,13),(1.68,7),(2.18,3),(2.8,0))
        else:
            phase=wave*2;stride=1;travel=0;lean=0
        shift(root,math.sin(phase)*1.35*stride,(1-math.cos(2*phase))*.54*stride,travel)
        put(body,-lean+1.8*math.sin(phase)*stride,(6+charge*2)*math.sin(phase)*stride,2.6*math.cos(phase)*stride)
        put(head,lean*.7,-3*math.sin(phase)*stride)
        if charge:
            brace=f((0,0),(.52,1),(.78,1),(1.82,1),(2.4,.4),(2.8,0))
            put(body,-lean+1.8*math.sin(phase)*stride,20*brace+4*math.sin(phase)*stride,-7*brace)
            put(head,lean*.7,-18*brace,5*brace)
        for s,n in [(-1,'izq'),(1,'der')]:
            swing=s*math.sin(phase)*stride
            lift=max(0,s*math.cos(phase))*stride
            put('brazo_'+n,19*swing+lean*.48,0,s*1.8*stride)
            put('codo_'+n,11*lift);put('mano_'+n,-12*swing-8*lift)
            put('muslo_'+n,-24*swing);put('rodilla_'+n,-14*lift);put('pie_'+n,16*swing+8*lift)
    if name=='manotazo':
        coil=f((0,0),(.47,1),(.68,1),(.99,-.84),(1.22,-1),(1.56,-.63),(2.2,0))
        reach=f((0,0),(.48,.63),(.70,.79),(1.02,1),(1.22,.91),(1.54,.56),(2.2,0))
        put(body,-4*reach,24*coil,-5*reach);put(head,4*reach,-17*coil,4*reach)
        put('brazo_der',75*reach,63*coil,-20*reach)
        put('codo_der',24*max(0,coil)+8*reach,19*coil)
        put('mano_der',-10*reach,8*coil);put('brazo_izq',4*reach,-9*coil,6*reach)
        put(jaw,-13*reach);shift(root,-1.7*reach,0,-2.2*reach)
    if name=='salto':
        dip=f((0,0),(.55,1),(.72,.9),(.99,0),(1.58,0),(1.71,1),(2.05,.76),(3,0))
        arms=f((0,0),(.53,16),(.78,62),(1.19,151),(1.41,156),(1.62,83),(1.73,6),(1.92,8),(2.31,21),(3,0))
        tuck=f((0,0),(.63,.35),(1.14,1),(1.43,.85),(1.71,.45),(2.19,.2),(3,0))
        u=max(0,min(1,(t-.76)/.94))
        shift(root,0,35*4*u*(1-u)-3*dip,-16*u)
        put(body,-6*dip+4*tuck);put(head,5*dip-7*tuck);put(jaw,-12*tuck)
        for s,n in [(-1,'izq'),(1,'der')]:
            put('brazo_'+n,arms,0,s*8*tuck);put('codo_'+n,18*tuck);put('mano_'+n,-11*tuck)
            put('muslo_'+n,36*tuck);put('rodilla_'+n,-52*tuck);put('pie_'+n,16*tuck)
    return data

animations=[]
for name,length in durations.items():
    times=[i/30 for i in range(round(length*30)+1)]
    poses=[frame(name,t) for t in times]
    tracks={}
    for b,channel in poses[0]:
        vals=[tuple(round(x,3) for x in pose[b,channel]) for pose in poses]
        if not any(any(v) for v in vals):continue
        track=tracks.setdefault(uid(b),dict(name=b,type='bone',keyframes=[]))
        for i,(t,v) in enumerate(zip(times,vals)):
            if 0<i<len(vals)-1 and v==vals[i-1]==vals[i+1]:continue
            track['keyframes'].append(dict(uuid=uid(f'{name}/{b}/{channel}/{i}'),channel=channel,time=round(t,5),data_points=[dict(zip('xyz',map(str,v)))],interpolation='linear'))
    animations.append(dict(name='animation.'+ID+'.'+name,uuid=uid('clip/'+name),length=length,loop='loop' if name in ('marcha','reposo') else 'once',snapping=30,animators=tracks))
buf=io.BytesIO();atlas.save(buf,format='PNG')
model=dict(meta=dict(format_version='5.0',model_format='bedrock',box_uv=False),name='Gorila · estudio R1',model_identifier=ID,
visible_box=[10,10,4],resolution=dict(width=256,height=256),elements=cubes,groups=bones,outliner=tree,
textures=[dict(uuid=uid('atlas'),name='Pelaje y plata',id='0',width=256,height=256,uv_width=256,uv_height=256,source='data:image/png;base64,'+base64.b64encode(buf.getvalue()).decode(),internal=True)],animations=animations)
# Medir la malla animada también tiene en cuenta los giros heredados del antebrazo.
engine=Path.home()/'.cache/blockbench-mcp-headless/render'
with tempfile.TemporaryDirectory() as directory:
    work=Path(directory)
    (work/'node_modules').symlink_to(engine/'node_modules',target_is_directory=True)
    source=work/'medir.mjs'
    source.write_text((engine/'cli.mjs').read_text().split('var HELP =')[0]+(OUT/'medir_apoyos.mjs').read_text())
    rough=work/'borrador.bbmodel'
    rough.write_text(json.dumps(model))
    heights=json.loads(subprocess.check_output(['node',source,rough],text=True))
for clip in animations:
    name=clip['name'].split('.')[-1]
    track=clip['animators'].setdefault(uid(root),dict(name=root,type='bone',keyframes=[]))
    track['keyframes']=[k for k in track['keyframes'] if k['channel']!='position']
    for i,height in enumerate(heights[name]):
        t=i/30
        xyz=frame(name,t).get((root,'position'),[0,0,0])
        # Apoyar los nudillos en el piso sin recortar la parábola del salto.
        xyz[1]+=max(0,16*(.009375-height))
        track['keyframes'].append(dict(uuid=uid(f'{name}/{root}/position/{i}'),
            channel='position',time=round(t,5),interpolation='linear',
            data_points=[dict(zip('xyz',(str(round(v,3)) for v in xyz)))]))
(OUT/'gorila.bbmodel').write_text(json.dumps(model,separators=(',',':')))
print(len(cubes),'cubos;',len(bones),'huesos;',len(animations),'clips')
