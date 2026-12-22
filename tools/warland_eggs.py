"""Build the Creative spawn egg catalog from original pixel glyphs. Run from project root."""
from pathlib import Path
from PIL import Image,ImageDraw
import json,sys,hashlib
ROOT=Path(__file__).resolve().parents[1]
packs=ROOT/'packs'
# Each glyph is half a mask, from the outside to the centre. 0 shadow 1 base 2 mid 3 light 4 accent 5 gleam.
art={}
def add(id,title,en,base,accent,glyph):
    art[id]=(title,en,base,accent,glyph.split('/'))
creep='..2222/.23333/.30002/.30002/.32200/.32000/.30000/.30020/..2022'
add('ender_creeper','Creeper Ender','Ender Creeper','392568','d77bff',creep.replace('30002','34442'))
add('magma_creeper','Creeper Magma','Magma Creeper','b52a0f','ffda49',creep.replace('23333','23432').replace('30002','30442'))
add('ghost_creeper','Creeper Fantasma','Ghost Creeper','9db7ce','cfffff',creep.replace('23333','25553').replace('..2022','..2.23'))
add('mummy_creeper','Creeper Momia','Mummy Creeper','af8043','f8efac',creep.replace('23333','24444').replace('32200','34400').replace('32002','34004'))
add('sculk_creeper','Creeper Sculk','Sculk Creeper','05465a','36ffd6','4...../34.222/.43333/.30002/.30402/.32200/.32000/.42002/..2022')
add('skeleton_creeper','Creeper Esqueleto','Skeleton Creeper','757681','ffffea',creep.replace('23333','24444').replace('30002','40002').replace('..2022','..4044'))
add('thermal_creeper_prototype','Creeper térmico','Thermal Creeper','442222','ff531c','.4..4./..2222/.33222/.24042/.02440/.12200/.12000/.42001/..2022')
add('impostor','Impostor','Impostor','128691','ad6c49','..0000/.00000/.04444/.45244/.44411/.40444/.40000/..2444/.32222')
add('rastreador_prototype','Cucaracha Umbral','Umbral Roach','79342b','ff9e45','3...../.22.../...200/2.0232/.02241/202210/.02311/.20121/.2..01')
add('palpador_prototype','Palpador','Feelers','134d65','6affeb','.4..4./.24.24/..2221/4..021/.40010/..0211/..0230/.02123/.2..22')
add('apagavelas_prototype','Espectro','Specter','58609d','b5faff','...333/..3222/.32000/.30044/.30000/.22002/.12333/.12.12/..1..1')
add('garganta_abierta_prototype','Aullador','Howler','354260','ff5444','..2333/.22020/.20420/.22202/.20353/.24000/.24000/.20353/..2222')
add('shadow_boss_prototype','Sombra','Shadow','391459','fa78ff','..1111/.11000/.10000/.10440/.00440/.00000/.10001/..1011/.11..1')
add('coloso_pasivo','Titán','Titan','3e2831','ff3532','1....2/12..23/122231/.12000/..2440/.11000/.23112/123222/1.1121')
add('candil','Candil','Lantern','914620','ffbc2c','....33/..3322/.23223/222322/444554/.00000/..0440/.11011/.21.22')
add('cascajo','Cascajo','Rubble','604581','db9cff','....44/..3332/.32222/232112/220044/221000/.12212/21.121/1...21')
add('pescador','Pescador','Angler','6a392c','ffb84a','....44/.....3/22...1/.22222/..1000/..0400/.21033/2.1000/1..122')
add('mordebrote','Mordebrote','Bud Biter','ae273a','acca39','4..33./24.322/.42232/.22004/.03555/.41100/.02255/..3222/.44144')
add('regente','Regente de Nácar','Mother of Pearl','844cb5','ffe18b','3...2./23.4.2/223.12/232204/343204/232214/.33212/.21.21/..2..1')
add('sierpe','Sierpe de Nácar','Pearl Serpent','7a2d75','ff72cd','4..4../.4.2.2/..2223/.23322/..1440/..1000/.02233/.10222/..1100')
add('voltaica','Voltaica','Voltaic','1077b0','49ffff','....44/..4432/.43332/444544/.01222/..0440/..0211/.4.21./4..4.2')
add('astado','El Astado','Antlered One','8b4424','ffd356','4..4../34.3../.444.2/..3422/2..321/.22044/..2200/...320/....21')
add('quebramareas','Quebramareas','Tidebreaker','154398','46eeff','2....4/32..43/.42.32/..3242/.22442/32.040/4.1220/.42123/.2..34')
add('fundidor','El Fundidor','The Smelter','63332f','ff871c','..4..4/.34442/.32022/..2201/.20444/.20404/..2000/.03242/23.212')
add('geode_colossus','Coloso de Geoda','Geode Colossus','276448','91f279','....4./.4.344/.23443/222232/.21100/..0405/..2225/...231/...210')
add('astral_centipede','Ciempiés Astral','Astral Centipede','773356','ffad53','4...../.4.222/..2332/402441/.21202/.42021/.02301/44.222/...402')
add('coastal_crab','Crustáceo costero','Coastal Crab','067886','8cfff7','...2../32.4../23.2.4/222.00/.2.333/..2224/.21310/2.1122/.2.1..')
add('golden_owl','Búho Áureo del Páramo','Golden Owl','b06a1f','ffeb65','3...../243..3/.24432/.40043/.40540/.40044/..3440/..2332/...212')
add('gorilla','Gorila de la selva','Jungle Gorilla','354935','debb82','...222/..2221/.22111/..1233/.21004/.14444/.14400/..1444/...100')
add('rift_archer','Tirador umbrío','Rift Archer','3a3c84','9de9ff','....44/...443/..2322/.32000/.30444/.12000/...300/..1233/.44.21')
add('rift_brute','Bruto de obsidiana','Obsidian Brute','602978','f88eff','3...../23.222/232332/.22000/.00440/..2000/332244/242222/1.2112')
add('rift_herald','Heraldo del Eclipse','Eclipse Herald','493071','fbcc55','4....4/.4.4.4/.44444/..2200/.02444/..2101/.42020/432221/..1324')
add('rift_invoker','Invocador menor','Rift Invoker','1f7474','9cfff4','.....4/..2204/.22040/.21000/..1440/.22000/.21212/.04221/..4144')
add('rift_ravager','Devastador de obsidiana','Obsidian Ravager','282d51','c781fa','4....2/44..23/.42222/.02300/.22044/.22120/2.2002/..0330/...122')
add('rift_stalker','Acechador umbrío','Rift Stalker','76224a','ff6588','....33/...322/..3201/.21000/.21044/2.2100/1..110/.22122/.21221')
add('cajero','Cajero de Warcoins','Warcoin ATM','197163','ffcb42','..3333/.32000/.21444/.24554/.24544/.21444/.22000/.23033/..1111')
add('claw_machine','Máquina de peluches','Claw Machine','aa2b44','f8d376','..4444/.42323/.20004/.20133/.20200/.20400/.20040/.24444/.22112')
for suffix,title,en,b,c in [('', 'Neutro','Neutral','87634e','f2d16c'),('_blue','Azul','Blue','2552ad','82ceff'),('_red','Rojo','Red','b52134','ff8874')]:
 add('test_dummy'+suffix,'Muñeco de práctica · '+title,en+' Dummy',b,c,'....44/..4444/.44333/.43244/443422/443422/.43244/.44333/..4444')
add('peluche_gato','Peluche de gato','Cat Plush','8b613c','ffba82','.3..../.23.../.24322/.22332/.20022/332244/.22322/..4444/....12')
add('peluche_perro','Peluche de perro','Dog Plush','965432','f9dbab','..2222/.21222/211233/210522/110244/.02400/..2444/...233/...441')
add('peluche_caballo','Peluche de caballo','Horse Plush','72443b','eed5b8','..2..0/..24.0/..2204/..0204/..2024/..2234/...444/...404/...222')
add('peluche_rata','Peluche de rata','Rat Plush','786679','ffafbf','.222../.2422./.24422/..2233/..0022/.32334/33.244/....21/.....4')
add('peluche_conejo','Peluche de conejo','Bunny Plush','a47b8c','ffeae3','..44../..43../..43../..4422/.44444/.40044/.44442/..4444/...111')
add('peluche_hamster','Peluche de hámster','Hamster Plush','b57033','fffacc','..22../.24422/.23233/.22002/.24444/244444/244334/.24444/..1111')

add('sapo_voltio','Sapo Voltio','Volt Toad','2f4f3a','7dffef','..444./.45342/.40242/.22223/233333/200000/.14444/..4554/...44.')
add('trepabasalto','Trepabasalto','Basalt Creeper','26262e','6ff3ff','4...32/34.322/.32224/..2402/...323/.33.12/332.44/4.3.22/....11')
add('zancuda','Zancuda de las Pozas','Pool Stilt','3a3446','ffb84d','....33/...304/...224/3...14/43..12/.43432/..1433/...1.2/...4.4')
add('colmillo','Colmillo Falso','False Fang','1d1b22','6ff3ff','.4..../..4.23/...422/..2232/.24402/..2121/..4..1/..54../...4..')

def rgb(s):return tuple(bytes.fromhex(s))
def mix(a,b,t):return tuple(round(i*(1-t)+j*t) for i,j in zip(a,b))
def draw(key):
 title,en,b,c,g=art[key];base=rgb(b);accent=rgb(c)
 ink=(14,13,26);white=(255,251,231)
 im=Image.new('RGBA',(32,32));D=ImageDraw.Draw(im)
 def rect(x,y,w,h,col):D.rectangle((x,y,x+w-1,y+h-1),fill=col)
 edge=[4,6,7,8,9,10,11,11,12,12,13,13,13,14,14,14,14,14,14,14,14,13,13,12,12,11,10,9,7,5]
 for y,r in enumerate(edge):
  rect(16-r,y+1,r*2,1,ink)
 for y,r in enumerate(edge[1:-1],2):
  r=min(r-1,edge[y-2],edge[y])
  for x in range(16-r,16+r):
   level=(x-16)*.6+(y-15)*.75
   col=mix(base,ink,.6 if level>=12 else .3) if level>=6 else mix(base,white,.48 if level< -10 else .21 if level< -5 else 0)
   rect(x,y,1,1,col)
 for x,y,w,h in [(10,5,4,3),(19,6,3,2),(5,15,2,3),(24,20,3,2),(9,24,3,3),(15,26,5,2),(22,10,3,3)]:
  rect(x,y,w,h,mix(accent,base,.18 if y<15 else .49))
 rect(11,4,3,2,white);rect(8,7,2,2,white);rect(20,24,2,1,mix(accent,white,.35))
 palette=[ink,mix(base,ink,.54),base,mix(base,white,.42),accent,white]
 assert len(g)==9 and all(len(row)==6 for row in g),key
 pixels=[(4+2*x,8+y*2,palette[int(m)]) for y,row in enumerate(g) for x,m in enumerate(row+row[::-1]) if m!='.']
 for x,y,col in pixels:rect(x-1,y-1,4,5,ink)
 for x,y,col in pixels:rect(x,y,2,2,col)
 return im

def read(p):return json.loads(p.read_text(encoding='utf-8-sig'))
def save(p,obj):
 raw=(json.dumps(obj,ensure_ascii=False,indent=2)+'\n').encode()
 if not p.exists() or raw!=p.read_bytes():p.write_bytes(raw)
def apply():
 bp={};rp={};index={}
 for kind,dir,tag,by in [('behavior_packs','entities','minecraft:entity',bp),('resource_packs','entity','minecraft:client_entity',rp)]:
  for p in sorted((packs/kind).glob('*/'+dir+'/**/*.json')):
   doc=read(p)
   if tag not in doc:continue
   desc=doc[tag]['description'];ident=desc['identifier']
   if ident.startswith('minecraft:'):continue
   if desc.get('is_spawnable'):assert ident.split(':')[1] in art,ident
   if ident.split(':')[1] in art:by[ident]=(p,doc,desc)
 assert len(bp)==len(art)==len(rp) and bp.keys()==rp.keys()
 langs={};atlases={}
 for ident in sorted(bp):
  k=ident.split(':')[1];name,en,*_=art[k];id='wl_egg_'+k
  b,bdata,bd=bp[ident];r,rdata,rd=rp[ident];folder=r.relative_to(packs/'resource_packs').parts[0];owner=packs/'resource_packs'/folder
  assert bd['is_summonable']
  if not bd.get('is_spawnable'):
   bd['is_spawnable']=True;save(b,bdata)
  rd['spawn_egg']={'texture':id,'texture_index':0};save(r,rdata)
  tex='textures/items/warland_eggs/'+k;target=owner/(tex+'.png')
  target.parent.mkdir(parents=True,exist_ok=True);im=draw(k);im.save(target)
  atlas=owner/'textures/item_texture.json'
  if atlas not in atlases:atlases[atlas]=read(atlas) if atlas.exists() else dict(resource_pack_name=folder.lower(),texture_name='atlas.items',texture_data={})
  atlases[atlas]['texture_data'][id]={'textures':tex}
  for loc in ['es_ES','es_MX','en_US']:
   language=owner/'texts'/(loc+'.lang')
   table=langs.setdefault(language,{})
   egg='item.spawn_egg.entity.'+ident+'.name'
   value='Spawn '+en if loc=='en_US' else 'Generar '+name
   table[egg]=value
   for f in (packs/'resource_packs').glob('*/texts/'+loc+'.lang'):
    if (egg+'=') in f.read_text(encoding='utf-8-sig'):langs.setdefault(f,{})[egg]=value
   display='entity.'+ident+'.name'
   if not any((display+'=') in f.read_text(encoding='utf-8-sig') for f in (packs/'resource_packs').glob('*/texts/'+loc+'.lang')):table[display]=en if loc=='en_US' else name
  index[ident]=[name,id,tex]
 for p,data in atlases.items():save(p,data)
 for p,items in langs.items():
  p.parent.mkdir(exist_ok=True)
  src=p.read_text(encoding='utf-8-sig').splitlines() if p.is_file() else []
  for n,line in enumerate(src):
   key=line.split('=',1)[0]
   if key in items:
    text=items.pop(key)
    if key.startswith('item.'):src[n]=key+'='+text
  src.extend(k+'='+v for k,v in items.items())
  p.write_text('\n'.join(src)+'\n',encoding='utf8',newline='\n')
 return index
if __name__=='__main__':
 catalog=apply();print(len(catalog),'huevos')
 if len(sys.argv)>1:save(Path(sys.argv[1]),catalog)
