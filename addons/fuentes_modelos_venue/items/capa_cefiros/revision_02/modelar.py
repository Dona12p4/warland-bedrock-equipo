"""Estudio de la Capa de los Céfiros. Una unidad de modelo equivale a un píxel del jugador."""
import base64
import io
import json
import math
import uuid
from pathlib import Path
from PIL import Image, ImageDraw

OUT = Path(__file__).resolve().parent
ID = 'warland_meteor.zephyr_cloak'
def uid(key):
    return str(uuid.uuid5(uuid.NAMESPACE_URL, ID + '/' + key))

# Cada cara utiliza un motivo pintado en su propio rectángulo del atlas.
atlas = Image.new('RGB', (128, 128), '#223442')
palette = dict(shadow='#293d4a', deep='#286471', teal='#368e98', sea='#489fa8',
               cyan='#72cbc8', ice='#b9e6dd', gold='#e3b358', shine='#ffde88', brass='#a8773c')
tiles = {}
def tile(name, dims, pattern, base):
    x=sum(w+2 for w in [r[2]-r[0] for r in tiles.values()])
    w,h=dims
    assert x+w<=128 and h<=128
    art=Image.new('RGB',dims,palette[base]); d=ImageDraw.Draw(art)
    for color,points in pattern:
        d.line(points,fill=palette[color])
    atlas.paste(art,(x,0));tiles[name]=[x,0,x+w,h]
for key in ('shadow','brass','gold','ice','cyan','deep','teal'):
    tile(key,(3,4),[],key)
tile('cuello',(12,6),[('deep',[(0,1),(5,4),(11,1)]),('ice',[(0,0),(5,2),(6,2),(11,0)]),
                      ('gold',[(0,3),(5,5),(6,5),(11,3)])],'sea')
tile('bordado',(12,18),[
    ('deep',[(0,0),(0,17)]),('sea',[(3,0),(3,17)]),('cyan',[(8,2),(8,6)]),
    ('gold',[(1,0),(1,17)]),('shine',[(2,1),(2,4)]),('gold',[(4,4),(8,8),(5,11),(3,9)]),
    ('shine',[(6,6),(8,8),(7,9)]),('gold',[(5,11),(5,15),(8,12)]),
    ('deep',[(10,0),(10,6),(11,7)]),('sea',[(10,10),(10,17)])],'teal')
for i in range(4):
    tile('pluma'+str(i),(8,16),[
        ('deep',[(0,0),(0,15)]),('teal',[(1,0),(1,11)]),('cyan',[(4,2),(4,14)]),
        ('ice',[(4,10),(4,15)]),('teal',[(1,4+i%2),(3,6+i%2)]),
        ('cyan',[(7,2),(5,4)]),('cyan',[(7,7),(5,9)]),
        ('ice',[(7,11),(5,13)]),('sea',[(1,9),(3,11)])],'sea' if i%2 else 'teal')

groups=[];elements=[];tree=[];children={}
def bone(name,pivot,parent=None):
    groups.append(dict(uuid=uid(name),name=name,origin=pivot,rotation=[0,0,0],visibility=True,export=True))
    node=dict(uuid=uid(name),children=[],isOpen=False)
    (tree if parent is None else children[parent]).append(node)
    children[name]=node['children']
    return name
def block(parent,tag,center,size,face,edge,rot=(0,0,0),mirror=False):
    name=parent+'_'+tag
    faces={}
    for side in ('up','down','north','south','east','west'):
        uv=tiles[face if side in ('north','south') else edge].copy()
        if mirror and side in ('north','south'):uv[0],uv[2]=uv[2],uv[0]
        faces[side]=dict(uv=uv,texture=0)
    cube=dict(uuid=uid(name),type='cube',name=name,origin=center,rotation=rot,faces=faces,box_uv=False)
    for k,sign in [('from',-1),('to',1)]:cube[k]=[round(a+sign*b/2,4) for a,b in zip(center,size)]
    elements.append(cube);children[parent].append(cube['uuid'])

root=bone('cuello',(0,21.75,0))
block(root,'canesu',(0,19.58,2.97),(10.2,2.36,1.61),'cuello','deep')
for s,tag in [(-1,'izq'),(1,'der')]:
    block(root,'hombro_'+tag,(s*5.25,20.46,.12),(1.36,1.08,5.64),'cuello','teal',(0,0,-s*8))
    block(root,'tirante_'+tag,(s*5.07,20.00,2.70),(1.14,1.48,.76),'cuello','deep')
    block(root,'solapa_'+tag,(s*2.21,19.64,-2.32),(4.35,1.75,1),'cuello','gold',(0,0,s*16))
for z,side in [(-2.92,'pecho'),(3.43,'espalda')]:
    block(root,'broche_'+side,(0,19.36 if side=='pecho' else 19.14,z),(2.15,2.15,.55),'gold','brass',(0,0,45))
    block(root,'piedra_'+side,(0,19.36 if side=='pecho' else 19.14,z+math.copysign(.33,z)),(1.27,1.27,.38),'cyan','teal',(0,0,45))
for s,tag in [(-1,'izq'),(1,'der')]:
    panel=bone('manto_'+tag,(s*3.35,22.1,3.34),root)
    # Un paño continuo, con un dobladillo bordado y tres alturas en el solape.
    block(panel,'pano',(s*2.58,18.88,3.32),(4.7,8.15,.84),'bordado','deep',mirror=s<0)
    block(panel,'orla',(s*4.82,18.68,3.35),(.43,7.55,1),'gold','brass')
    block(panel,'hombro',(s*2.57,21.42,3.64),(4.8,1.49,.7),'cuello','deep',mirror=s<0)
    hand=bone('abanico_'+tag,(s*2.65,15.45,3.42),panel)
    # Coberteras cortas de la misma capa. Sostienen un paño continuo entre las plumas largas.
    for j in range(3):
        x=1.35+j*1.48
        block(hand,'cobertera'+str(j),(s*x,13.55-.23*j,4.78+.13*j),(2.35,5.05-.35*j,.48),
              'pluma'+str(j),'deep',(0,0,s*(j-1)*4),mirror=s<0)
        block(hand,'cobertera_punta'+str(j),(s*(x+(j-1)*.16),11.07-.06*j,4.81+.13*j),
              (1.47,1.32,.43),'cyan','teal',mirror=s<0)
    for i in range(4):
        x=.9+i*1.16
        y=15.75+.20*i
        z=3.4+.25*i
        feather=bone(f'pluma_{tag}_{i}',(s*x,y,z),hand)
        length=[9.3,10.3,9.3,7.65][i]
        width=[2.49,2.70,2.60,2.37][i]
        block(feather,'vexilo',(s*x,y-length*.43,z),(width,length*.90,.54),'pluma'+str(i),'teal',mirror=s<0)
        block(feather,'punta',(s*x,y-length*.93,z+.02),(width*.66,length*.20,.48),'cyan','teal')
        if i==0:
            block(feather,'ribete',(s*(x-.65),y-length*.38,z+.30),(.42,length*.72,.25),'gold','brass')
        block(feather,'hielo',(s*x,y-length*1.075,z+.04),(width*.36,length*.10,.38),'ice','cyan')


# El conjunto móvil cuelga del canesú sobre los omóplatos. Desplazamos sus cubos
# y sus pivotes en el mismo espacio de modelo para conservar la caída del paño.
for part in [*groups,*elements]:
    if part['name'].startswith('cuello'):
        continue
    for key in ('origin','from','to'):
        if key in part:
            x,y,z=part[key]
            part[key]=[x,round(y-3.00,4),round(z+.64,4)]

def ease(a,b,t):
    u=max(0,min(1,(t-a)/(b-a)))
    return u*u*(3-2*u)
# La misma cadena pasa del manto vertical a ala desplegada. Las primarias se separan
# en el plano de la espalda y giran en profundidad para mantener el solape en vuelo.
lengths={'reposo':2,'despliegue':1.2,'planeo':2.4,'rafaga':1.6,'repliegue':1.35}
def pose(clip,t):
    length=lengths[clip]
    def opening(delay):
        if clip=='despliegue':return ease(delay,.93+delay,t)
        if clip=='repliegue':return 1-ease(delay,1.03+delay,t)
        return 0 if clip=='reposo' else 1
    def beat(delay):
        return (ease(.02+delay,.37+delay,t)-ease(.37+delay,.63+delay,t)
                - .68*(ease(.40+delay,.76+delay,t)-ease(.76+delay,1.39+delay,t))) if clip=='rafaga' else 0
    bank=math.sin(2*math.pi*t/length)**3 if clip=='planeo' else 0
    breath=math.sin(2*math.pi*t/length)**3 if clip=='reposo' else 0
    out={}
    for s,tag in [(-1,'izq'),(1,'der')]:
        a=opening(0);b=opening(.10);k=beat(0)
        out['manto_'+tag]=[-5-a*9+8*k,s*(a*9-5*k),s*(1+a*98+k*13)+bank*2+s*breath*.6]
        out['abanico_'+tag]=[-3-b*7+beat(.055)*14,s*(b*5),s*(.75-b*17.75-beat(.055)*12)+bank*1.8]
        for i in range(4):
            u=opening(.12+.025*i);v=beat(.07+.025*i)
            out[f'pluma_{tag}_{i}']=[-2+u*(i-1.5)*5+v*(7+i),s*(u*(i-1.5)*4),
                                       s*((i-1.5)*1.6+u*(i-1.5)*11-v*(1+i*2))]
    return out

animations=[]
for clip,length in lengths.items():
    count=math.ceil(length*30); times=[length*i/count for i in range(count+1)]
    tracks={}
    for idx,t in enumerate(times):
        for name,rotation in pose(clip,t).items():
            keys=tracks.setdefault(uid(name),dict(type='bone',name=name,keyframes=[]))['keyframes']
            keys.append(dict(uuid=uid(f'{clip}/{name}/{idx}'),time=round(t,6),channel='rotation',interpolation='linear',
                             data_points=[dict(zip('xyz',[str(round(v,5)) for v in rotation]))]))
    animations.append(dict(uuid=uid(clip),name=f'animation.{ID}.{clip}',length=length,snapping=30,
                           loop='loop' if clip in ('reposo','planeo') else 'once',animators=tracks))
for first,second in [('reposo','despliegue'),('despliegue','planeo'),('planeo','rafaga'),('rafaga','planeo'),('planeo','repliegue'),('repliegue','reposo')]:
    assert all(abs(a-b)<1e-6 for n,v in pose(first,lengths[first]).items() for a,b in zip(v,pose(second,0)[n]))
buf=io.BytesIO();atlas.save(buf,format='PNG')
m=dict(meta=dict(format_version='5.0',model_format='bedrock',box_uv=False),name='Capa de los Céfiros · R2',
       model_identifier=ID,visible_box=[6,4,1],resolution=dict(width=128,height=128),elements=elements,groups=groups,
       outliner=tree,textures=[dict(name='Tejido y remeras',id='0',uuid=uid('atlas'),width=128,height=128,uv_width=128,uv_height=128,internal=True,source='data:image/png;base64,'+base64.b64encode(buf.getvalue()).decode())],animations=animations)
(OUT/'capa_cefiros.bbmodel').write_text(json.dumps(m,separators=(',',':')))
