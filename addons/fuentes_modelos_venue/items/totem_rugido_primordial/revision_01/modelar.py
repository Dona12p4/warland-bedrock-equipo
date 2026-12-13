"""Ídolo de mano izquierda. El punto de agarre está en el origen de soporte."""
import base64
import io
import json
import random
import uuid
from pathlib import Path
from PIL import Image, ImageDraw

OUT = Path(__file__).resolve().parent
ID = 'warland_venue.totem_rugido_primordial'
materials = {
    'corteza': ['#312d32','#493635','#68473c','#895e48','#ad805b'],
    'corte': ['#554139','#75533f','#997554','#b48960','#c99e73'],
    'hocico': ['#352f31','#49393a','#634941','#806151','#9b7560'],
    'hueco': ['#24252a','#2b282b','#302b2e','#3e3434','#4a3a38'],
    'colmillo': ['#805f48','#a3815c','#c9ae80','#e2cfa5','#f0e2ba'],
    'musgo': ['#344236','#485d40','#697e48','#96a65d','#c5cd7e'],
    'resina': ['#826036','#a97b3c','#d49f4b','#f0bf64','#ffe49b'],
    'fibra': ['#4c473b','#695a42','#8d7653','#a78e61','#bdab7e'],
}
atlas=Image.new('RGB',(128,128),'#453832')
x=y=1
row=0
parts=[]
groups=[]
hierarchy=[]
children={}

def uid(name):
    return str(uuid.uuid5(uuid.NAMESPACE_URL,ID+'/'+name))

def bone(name,pivot,parent=None):
    groups.append(dict(name=name,uuid=uid(name),origin=pivot,rotation=[0,0,0],export=True,visibility=True))
    node=dict(uuid=uid(name),children=[],isOpen=True)
    (children[parent] if parent else hierarchy).append(node)
    children[name]=node['children']

def tile(name,face,mat,w,h):
    global x,y,row
    w=max(2,round(w*1.55))
    h=max(2,round(h*1.55))
    if x+w+1>atlas.width:
        x,y,row=1,y+row+1,0
    assert y+h<atlas.height
    rng=random.Random(name+'/'+face)
    tone=materials[mat]
    base=3 if face=='up' else 1 if face=='down' else 2
    image=Image.new('RGB',(w,h),tone[base])
    d=ImageDraw.Draw(image)
    for _ in range(max(2,w*h//7)):
        a,b=rng.randrange(w),rng.randrange(h)
        shade=tone[base+rng.choice((-1,1))]
        if mat in ('corteza','corte','hocico'):
            d.line([(a,b),(a,b+2),(a+1,b+3)],fill=shade)
        else:
            d.line([(a,b),(a+1,b)],fill=shade)
    if name=='reverso' and face=='south':
        # Tres incisiones de talla en la cara que queda visible al portador.
        for cx,cy in [(3,2),(6,4),(9,2)]:
            d.line([(cx,cy),(cx,cy+3),(cx-1,cy+4)],fill=tone[0])
            d.line([(cx+1,cy),(cx+1,cy+2)],fill=tone[3])
    atlas.paste(image,(x,y))
    uv=[x,y,x+w,y+h]
    x+=w+1
    row=max(row,h)
    return uv

def cube(group,name,center,size,mat,rotation=(0,0,0)):
    w,h,d=size
    faces={f:dict(uv=tile(name,f,mat,fw,fh),texture=0) for f,fw,fh in [
        ('north',w,h),('south',w,h),('east',d,h),('west',d,h),('up',w,d),('down',w,d)]}
    part=dict(name=name,type='cube',uuid=uid(name),origin=center,rotation=rotation,faces=faces,box_uv=False)
    for key,direction in [('from',-1),('to',1)]:
        part[key]=[round(c+direction*n/2,3) for c,n in zip(center,size)]
    parts.append(part)
    children[group].append(part['uuid'])

bone('agarre',(0,2,0))
bone('talla',(0,4,0),'agarre')
bone('nudo',(-3.1,5.6,0),'talla')
cube('talla','mango',(0,2.1,.1),(2.2,5.1,1.95),'corteza')
for i in range(3):
    cube('talla',f'cordel_{i}',(0,.5+i*.88,.1),(2.45,.50,2.22),'fibra',(0,0,(-1)**i*7))
cube('talla','base',(0,-.5,.1),(2.85,.85,2.25),'corte')
cube('talla','cuello_tallado',(0,4.95,.05),(2.98,1.44,2.42),'corte')
cube('talla','amarre_del_cuello',(0,4.72,.05),(3.14,.42,2.52),'fibra')
cube('talla','craneo',(0,8.5,0),(6.45,6.35,3.65),'corteza')
cube('talla','reverso',(0,8.45,1.70),(5.65,5.8,.72),'corte')
cube('talla','corona',(0,11.5,.1),(4.2,1.45,3.1),'corte',(2,0,0))
for s in [-1,1]:
    cube('talla',f'oreja{s}',(s*3.45,9.4,.1),(1.2,1.85,2.1),'corte',(0,0,s*8))
    cube('talla',f'cuenca{s}',(s*1.65,9.65,-1.81),(2.28,1.68,.52),'hueco')
    cube('talla',f'ojo{s}',(s*1.55,9.64,-2.11),(1.44,.68,.22),'resina')
    cube('talla',f'ceja{s}',(s*1.55,10.48,-1.99),(3.18,1.02,.97),'corte',(0,0,s*12))
    cube('talla',f'pomulo{s}',(s*2.47,8.02,-1.72),(1.50,2.25,1.08),'hocico',(0,0,-s*13))
    cube('talla',f'raiz_colmillo{s}',(s*2.38,7.37,-2.07),(1.04,1.70,.92),'colmillo',(0,0,-s*12))
    cube('talla',f'punta_colmillo{s}',(s*2.07,6.35,-2.24),(.66,.90,.68),'colmillo',(0,0,-s*21))
cube('talla','boca',(0,7.12,-1.94),(3.43,2.48,.78),'hueco')
cube('talla','labio',(0,6,-2.11),(3.62,.72,1.13),'corte',(5,0,0))
cube('talla','nariz',(0,8.75,-2.31),(3.22,1.34,1.38),'hocico')
for s in [-1,1]:
    cube('talla',f'fosa{s}',(s*.85,8.7,-2.95),(.55,.44,.24),'hueco')
cube('talla','liquen_sobre_el_ojo',(-2.35,11.43,-.52),(2.54,.70,2.15),'musgo',(4,0,-10))
cube('talla','brote',(-3.15,10.91,-.95),(1.06,1.01,.87),'musgo',(0,0,-15))
cube('talla','musgo_dorso',(2.1,9.34,1.94),(1.70,2.40,.53),'musgo',(0,0,-18))
cube('nudo','atadura',(-3.04,6.35,-.04),(.59,1.92,.64),'fibra',(0,0,-10))
cube('nudo','hoja',(-3.22,5.32,-.02),(.91,1.23,.65),'musgo',(0,0,-21))
cube('nudo','semilla',(-3.18,4.61,-.06),(.51,.66,.42),'resina')

def animation(name,length,tracks,loop=False):
    channels={}
    for (group,channel),keys in tracks.items():
        animator=channels.setdefault(uid(group),dict(name=group,type='bone',keyframes=[]))
        for t,vec in keys:
            animator['keyframes'].append(dict(uuid=uid(f'{name}/{group}/{channel}/{t}'),channel=channel,
                time=t,interpolation='catmullrom',data_points=[dict(zip('xyz',map(str,vec)))]))
    return dict(uuid=uid('clip/'+name),name=f'animation.{ID}.{name}',length=length,
                loop='loop' if loop else 'once',snapping=30,animators=channels)

zero=(0,0,0)
clips=[
    animation('reposo',2,{('agarre','rotation'):[(0,zero),(.5,(1,.7,-.6)),(1,zero),(1.5,(-1,-.7,.6)),(2,zero)]},True),
    animation('paso_del_dosel',1.2,{('agarre','position'):[(0,zero),(.3,(0,.14,0)),(.6,zero),(.9,(0,.14,0)),(1.2,zero)],
        ('nudo','rotation'):[(0,zero),(.3,(7,0,3)),(.6,zero),(.9,(-7,0,-3)),(1.2,zero)]},True),
    animation('rugido',2.4,{
        ('agarre','position'):[(0,zero),(.27,(-.6,.8,-.3)),(.62,(1.25,3,.1)),(.76,(2.4,3.25,-1.7)),(.90,(1.78,3.52,.5)),(1.18,(1.57,3.22,1.2)),(1.65,(.8,1.96,.7)),(2.12,(.10,.24,.08)),(2.4,zero)],
        ('agarre','rotation'):[(0,zero),(.27,(4,-6,8)),(.62,(-13,15,-13)),(.76,(-20,23,-22)),(.90,(9,6,-10)),(1.18,(7,4,-7)),(1.72,(3,2,-4)),(2.4,zero)],
        ('nudo','rotation'):[(0,zero),(.62,(9,4,12)),(.76,(-18,0,-24)),(.96,(21,0,23)),(1.2,(-12,0,-14)),(1.48,(6,0,6)),(1.84,zero),(2.4,zero)]})]
png=io.BytesIO()
atlas.save(png,format='PNG')
model=dict(meta=dict(format_version='5.0',model_format='bedrock',box_uv=False),name='Tótem del Rugido Primordial · R1',model_identifier=ID,
    resolution=dict(width=128,height=128),visible_box=[3,3,1],elements=parts,groups=groups,outliner=hierarchy,animations=clips,
    textures=[dict(uuid=uid('atlas'),name='Madera petrificada, musgo y marfil',id='0',width=128,height=128,uv_width=128,uv_height=128,
    source='data:image/png;base64,'+base64.b64encode(png.getvalue()).decode(),internal=True)])
(OUT/'totem.bbmodel').write_text(json.dumps(model,separators=(',',':')))
