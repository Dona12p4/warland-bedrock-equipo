"""Draw WARLAND sprites directly on a voxel grid, plus material tiles for the siren."""
from pathlib import Path
import json, random
from PIL import Image,ImageDraw
P=Path(__file__).resolve().parents[1]/'packs'
R=P/'resource_packs'
book=R/'WARLAND_Cajero_RP'
icons=book/'textures/ui/bitacora'
dark=R/'WARLAND_Dark_RP'
ghost=R/'WARLAND_Apagavelas_RP'
rng=random.Random(31)
def sprite(name,src,palette,folder=icons):
 rows=src.split('/')
 size=max(16,len(rows),max(map(len,rows)))
 im=Image.new('RGBA',(size,size))
 for y,row in enumerate(rows):
  for x,c in enumerate(row):
   if c!='.':im.putpixel((x,y),tuple(bytes.fromhex(palette[int(c,16)]))+(255,))
 im.save(folder/(name+'.png'))
def update(path,key,object):
 v=json.loads(path.read_text(encoding='utf8'))
 v[key].update(object)
 path.write_bytes((json.dumps(v,indent=2,ensure_ascii=False)+'\n').encode())
metal='191428 3a2947 605779 9895b4 ded7ca fdf8ec 266180 23bfca b3fff4 88542d c9953a ffd962 197a53 79db81 cf4742 812b3b'.split()
sprite('clock','.....000000...../...00abbbb900.../..0ab655556a90../.0ab67755776a90./.0b6777007776a0./0ab67775055776a0/0bb65575055776a0/0ba65555000556a0/0ba65555555556a0/0aa67775555776a0/.09667775577690./.09a66555566a90./..099a6666aa90../...009aaaa900.../.....000000.....',metal)
sprite('duel','00............00/040..........050/.0440......0550./..0540....0540../...0540..0540.../....05400540..../.....054540...../..0...0550...0../.0a0.054540.0a0./..0b05400540b0../...0b40..04b0.../...09ab0..0ba90../..0900a00a0090../.090..0..0..090./0b0..........0b0/00............00',metal)
sprite('creature','..000000000000../..0dccddccddc0../..0cddccddccc0../..0c000cc000d0../..0d000cd000c0../..0ccc0000cdc0../..0cd000000dc0../..0cc00dd00cc0../..000000000000../.....0dccd0...../.....0cddc0...../...000dccc000.../...0cc0dd0cc0.../...0cd0cc0dc0.../...0000..0000...',metal)
sprite('skull','.....000000...../...0045555400.../..045555555530../..055555555540../.03555555555530./.04500055000540./.04500055000540./.03445000054430./..033405504330../...0034444300.../.....000000...../.00..34..43..00./0450055445500540/.00340044004300./..04300..00340../..00........00..',metal)
sprite('gift','...0000..0000.../..0e44e00e44e0../..0ef0feef0fe0../...0eeeeeeee0.../.00000000000000./.0bbbbaeeabbbb0./.0aaa9aeea9aaa0./.00000000000000./..0eefe55efee0../..0fefe44efef0../..0eeff44ffee0../..0eefe44efee0../..0fefe44efef0../..0fffefeefef0../..000000000000..',metal)
sprite('delimitador','..0000....0000../.088880..088880./.08000....00080./.080........080./.080........080./..0....00....0../......0880....../.....087780...../.....087780...../......0880....../..0....00....0../.070........070./.070........070./.07000....00070./.077770..077770./..0000....0000..',metal)
sensor='...8........8.../..87.8....8.78../..67.7....7.76../..06.6....6.60../.00006000060000./.06766677666760./.07666666666670./.06766788766760./.07666677666670./.06676666667660./.00000000000000./.01606611066010./.06111666611160./.01666111166610./..000000000000..'
sprite('sensor',sensor,metal)
sprite('chillador',sensor.replace('8','5').replace('7','4').replace('66677666','61000016'),metal)
sprite('alarma','......0000....../.....0e55e0...../...000eeee000.../..0eeeeeeeeef0../.0e44eeeeeeff00./.0fffffffffff10./..0e0e0e0e0ef0../..0ebebeae9ef0../..011111111110../..0ebeaea e9ef0../..0e0e0e0e0ef0../..0eeeeeeeeff0../..00fffffff000../..033322222210../.04433333333210./.00000000000000.'.replace(' ',''),metal)
sprite('espada_espectral_prueba','..............00/............0050/...........05870/..........058760/.........058760./........058760../.......058760.../...00.058760..../...0b058760...../...0a78760....../....06870......./...0106ab0....../..030.0000....../.010............/0b0............./00..............',metal,ghost/'textures/items')
sprite('peto_del_osario','..0000....0000../.045430..034540./0455430000345540/0532167777612350/0446167887616440/0034330770334300/..044430034440../..016443344610../..034417714430../..016443344610../..033417714330../..016443344610../..016770077610../..032233332230../..003344443300../....00000000....',metal,ghost/'textures/items')
sprite('warland_echolocator','..0..........0../.070........070./070...0000...070/060..085580..060/060.07877870.060/.070.086680.070./..060066660060../...0a033330a0.../....009bb900..../.....067760...../.....078760...../.....067760...../.....011110...../.....0aab90...../......0000......',metal,dark/'textures/items')
for i in (1,2):
 pal=metal.copy()
 if i==2:pal[6:9]=['6335bf','bb70ff','ffdeff']
 sprite('claridad_'+('i'*i),'.....000000...../.....0abb90...../....04544530..../.....038830...../.....035830...../....03588830..../...0358888830.../..035877777830../..058776677830../..04876bb67830../..038776677830../..038777777830../..036677776630../...0366666630.../....03333330..../.....000000.....' if i==1 else '.....000000...../.....0abba0...../....04bbbb30..../.....037730...../.....035730...../....03588830..../...0358888830.../..035877777830../..0586b77b6830../..0486b77b6830../..0386b77b6830../..0386b77b6830../..036677776630../...0366666630.../....03333330..../.....000000.....',pal,dark/'textures/items')
 ident='claridad_umbral'+('_i' if i==1 else '')
 p=P/'behavior_packs/WARLAND_Dark_BP/items'/(ident+'.json')
 item=json.loads(p.read_text())
 item['minecraft:item']['components']['minecraft:icon']['textures']['default']='wl_'+ident
 p.write_bytes((json.dumps(item,indent=2,ensure_ascii=False)+'\n').encode())
 update(dark/'textures/item_texture.json','texture_data',{'wl_'+ident:{'textures':'textures/items/claridad_'+'i'*i}})
update(book/'textures/item_texture.json','texture_data',{'warland_delimitador':{'textures':'textures/ui/bitacora/delimitador'}})
for key,base in zip(['base','dark','steel','motor','paint','vent','cap','led','lit','ember'],['48404b','231e2b','a39ea3','633737','c62a27','2a171c','d5372c','62131a','fff385','ffa132']):
 img=Image.new('RGB',(16,16))
 for y in range(16):
  for x in range(16):
   delta=(19 if y<=1 or x==0 else -29 if y>=14 or x==15 else 0)+rng.randrange(-9,10)
   if key in ('vent','ember') and (x//3)%2:delta-=33
   if key=='lit' and x in range(4,11):delta+=64
   img.putpixel((x,y),tuple(max(0,min(255,v+delta)) for v in bytes.fromhex(base)))
 img.save(R/'WARLAND_Lobby_RP/textures/blocks'/('wl_siren_'+key+'.png'))
