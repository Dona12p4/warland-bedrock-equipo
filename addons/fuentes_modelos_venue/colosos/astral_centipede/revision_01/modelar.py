"""Blockbench studio source. Body stations run from the tail to the head."""
import base64
import json
import math
import random
import uuid
from pathlib import Path
from PIL import Image, ImageDraw

OUT = Path(__file__).resolve().parent
ID = 'warland_venue.astral_centipede'
def uid(name):
    return str(uuid.uuid5(uuid.NAMESPACE_URL, ID+'/'+name))

atlas = Image.new('RGB',(512,512),'#232b38')
palette = {
    'shell': ['#212836','#303b49','#3b4b59','#455968','#546c78','#708893'],
    'ridge': ['#293440','#394856','#485b66','#536975','#627985','#78909a'],
    'side': ['#182332','#243242','#304152','#3c5060','#4b6371','#68818b'],
    'joint': ['#171a26','#202532','#292c3b','#323747','#404455','#525567'],
    'limb': ['#1b2030','#282f40','#333c51','#414b61','#515b71','#687489'],
    'root': ['#302441','#463656','#59426f','#6b4f89','#8664a8','#ae88c4'],
    'aqua': ['#146b78','#198b95','#22afa9','#37d0bf','#71efda','#b2ffeb'],
    'lilac': ['#503172','#663e92','#8251b0','#a169c9','#c596e5','#e4c5ff'],
    'eye': ['#126774','#16919c','#21b6b7','#48d8cc','#82f5de','#c9ffef']
}
tiles={}; cursor_x=cursor_y=row_height=1
def tile(material,w,h,variant):
    global cursor_x,cursor_y,row_height
    w,h=max(2,round(w)),max(2,round(h))
    key=(material,w,h,variant)
    if key in tiles:return tiles[key]
    if cursor_x+w+1>atlas.width:
        cursor_x=1;cursor_y+=row_height+2;row_height=0
    assert cursor_y+h+1<=atlas.height, 'atlas exhausted'
    u,v=cursor_x,cursor_y
    cursor_x+=w+2;row_height=max(row_height,h)
    rng=random.Random(str(key));colors=palette[material]
    im=Image.new('RGB',(w,h),colors[2]);draw=ImageDraw.Draw(im)
    if material in ('aqua','lilac','eye'):
        for x in range(w):
            c=(2,4,3,2,1,2,3)[x%7];draw.line((x,0,x,h-1),fill=colors[c])
        draw.line((0,0,w-1,0),fill=colors[4])
        draw.point((max(0,w//3),0),fill=colors[5])
    else:
        # Sparse broad facets and a broken rim catch light at voxel scale.
        draw.polygon([(0,0),(w-1,0),(w*.70,h*.38),(w*.28,h*.58),(0,h*.5)],fill=colors[3])
        draw.polygon([(w*.6,h-1),(w-1,h*.52),(w-1,h-1)],fill=colors[1])
        for _ in range(max(1,w*h//21)):
            x,y=rng.randrange(w),rng.randrange(h)
            draw.line((x,y,min(w-1,x+rng.randrange(1,4)),y),fill=colors[rng.choice([1,2,3,4])])
        draw.line((0,0,w-1,0),fill=colors[4])
        draw.line((0,h-1,w-1,h-1),fill=colors[0])
        if w>6 and h>4:
            draw.line((1,1,w//3,1),fill=colors[5])
            draw.line((w-2,h-2,w-1,h-3),fill=colors[1])
    atlas.paste(im,(u,v))
    tiles[key]=[u,v,u+w,v+h]
    return tiles[key]

elements=[]; groups=[]; tree=[]; children={}; origins={}
def group(name,pivot,parent=None,rotation=(0,0,0)):
    groups.append(dict(name=name,uuid=uid(name),origin=pivot,rotation=rotation,export=True,visibility=True))
    node=dict(uuid=uid(name),isOpen=False,children=[])
    (children[parent] if parent else tree).append(node)
    children[name]=node['children'];origins[name]=pivot
    return name

def box(parent,name,center,size,material,rotation=(0,0,0),top=None):
    name=parent+'_'+name
    dx,dy,dz=size
    faces={}
    for direction,w,h in [('north',dx,dy),('south',dx,dy),('up',dx,dz),('down',dx,dz),('east',dz,dy),('west',dz,dy)]:
        mat=top if direction=='up' and top else material
        faces[direction]=dict(uv=tile(mat,w,h,sum(map(ord,name+direction))%2),texture=0)
    e=dict(name=name,uuid=uid(name),type='cube',origin=center,rotation=rotation,box_uv=False,faces=faces,
           to=[c+d/2 for c,d in zip(center,size)])
    e['from']=[c-d/2 for c,d in zip(center,size)]
    elements.append(e);children[parent].append(e['uuid'])

root=group('root',[0,0,0])
# Each station has its own pivot. Shared motion is evaluated along the spine.
stations=[(8,8,73),(5,9,61),(1,9,48),(-3,9,35),(-5,9,21),(-5,9,7),
          (-4,10,-7),(-2,15,-20),(0,25,-27),(2,38,-25),(3,50,-19),
          (3,62,-21),(2,68,-32)]
head_at=(1,65,-46)
legs=[];segments=[]
for i,(x,y,z) in enumerate(stations):
    prev=stations[max(0,i-1)];nxt=(stations+[head_at])[i+1]
    pitch=math.degrees(math.atan2(nxt[1]-prev[1],prev[2]-nxt[2]))
    width=[9,13,16,18,19,19,19,18,18,17,17,17,16][i]
    segment=group(f'seg_{i:02}',[x,y,z],root,[round(pitch,2),0,0])
    segments.append(segment)
    def shell(n,off,size,mat,rot=(0,0,0),top=None):
        box(segment,n,[a+b for a,b in zip((x,y,z),off)],size,mat,rot,top)
    shell('membrana',(0,-.6,0),(width-2,8.8,15.4),'joint')
    shell('vientre',(0,-4.1,0),(width-4.5,2.8,11),'side')
    shell('placa',(0,3,.7),(width*.74,5.2,12.2),'shell',(-4,0,0),'ridge')
    for s in (-1,1):
        shell('flanco'+str(s),(s*width*.38,1,.5),(width*.31,6.4,12),'side',(0,0,-s*21),'shell')
        if i%3!=0:
            shell('incrustacion'+str(s),(s*width*.50,1,-.7),(1.2,1.8,3.4),'aqua',(0,0,-s*18))
        lx=x+s*(width*.47);ly=y-1.8;lz=z+.9
        leg=group(f'pata_{i:02}_{s}',[lx,ly,lz],segment);legs.append((leg,i,s))
        box(leg,'muslo',[lx+s*2.4,ly-1,lz+.9],[6.7,3.2,3.6],'limb',(0,-s*17,-s*22))
        box(leg,'tibia',[lx+s*5.2,ly-3.7,lz+2.3],[2.8,5.4,2.9],'limb',(10,0,-s*13))
        box(leg,'punta',[lx+s*5.6,ly-6,lz+3.4],[1.8,2.5,2.6],'joint',(26,0,s*10))
    if i%3!=1 or i==1:
        s=(-1)**i
        for j, (ox,oz,h,col,tilt) in enumerate([(s*2,.7,7+i%4,'aqua',s*12),(-s*2.4,2,4.7,'lilac',-s*17)]):
            col = 'lilac' if j == 0 and i in (2,6,11) else col
            w=3.6 if j==0 else 2.7
            shell('matriz'+str(j),(ox,5.3,oz),(w+1.8,2.3,w+1.4),'root')
            # Use a group so the stepped tip and shaft share an inclined axis.
            base=[x+ox,y+5.6,z+oz];cr=group(f'cr_{i}_{j}',base,segment,[-9,0,tilt])
            box(cr,'raiz',[base[0],base[1]+.9,base[2]],[w,2.4,w],'lilac')
            box(cr,'prisma',[base[0],base[1]+h*.5+.6,base[2]],[w,h-1,w],col)
            box(cr,'faceta',[base[0],base[1]+h-.1,base[2]],[w*.69,2.1,w*.69],col)
            box(cr,'punta',[base[0],base[1]+h+1.2,base[2]],[w*.35,1.2,w*.35],col)
    if i==0:
        for s in (-1,1):
            shell('cerco'+str(s),(s*4,.2,8),(2.8,2.8,9),'limb',(-12,s*18,0))
            shell('aguja'+str(s),(s*6,.6,13),(1.6,1.7,6),'side',(-14,s*23,0))
head=group('cabeza',list(head_at),root,[-17,0,0])
def face(n,off,size,mat,rot=(0,0,0),top=None):
    box(head,n,[c+d for c,d in zip(head_at,off)],size,mat,rot,top)
face('craneo',(0,.3,1),(16,10,16),'shell',(0,0,0),'ridge')
face('frente',(0,3.2,-5.4),(13,7,9),'shell',(-16,0,0),'ridge')
face('hocico',(0,-.7,-9),(9.3,5,6),'side')
face('boca',(0,-3.5,-7.7),(9,2.8,6),'joint')
for s in (-1,1):
    face('sien'+str(s),(s*7.5,.1,-3.7),(5,7,11),'side',(0,s*12,s*12),'shell')
    face('ojo'+str(s),(s*7.5,.8,-10.2),(4.8,2.5,2.2),'eye',(0,-s*28,-s*12))
    face('ceja'+str(s),(s*7.4,3.25,-9.1),(5.8,2.4,4),'shell',(0,-s*23,-s*15))
    jaw=group('pinza_'+str(s),[head_at[0]+s*6.6,head_at[1]-2.4,head_at[2]-8.2],head)
    def fang(n,dx,dy,dz,size,mat,rot):
        box(jaw,n,[head_at[0]+dx*s,head_at[1]+dy,head_at[2]+dz],size,mat,rot)
    fang('base',7.8,-3.4,-10,[4.8,4.4,5],'side',(-15,-s*16,0))
    fang('colmillo',9,-5.3,-12.7,[3.7,4.5,5.5],'aqua',(-29,-s*8,0))
    fang('curva',8.4,-7.7,-16,[2.8,3.3,4.8],'aqua',(-19,s*21,0))
    fang('punta',6.8,-8.3,-18.5,[1.6,2,3.3],'eye',(5,s*36,0))
    face('palpo'+str(s),(s*2.7,-4.2,-11.6),(2,3.2,3.8),'limb',(-30,0,0))
face('gema',(0,6.2,-3.6),(3.6,3.7,3.5),'lilac',(-15,0,8))

def animation(name,length,loop,tracks):
    animators={}
    for bone,channel,samples in tracks:
        anim=animators.setdefault(uid(bone),dict(name=bone,type='bone',keyframes=[]))
        for i,(time,value) in enumerate(samples):
            anim['keyframes'].append(dict(uuid=uid(f'{name}/{bone}/{channel}/{i}'),channel=channel,time=round(time,5),
                data_points=[dict(zip('xyz',[str(round(v,5)) for v in value]))],interpolation='linear'))
    return dict(uuid=uid(name),name='animation.'+ID+'.'+name,length=length,loop=loop,snapping=30,animators=animators)

def smooth(t):
    t=max(0,min(1,t));return t*t*(3-2*t)
animations=[]
for clip,length,repeat in [('reposo',4,'loop'),('marcha',2.4,'loop'),('sacudida',1.4,'once'),('enterrarse',3.6,'hold')]:
    tracks=[]
    def track(bone,channel,fn):
        count=round(length*15)
        tracks.append((bone,channel,[(length*j/count,fn(j/count)) for j in range(count+1)]))
    for i,bone in enumerate(segments+[head]):
        def motion(p,i=i):
            phase=p*math.tau-i*.56
            if clip=='reposo':return [math.sin(phase)*.25,math.sin(p*math.tau)*.65*max(0,(i-5)/8),0]
            if clip=='marcha':return [math.sin(phase)*1.8,.20+(.3+.40*max(0,i-6)/7)*(1+math.sin(phase)),0]
            if clip=='sacudida':return [math.sin(5*math.pi*p-i*.33)*3.8*math.sin(math.pi*p)**2,0,0]
            # Head dives first; progressively shorter rear stations follow.
            u=smooth((p-.36*(1-i/13))/.64)
            return [0,-u*(origins[bone][1]+24),-u*(22+(13-i)*3)]
        track(bone,'position',motion)
        if clip=='sacudida':
            track(bone,'rotation',lambda p,i=i:[0,0,math.sin(6*math.pi*p-i*.4)*math.sin(math.pi*p)**2*9*min(1,max(0,(i-5)/4))])
        elif clip=='enterrarse':
            track(bone,'rotation',lambda p,i=i:[-32*math.sin(math.pi*smooth((p-.36*(1-i/13))/.64)),0,0])
    if clip=='marcha':
        for bone,i,s in legs:
            track(bone,'rotation',lambda p,i=i,s=s:[12*math.sin(math.tau*p-i*.72+(s+1)*math.pi/2),
                s*17*math.sin(math.tau*p-i*.72+(s+1)*math.pi/2), s*15*max(0,math.cos(math.tau*p-i*.72+(s+1)*math.pi/2))])
    if clip in ('reposo','sacudida'):
        for s in (-1,1):
            track('pinza_'+str(s),'rotation',lambda p,s=s:[0,s*(3*math.sin(p*math.tau) if clip=='reposo' else 12*math.sin(math.pi*p)**2),0])
    animations.append(animation(clip,length,repeat,tracks))

atlas.save(OUT/'quitina.png')
texture=dict(uuid=uid('atlas'),name='quitina',id='0',width=512,height=512,uv_width=512,uv_height=512,
    source='data:image/png;base64,'+base64.b64encode((OUT/'quitina.png').read_bytes()).decode(),internal=True)
model=dict(meta=dict(format_version='5.0',model_format='bedrock',box_uv=False),name='Ciempiés Astral R1',
    model_identifier=ID,visible_box=[8,9,3],resolution=dict(width=512,height=512),elements=elements,
    groups=groups,outliner=tree,textures=[texture],animations=animations)
(OUT/'ciempies_astral.bbmodel').write_text(json.dumps(model,separators=(',',':')))
print(len(elements),'cubos,',len(groups),'huesos')
