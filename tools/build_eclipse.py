"""Build the arcade faces, portal plaques and private in-game readout."""
from pathlib import Path
import json, math
from PIL import Image, ImageDraw
ROOT=Path(__file__).resolve().parents[1]/'packs'
B=ROOT/'behavior_packs/WARLAND_BP'
L=ROOT/'behavior_packs/WARLAND_Lobby_BP'
R=ROOT/'resource_packs/WARLAND_UmbralLoading_RP'
G=ROOT/'resource_packs/WARLAND_Lobby_RP'
def load(p):return json.loads(p.read_text('utf8'))
def save(p,data,pretty=False):
    p.parent.mkdir(exist_ok=True,parents=True)
    p.write_text(json.dumps(data,ensure_ascii=False,indent=2 if pretty else None,separators=None if pretty else (',',':'))+'\n',encoding='utf8',newline='\n')
def box(x,y,z,w,h,d,color):
    return dict(origin=[round(v,4) for v in [x,y,z]],size=[w,h,d],uv={f:dict(uv=list(color),uv_size=[16,16]) for f in ['north','south','up','down','east','west']})
def bone(name,cubes,parent='root',**fields):
    return dict(name=name,parent=parent,pivot=[0,0,0],cubes=cubes)|fields
gold=(32,16);black=(0,64);red=(112,16);white=(80,16)
# One physical tile per symbol, scrolling behind the bezel. The hidden
# return stroke is culled above/below the window, including on slow clients.
icons=[
 ('..ddd..','.dbbbd.','dbwwbbd','dbbbbbd','.dbbbd.','..dbd..','...d...'),
 ('.rr.rr.','rhhrhhr','rhhhhhr','rhhhhhr','.rhhhr.','..rhr..','...r...'),
 ('...s...','..sss..','sssssss','.sssss.','..sss..','.ss.ss.','.s...s.'),
 ('..ggg..','..ggg..','ggggggg','ggggggg','ggggggg','...g...','..ggg..'),
 ('...v...','..vpv..','.vpwpv.','vpppppv','.vpppv.','..vpv..','...v...')]
colors=dict(d=(96,32),b=(64,32),w=white,r=red,h=(16,32),s=gold,g=(32,48),v=(80,48),p=(64,48))
def reels(bones,ctrl,scripts):
    import re
    bones[:]=[b for b in bones if not b['name'].startswith(('rodillo','cinta','marco_joyas'))]
    front=[box(-14.6,27.4,-9.35,29.2,11.4,.8,black)]
    for y,h in [(25.62,3.23),(37.39,3.98)]:
        front.extend([box(-14.66,y,-11.9,29.32,h,3.25,(0,16)),box(-14.73,y+(h-.55 if y<30 else 0),-12,29.46,.55,1,gold)])
    for x in [-14.1,-4.7,4.7,14.1]:
        front.append(box(x-.32,28.8,-11.92,.64,8.64,2.5,gold))
    for side in [-1,1]:
        front.append(box(14.9*side-.7,32.52,-12.13,1.4,1.2,1.25,red))
    front.extend([box(16.2,23.2,-3.1,3.2,5.4,5.4,(0,16)),
                  box(18.7,24.68,-1.65,4.5,2.5,2.5,gold),
                  box(20.6,24.14,-2.19,3.6,3.6,3.6,red)])
    bones.append(bone('marco_joyas',front))
    scripts['pre_animation']=[]
    for i,x in enumerate([-9.4,0,9.4]):
        v='v.reel'+str(i)
        query=f"q.property('warland:roll{i}')"
        scripts['pre_animation'].append(f"{v} = {v} ?? {query}; t.gap = math.mod({query} + 5.0 - {v}, 5.0); {v} = (t.gap > 4.999 || t.gap <= q.delta_time * 13.0) ? {query} : math.mod({v} + q.delta_time * 13.0, 5.0);")
        for n,rows in enumerate(icons):
            tiles=[box(x-4.38,28.71,-10.79,8.76,8.82,.88,(96,0))]
            for yi,row in enumerate(rows):
                for run in re.finditer(r'([a-z])\1*',row):
                    width=round(.89*len(run[0]),4)
                    tiles.append(box(x+(run.start()-3.5)*.89,33.12+(2.5-yi)*.89,-11.16,width,.89,.38,colors[run[1]]))
            name=f'cinta{i}_{n}'
            bones.append(bone(name,tiles,pivot=[x,33.12,-10.4]))
            # Two touching flat tiles cross the window, never five tilted faces.
            off=f"(math.mod({7.5+n} - {v}, 5.0) - 2.5)"
            size=f'math.max(0.0, 1.0 - math.abs({off}))'
            visible=f'math.abs({off}) < 1.0 ? 1.0 : 0.0'
            ctrl[name]=dict(position=[0,off+' * 4.41',0],scale=[visible,size,visible])
    scripts['pre_animation'].append("v.lever = v.lever ?? 0.0; v.lever = math.lerp(v.lever,q.property('warland:pull'),math.min(1.0,q.delta_time * 18.0));")
    ctrl['palanca']={'rotation':["v.lever * 65.0",0,0]}
def roulette(bones,ctrl,scripts):
    # Raise the rear of the table. The ball's orbit stays in the tilted plane.
    if not any(b['name']=='atril' for b in bones):
        for b in bones:
            if b['name'] not in ('giro','rueda','bola','mesa'):continue
            b['parent']='atril'
            for v in b['cubes']:
                for key in ['origin','pivot']:
                    if key in v:v[key][1]=round(v[key][1]+7.25,5)
        bones.insert(1,bone('atril',[],pivot=[0,26.25,0],rotation=[38,0,0]))
        supports=[box(-17,14.8,-2.2,34,7,13,(0,16))]
        for side in [-1,1]:
            supports.extend([box(side*13-2.8,14,7,5.6,14,5,(0,16)),box(side*13-2.95,18,6.9,5.9,1,5.2,gold)])
        bones.append(bone('soporte',supports))
    bones[:]=[b for b in bones if b['name']!='rueda']
    byname={b['name']:b for b in bones}
    # Keep the ornament low enough to see the white ball at the rear.
    spindle=byname['giro']['cubes'][-7:]
    if spindle[-1]['origin'][1]>32:
        for cube in spindle:
            for k in ['origin','pivot']:
                if k in cube:cube[k][1]=round(26+(cube[k][1]-26)*.58,5)
            cube['size'][1]=round(cube['size'][1]*.58,5)
    byname['bola']['cubes']=[box(-1.95,27.25,-18.4,3.9,3.9,3.9,white),box(-1.1,31.15,-17.55,2.2,.28,2.2,(96,0))]
    # The existing coloured sectors have increasing X from the near edge.
    scripts['pre_animation']=["t.goal = q.property('warland:stop'); v.ring = v.ring ?? t.goal; t.gap = math.mod(t.goal + 12.0 - v.ring, 12.0); v.ring = (t.gap > 11.999 || t.gap <= q.delta_time * 12.0) ? t.goal : math.mod(v.ring + q.delta_time * 12.0, 12.0);"]
    ctrl['bola']=dict(position=['16.45 * math.sin(v.ring * 30.0)',0,'16.45 * (1.0 - math.cos(v.ring * 30.0))'])
def machines():
    for kind,height,func in [('rodillos',2.52,reels),('ruleta',2.43,roulette)]:
        name='eclipse_'+kind
        m=R/f'models/entity/{name}.geo.json';data=load(m);g=data['minecraft:geometry'][0]
        client=R/f'entity/{name}.entity.json';cl=load(client);scripts=cl['minecraft:client_entity']['description']['scripts']
        ctrl={}
        func(g['bones'],ctrl,scripts)
        save(m,data);save(client,cl)
        save(R/f'animations/{name}.animation.json',{'format_version':'1.8.0','animations':{'animation.warland.'+name:{'loop':True,'bones':ctrl}}})
        path=B/f'entities/{name}.json';bp=load(path)
        bp['minecraft:entity']['components']['minecraft:collision_box']['height']=height
        save(path,bp)
    # The stationary visual actor stays targetable, while the fitted blocks
    # take all physical collisions. Bedrock would lift colliding entities up.
    for kind in ['rodillos','ruleta','memoria','reflejos']:
        path=B/f'entities/eclipse_{kind}.json';bp=load(path)
        bp['minecraft:entity']['components']['minecraft:physics']['has_collision']=False
        save(path,bp)

def solid():
    # Footprint in sixteenths around each cell centre. Only this custom
    # invisible block is removed by an admin, never scenery or vanilla barriers.
    perms=[]
    for kind,(rx,rz) in enumerate([(12,10),(20,17),(16,12),(19,12)]):
        for i in range(9):
            x,z=i%3-1,i//3-1
            left,right=max(-8,-rx-16*x),min(8,rx-16*x)
            near,far=max(-8,-rz-16*z),min(8,rz-16*z)
            shape=dict(origin=[left,0,near],size=[right-left,16,far-near])
            perms.append(dict(condition=f"q.block_state('warland:base') == {kind} && q.block_state('warland:celda') == {i}",components={'minecraft:collision_box':shape}))
    base={'selection_box':False,'destructible_by_mining':False,'destructible_by_explosion':False,'light_dampening':0,
          'geometry':'geometry.warland.eclipse_interior','material_instances':{'*':{'texture':'wl_gruta_lutita','render_method':'alpha_test'}}}
    save(B/'blocks/cuerpo_eclipse.json',{'format_version':'1.26.0','minecraft:block':dict(description=dict(identifier='warland:cuerpo_eclipse',states={'warland:base':list(range(4)),'warland:celda':list(range(9))}),components={'minecraft:'+k:v for k,v in base.items()},permutations=perms)},True)
    save(R/'models/blocks/eclipse_interior.geo.json',{'format_version':'1.12.0','minecraft:geometry':[dict(description=dict(identifier='geometry.warland.eclipse_interior',texture_width=16,texture_height=16),bones=[dict(name='interior',pivot=[0,0,0],cubes=[])])]})


# Five by seven capital glyphs. Each pixel is an opaque texel even at a distance.
font={
'A':'0e11111f111111','B':'1e11111e11111e','C':'0f10101010100f','D':'1e11111111111e',
'E':'1f10101e10101f','F':'1f10101e101010','G':'0e11101711110e','H':'1111111f111111',
'I':'1f04040404041f','J':'0702020202120c','L':'1010101010101f','M':'111b1515111111',
'N':'11191515131111','O':'0e11111111110e','P':'1e11111e101010','R':'1e11111e141211',
'S':'0f10100e01011e','T':'1f040404040404','U':'1111111111110e','V':'11111111110a04',
'Y':'11110a04040404','Z':'1f01020408101f',' ':'00000000000000'}
def letters(draw,text,y,color):
    start=(124-len(text)*6)//2+2
    for i,c in enumerate(text):
        for j,b in enumerate(bytes.fromhex(font[c])):
            for u in range(5):
                if b&(16>>u):draw.point((start+i*6+u,y+j),color)
def signs():
    path=L/'entities/rotulo_portal.json';bp=load(path);actor=bp['minecraft:entity']
    actor['description']['properties']={'warland:lado':dict(type='int',range=[0,3],default=0,client_sync=True)}
    actor['components']['minecraft:nameable']['always_show']=False
    save(path,bp,True)
    path=G/'entity/rotulo_portal.entity.json';rp=load(path);cl=rp['minecraft:client_entity']['description']
    cl['textures']={};cl['render_controllers']=['controller.render.warland.portal_sign']
    for i,(text,color) in enumerate([('TIENDA','#ffca45'),('DEPORTES','#dc92ff'),('MUNDO','#71ffab'),('CASINO','#75eaff')]):
        img=Image.new('RGBA',(128,24),'#141421');draw=ImageDraw.Draw(img)
        draw.rectangle((0,0,127,23),outline='#070711')
        draw.rectangle((1,1,126,22),outline='#846039')
        draw.rectangle((2,2,125,21),outline=color)
        for x in [6,120]:
            draw.polygon([(x,7),(x+4,11),(x,15),(x-4,11)],fill=color)
            draw.rectangle((x-1,10,x+1,12),fill='#fef5d2')
        # A bold 10x14 font, centred; no reliance on installed fonts.
        glyphs=Image.new('RGBA',(64,8),(0,0,0,0))
        g=ImageDraw.Draw(glyphs)
        for j,ch in enumerate(text):
            for a,row in enumerate(bytes.fromhex(font[ch])):
                for col in range(5):
                    if row&(16>>col):g.point((32-3*len(text)+j*6+col,a),'#fff6d9')
        label=glyphs.resize((128,16),Image.Resampling.NEAREST)
        img.alpha_composite(label,(1,5))
        dest=G/f'textures/entity/puerta_{i}.png';img.save(dest)
        cl['textures']['side'+str(i)]='textures/entity/puerta_'+str(i)
    save(path,rp,True)
    rc={'geometry':'Geometry.default','materials':[{'*':'Material.default'}],'arrays':{'textures':{'Array.signs':['Texture.side'+str(i) for i in range(4)]}},'textures':["Array.signs[q.property('warland:lado')]"],'ignore_lighting':True}
    save(G/'render_controllers/rotulo_portal.json',{'format_version':'1.8.0','render_controllers':{'controller.render.warland.portal_sign':rc}},True)
    uv={side:dict(uv=[0,0],uv_size=[128,24]) if side in ('north','south') else dict(uv=[0,0],uv_size=[1,1]) for side in ['north','south','east','west','up','down']}
    desc=dict(identifier='geometry.warland.rotulo_portal',texture_width=128,texture_height=24,visible_bounds_width=13,visible_bounds_height=4,visible_bounds_offset=[0,1,0])
    save(G/'models/entity/rotulo_portal.geo.json',{'format_version':'1.12.0','minecraft:geometry':[dict(description=desc,bones=[dict(name='tablero',pivot=[0,0,0],cubes=[dict(origin=[-84,0,-2],size=[168,31.5,4],uv=uv)])])]},True)

def hud():
    path=R/'ui/hud_screen.json';ui=load(path);arr=ui['root_panel']['modifications'][0]['value']
    arr[:]=[obj for obj in arr if not next(iter(obj)).startswith('wl_sala_')]
    anchor=dict(anchor_from='top_middle',anchor_to='top_middle')
    for i,(name,col) in enumerate([('Tres joyas','#ffcb59'),('Ruleta de doce luces','#f77a76'),('Suerte de nácar','#c7a0ff'),('Pulso de oro','#66f4cb'),('Observatorio del Eclipse','#78deff')]):
        key='WL_SALA'+str(i)+'|'
        pic=Image.new('RGBA',(180,34));draw=ImageDraw.Draw(pic)
        draw.rectangle((2,0,177,33),fill='#111322ee');draw.rectangle((0,2,179,31),fill='#111322ee')
        draw.line((3,0,176,0),fill=col);draw.line((3,33,176,33),fill='#614c35')
        draw.rectangle((3,3,29,30),fill='#29243a',outline='#665139')
        if i==0:
            for x in [6,13,20]:
                draw.rectangle((x,12,x+5,21),fill='#fff1c9')
                draw.polygon([(x+2,13),(x+4,16),(x+2,19),(x,16)],fill='#158fa5')
            draw.rectangle((8,8,23,10),fill=col);draw.rectangle((8,23,23,25),fill=col)
        if i==1:
            for n in range(12):
                draw.pieslice((6,6,26,26),n*30-90,n*30-60,fill='#18b882' if n==0 else '#cc454f' if n%2 else '#110f22')
            draw.ellipse((6,6,26,26),outline='#ffcc81');draw.rectangle((15,15,17,17),fill='#ffdb68');draw.rectangle((17,9,19,11),fill='white')
        if i==2:
            draw.polygon([(7,15),(11,9),(21,9),(25,15),(16,25)],fill=col)
            draw.polygon([(11,15),(16,9),(21,15),(16,25)],fill='#734ebc');draw.line((8,15,24,15),fill='white')
        if i==3:
            draw.line([(6,17),(11,17),(14,10),(18,23),(21,17),(26,17)],fill=col,width=2)
        if i==4:
            draw.ellipse((7,7,25,25),fill='#ffdc96');draw.ellipse((11,5,26,22),fill='#29243a');draw.rectangle((20,13,22,15),fill=col)
        output=R/f'textures/ui/eclipse/juego{i}.png';output.parent.mkdir(parents=True,exist_ok=True);pic.save(output)
        bind={'binding_name':'#hud_title_text_string'}
        def view(expr,target='#visible'):return dict(binding_type='view',source_property_name=expr,target_property_name=target)
        text=dict(type='label',anchor_from='top_left',anchor_to='top_left',size=[144,11],layer=64,localize=False,shadow=True,text_alignment='left',font_type='default')
        panel=dict(type='panel',**anchor,offset=[0,23],size=[180,34],layer=60,bindings=[bind,view(f"(not ((#hud_title_text_string - '{key}') = #hud_title_text_string))")],controls=[
            {'back':dict(type='image',texture='textures/ui/eclipse/juego'+str(i),size=[180,34],bilinear=False,layer=61)},
            {'name':dict(**text,text='§6'+name,offset=[34,5])},
            {'state':dict(**text,text='#text',offset=[34,19],bindings=[bind,view(f"(#hud_title_text_string - '{key}')",'#text')])}])
        arr.append({'wl_sala_'+str(i):panel})
    path.write_text(json.dumps(ui,ensure_ascii=False,indent=2)+'\n',encoding='utf8',newline='\r\n')
if __name__=='__main__':
    from eclipse_geometry import seal_cabinets
    machines();seal_cabinets(R/'models/entity');solid();signs();hud()
