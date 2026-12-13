"""Autoría R1: atlas original y operaciones para Blockbench MCP. No escribe packs.

16 unidades = un bloque; UV a un texel por unidad, sin suavizado.
Los modelos son una propuesta de estudio, no la estructura de producción.
"""
from pathlib import Path
from PIL import Image, ImageDraw
import base64, io, json, math, random

ROOT = Path(__file__).resolve().parent
random.seed(3126)
atlas = Image.new('RGBA', (512, 512), (0,0,0,0))
tiles = {}

def tile(name, base, kind='noise'):
    n=len(tiles); u,v=(n%8)*64,(n//8)*64; tiles[name]=(u,v)
    im=Image.new('RGBA',(64,64),base); p=im.load(); base=im.getpixel((0,0))
    for y in range(64):
        for x in range(64):
            # Sparse pixel clusters, no gradients / high-frequency photo noise.
            r=random.Random((x//2)*713+(y//2)*117+n*837)
            d=r.choice([-7,-3,0,0,0,3,6])
            if kind=='wood':
                d += (-13 if x%8 in (0,7) else 0) + (5 if x%8==1 else 0)
                if (y+x//8*3)%13==0: d-=5
            elif kind=='stone':
                if y%8==0 or (x+(y//8%2)*8)%16==0: d=-18
                elif y%8==1: d+=8
            elif kind=='canvas':
                d=r.choice([-3,0,0,2]); d+=-7 if y%16==15 else 0
            elif kind=='metal':
                d//=2; d+=8 if y%16==0 else 0
            p[x,y]=tuple(max(0,min(255,c+d)) for c in base[:3])+(255,)
    atlas.paste(im,(u,v))
    return ImageDraw.Draw(atlas),u,v

for args in [
 ('wood','#6a472f','wood'),('wood_light','#926941','wood'),('wood_dark','#41342a','wood'),
 ('canvas','#cabd9e','canvas'),('canvas_dark','#6d6964','canvas'),('teal_cloth','#196d67','canvas'),
 ('violet_cloth','#51356f','canvas'),('steel','#676b70','metal'),('dark_steel','#333541','metal'),
 ('stone','#666b70','stone'),('blackstone','#33323c','stone'),('leather','#74452c','noise'),
 ('leather_dark','#402c24','noise'),('skin','#a87e60','noise'),('hair','#3b2e24','noise'),
 ('trousers','#394844','canvas'),('boots','#3d3834','noise'),('teal','#24b4a6','metal'),
 ('violet','#8e51c8','metal'),('glow_teal','#9cfae3','noise'),('glow_violet','#d7a0ff','noise'),
 ('soil','#776147','noise'),('grass','#657947','noise'),('rope','#a28c61','wood'),
 ('coal','#242733','noise'),('wheel','#939489','stone'),('bronze','#bb9250','metal')]: tile(*args)

# Small original face/apron patterns; eyes/nose are intentionally villager-like.
d,u,v=tile('face','#ac8163')
d.rectangle((u,v,u+7,v+1),fill='#493529')
d.rectangle((u,v+3,u+7,v+3),fill='#463125')
for x in (1,5):
    d.rectangle((u+x,v+4,u+x+1,v+4),fill='#d6c9b8')
    d.point((u+x+1,v+4),fill='#8864a7')
d.line((u+2,v+8,u+5,v+8),fill='#745139')
d,u,v=tile('apron','#74452c')
d.line((u,v,u,v+17),fill='#ab7847'); d.line((u+7,v,u+7,v+17),fill='#a16c40')
d.rectangle((u+2,v+5,u+5,v+8),fill='#533526'); d.line((u+2,v+5,u+5,v+5),fill='#bd8450')
d.rectangle((u,v+10,u+7,v+11),fill='#342922')
d.rectangle((u+3,v+10,u+4,v+11),fill='#a0a1a1')
for x,y in [(2,14),(5,15),(4,3)]: d.rectangle((u+x,v+y,u+x+1,v+y),fill='#875431')
d,u,v=tile('barrel_top','#7b5637','wood')
d.rectangle((u,v,u+13,v+13),outline='#392c24',width=2)
d.rectangle((u+9,v+4,u+11,v+6),fill='#342a23')
# Crossed, pixel-cut soul fire cards; the transparent area is real atlas alpha.
n=len(tiles); u,v=(n%8)*64,(n//8)*64; tiles['flame']=(u,v)
flame=Image.new('RGBA',(64,64),(0,0,0,0)); fd=ImageDraw.Draw(flame)
heights=[3,6,11,17,12,7,9,15,20,16,8,7,13,17,9,4]
for x,h in enumerate(heights):
    fd.line((x,20-h,x,19),fill='#209c9c')
    if h>4:fd.line((x,22-h,x,19),fill='#4bdeca')
    if h>6:fd.line((x,25-h,x,19),fill='#b9ffe5')
atlas.paste(flame,(u,v))
atlas.save(ROOT/'herrero_atlas.png')
data='data:image/png;base64,'+base64.b64encode((ROOT/'herrero_atlas.png').read_bytes()).decode()

class Model:
    def __init__(self,name):
        self.ops=[dict(op='set_model_properties',model_identifier='warland_venue.'+name),
                  dict(op='add_texture',name='herrero_atlas',source=data,width=512,height=512)]
        self.offset=[0,0,0]; self.prefix=''; self.count=0
    def xyz(self,p): return [round(a+b,6) for a,b in zip(p,self.offset)]
    def group(self,name,origin=(0,0,0),parent=None,rot=(0,0,0)):
        op=dict(op='add_group',name=self.prefix+name,origin=self.xyz(origin),rotation=list(rot))
        if parent:op['parent']=self.prefix+parent
        self.ops.append(op)
    def cube(self,name,a,b,mat,parent=None,rot=None,pivot=None,face=None):
        self.count+=1; dx,dy,dz=[b[i]-a[i] for i in range(3)]
        faces={}
        for f,w,h in [('north',dx,dy),('south',dx,dy),('east',dz,dy),('west',dz,dy),('up',dx,dz),('down',dx,dz)]:
            m=face.get(f,mat) if face else mat; u,v=tiles[m]
            faces[f]=dict(uv=[u,v,u+min(64,w),v+min(64,h)],texture='herrero_atlas')
        op=dict(op='add_cube',name=self.prefix+name,from_=self.xyz(a),to=self.xyz(b),box_uv=False,faces=faces)
        op['from']=op.pop('from_')
        if parent:op['parent']=self.prefix+parent
        if rot:op['rotation']=list(rot); op['origin']=self.xyz(pivot or a)
        self.ops.append(op)
    def key(self,clip,bone,channel,t,value):
        self.ops.append(dict(op='set_keyframe',animation=clip,bone=self.prefix+bone,channel=channel,time=t,value=value,interpolation='catmullrom'))
    def save(self,name): (ROOT/(name+'.ops.json')).write_text(json.dumps(self.ops,ensure_ascii=False)+'\n')

def npc(m,offset=(0,0,0),prefix=''):
    m.offset=list(offset); m.prefix=prefix
    m.group('herrero')
    for side,x in [('derecha',-4),('izquierda',0)]:
        m.group('pierna_'+side,(x+2,12,0),'herrero')
        m.cube('pantalon_'+side,(x,3,-2),(x+4,12,2),'trousers','pierna_'+side)
        m.cube('bota_'+side,(x-.1,0,-3),(x+4.1,4,2.2),'boots','pierna_'+side)
        m.cube('borde_bota_'+side,(x-.15,3.2,-3.1),(x+4.15,4,-2.8),'leather_dark','pierna_'+side)
    m.group('torso',(0,12,0),'herrero')
    m.cube('camisa',(-4,12,-3),(4,24,3),'violet_cloth','torso')
    m.cube('mandil',(-4.05,7,-3.45),(4.05,23,-3.05),'leather','torso',face={'north':'apron'})
    m.cube('cinturon',(-4.1,12,-3.5),(4.1,13.5,3.15),'leather_dark','torso')
    m.cube('hebilla',(-1,12,-3.8),(1,13.6,-3.5),'steel','torso')
    for x in [-3,2]:m.cube('tirante_'+str(x),(x,21,-3.6),(x+1,24,-3.3),'leather','torso')
    m.cube('broche_luz',(-3,22.5,-3.8),(-2,23.5,-3.55),'teal','torso')
    m.cube('broche_sombra',(2,22.5,-3.8),(3,23.5,-3.55),'violet','torso')
    m.group('cabeza',(0,24,0),'torso')
    m.cube('cabeza_base',(-4,24,-4),(4,34,4),'skin','cabeza',face={'north':'face','south':'hair'})
    m.cube('cabello',(-4.15,32,-4.1),(4.15,34.2,4.1),'hair','cabeza')
    m.cube('nariz',(-1,25,-6),(1,29,-4),'skin','cabeza')
    m.cube('patilla_d',(-4.2,26,-3),(-3.95,32,3.5),'hair','cabeza')
    m.cube('patilla_i',(3.95,26,-3),(4.2,32,3.5),'hair','cabeza')
    for side,x,cloth in [('derecho',4,'teal_cloth'),('izquierdo',-8,'violet_cloth')]:
        m.group('brazo_'+side,(x+2,23,0),'torso')
        m.cube('manga_'+side,(x,19,-2),(x+4,24,2),cloth,'brazo_'+side)
        m.cube('brazo_piel_'+side,(x,12,-2),(x+4,19,2),'skin','brazo_'+side)
        m.cube('muneca_'+side,(x-.1,13.5,-2.1),(x+4.1,15,2.1),'leather_dark','brazo_'+side)
        if side=='derecho':m.cube('hombrera',(x-.2,22,-2.2),(x+4.2,24.4,2.2),'steel','brazo_'+side)
    m.group('martillo_mano',(6,14,0),'brazo_derecho')
    m.cube('mango_mano',(5.5,5,-.6),(6.5,15,.6),'wood','martillo_mano')
    m.cube('cabezal_mano',(3.5,4,-2.2),(8.5,7.5,2.2),'steel','martillo_mano')
    m.cube('canto_mano',(3.2,4.2,-2.4),(4,7.3,2.4),'dark_steel','martillo_mano')
    m.group('martillo_espalda',(0,20,3.8),'torso',rot=(0,0,-36))
    m.cube('mango_espalda',(-.55,10,3.7),(.55,27,4.8),'wood','martillo_espalda')
    m.cube('cabezal_espalda',(-4.5,25,3.1),(4.5,29,5.4),'steel','martillo_espalda')
    m.cube('canto_espalda',(-4.8,25.2,2.9),(-3.7,28.8,5.6),'dark_steel','martillo_espalda')
    m.cube('correa_espalda',(-.5,12,3.2),(.5,24,3.7),'leather_dark','torso',rot=(0,0,34),pivot=(0,19,3.2))
    idle='animation.warland_venue.herrero.estudio_reposo'
    work='animation.warland_venue.herrero.estudio_forja'
    m.ops.append(dict(op='add_animation',name=idle,length=2,loop='loop',snapping=20))
    m.key(idle,'martillo_mano','scale',0,[0,0,0])
    m.ops.append(dict(op='add_animation',name=work,length=1.6,loop='loop',snapping=30))
    m.key(work,'martillo_espalda','scale',0,[0,0,0])
    for t,ang in [(0,67),(.32,85),(.65,135),(.79,135),(.95,67),(1.02,67),(1.16,75),(1.6,67)]:
        m.key(work,'brazo_derecho','rotation',t,[ang,0,0])
    for t,ang in [(0,9),(.65,0),(.95,12),(1.6,9)]:m.key(work,'cabeza','rotation',t,[ang,0,0])
    m.offset=[0,0,0]; m.prefix=''

character=Model('nomad_blacksmith_estudio'); npc(character); character.save('herrero')
camp=Model('nomad_camp_estudio'); c=camp.cube; g=camp.group
g('campamento')
# Exactly 7 x 7 study ground, not a foundation intended for the actual world.
g('suelo_estudio',parent='campamento')
for x in range(-3,4):
    for z in range(-3,4):
        mat='soil' if (abs(x)<=1 and z<1) or (x>=1 and z>=0) else 'grass'
        c(f'suelo_{x}_{z}',(x*16-8,-3,z*16-8),(x*16+8,0,z*16+8),mat,'suelo_estudio',face={'north':'soil','south':'soil','east':'soil','west':'soil'})
g('carpa',parent='campamento')
for x in (-46,2):
    for z in (4,47): c(f'poste_{x}_{z}',(x-1,0,z-1),(x+1,15,z+1),'wood','carpa')
for z in (3,48):c(f'mastil_{z}',(-23,0,z-1),(-21,43,z+1),'wood_dark','carpa')
c('cumbrera',(-23,42,0),(-21,44,52),'wood','carpa')
# 28 horizontal x 30 vertical; slope panel rotates around its outer eave.
length=math.hypot(28,30); slope=math.degrees(math.atan2(30,28))
for side,origin,ang in [('izquierda',(-50,12,0),slope),('derecha',(-22,42,0),-slope)]:
    x,y,z=origin
    g('techo_'+side,origin,'carpa',rot=(0,0,ang))
    c('lona_'+side,(x,y,z),(x+length,y+.7,52),'canvas','techo_'+side)
    for zz in (0,17,34,50):
        c(f'costura_{side}_{zz}',(x,y+.7,zz),(x+length,y+1,zz+1),'canvas_dark','techo_'+side)
    c('cenefa_'+side,(x,y+1,1),(x+3,y+1.3,51),'teal_cloth' if side=='izquierda' else 'violet_cloth','techo_'+side)
    for k in (11,27):c(f'parche_{side}_{k}',(x+k,y+.71,21),(x+k+5,y+.9,27),'canvas_dark','techo_'+side)
# Back wall and opened front curtains, block-stepped gable follows the roof.
for row in range(14):
    y=row*3; half=28 if y<12 else max(.3,28-(y+3-12)*28/30)
    c(f'pared_trasera_{row}',(-22-half,y,47),(-22+half,y+3,47.6),'canvas','carpa')
for side,a,b in [('izq',-48,-30),('der',-14,4)]:
    c('cortina_'+side,(a,0,3.2),(b,13,3.9),'canvas','carpa')
    c('amarre_'+side,(a+1,8,2.9),(b-1,9,3.2),'leather_dark','carpa')
# A clear 16-unit doorway between curtains; no carpet/pillars underneath NPC.
g('forja',parent='campamento')
c('base_forja',(23,0,14),(51,13,44),'stone','forja')
c('borde_crisol',(26,13,15),(49,15,33),'dark_steel','forja')
c('carbon',(28,14,17),(47,15.4,31),'coal','forja')
c('boca_horno',(27,3,13.7),(43,11,14),'dark_steel','forja')
c('hueco_horno',(29,4,13.5),(41,9,13.8),'coal','forja')
c('brasa_horno',(30,4.3,13.3),(40,5,13.6),'teal','forja')
c('chimenea',(32,13,35),(48,37,46),'blackstone','forja')
c('remate_chimenea',(30,35,33),(50,39,48),'dark_steel','forja')
c('abertura_chimenea',(34,39,37),(46,39.3,44),'coal','forja')
# Crossed pixel cards: study flame, not a functioning furnace or particle system.
g('fuego_estudio',(37,15,24),parent='forja')
for i,angle in enumerate((45,-45)):
    c(f'llama_{i}',(29,15,24),(45,35,24),'flame','fuego_estudio',rot=(0,angle,0),pivot=(37,15,24))
g('yunque',parent='campamento')
c('base_yunque',(7,0,-24),(25,3,-12),'dark_steel','yunque')
c('pie_yunque',(10,3,-22),(22,5,-14),'steel','yunque')
c('cuello_yunque',(12,5,-21),(20,10,-15),'dark_steel','yunque')
c('mesa_yunque',(6,10,-23),(27,13,-13),'steel','yunque')
c('cuerno_yunque',(27,10.5,-21),(33,12.5,-15),'dark_steel','yunque')
# Inlays are geometric trim, not invented runes/lore or additional craftable items.
for x,mat in [(11,'teal'),(19,'violet')]:
    c('incrustacion_'+mat,(x,10.6,-23.2),(x+2,11.5,-23),'%s'%mat,'yunque')
c('pieza_trabajo',(13,13,-20),(20,13.7,-16),'teal','yunque')
g('mesa',parent='campamento')
c('tablero',(-47,12,-23),(-17,14,-11),'wood_light','mesa')
for x in (-45,-21):
    for z in (-21,-14):c(f'pata_{x}_{z}',(x,0,z),(x+2,12,z+2),'wood_dark','mesa')
for i,(x,mat) in enumerate([(-41,'teal'),(-32,'violet')]):
    c(f'lingote_decorativo_{i}',(x,14,-19),(x+6,15.3,-16),mat,'mesa')
c('herramienta_mango',(-25,14,-20),(-24,14.8,-13),'wood_dark','mesa')
c('herramienta_cabeza',(-27,14,-21),(-22,15.5,-18),'steel','mesa')
g('barriles',parent='campamento')
for i,(x,z) in enumerate([(-44,-40),(-45,19)]):
    c(f'barril_{i}',(x-6,0,z-6),(x+6,14,z+6),'wood','barriles',face={'up':'barrel_top'})
    for y in (2,10):c(f'aro_{i}_{y}',(x-6.2,y,z-6.2),(x+6.2,y+1.5,z+6.2),'dark_steel','barriles')
g('afiladora',parent='campamento')
for x in (39,47):c('soporte_rueda_'+str(x),(x,0,-36),(x+2,12,-29),'wood','afiladora')
c('eje',(39,10,-33),(49,11,-32),'steel','afiladora')
c('rueda',(41,7,-37),(47,15,-28),'wheel','afiladora')
c('rueda_centro',(40.8,10,-34),(47.2,12,-31),'dark_steel','afiladora')
npc(camp,(10,0,-3),'npc_')
g('chispas_estudio',origin=(16,14,-18),parent='campamento')
for i,(x,y,z) in enumerate([(11,18,-17),(20,20,-19),(15,23,-15),(23,17,-22),(10,21,-23),(18,24,-21)]):
    c('chispa_'+str(i),(x,y,z),(x+.6,y+.6,z+.6),'glow_teal' if i%2 else 'glow_violet','chispas_estudio')
work='animation.warland_venue.herrero.estudio_forja'
for t,s in [(0,0),(.93,0),(.96,1),(1.18,.7),(1.36,0),(1.6,0)]:camp.key(work,'chispas_estudio','scale',t,[s,s,s])
for t,y in [(0,0),(.95,0),(1.36,4),(1.6,0)]:camp.key(work,'chispas_estudio','position',t,[0,y,0])
for t,s in [(0,1),(.4,.92),(.8,1.08),(1.2,.97),(1.6,1)]:camp.key(work,'fuego_estudio','scale',t,[1,s,1])
camp.save('campamento')
(ROOT/'materiales.json').write_text(json.dumps(dict(resolution=[512,512],pixels_per_block=16,tiles=tiles,seed=3126),indent=2)+'\n')
print(json.dumps(dict(npc_cubes=character.count,camp_cubes=camp.count,materials=len(tiles))))
