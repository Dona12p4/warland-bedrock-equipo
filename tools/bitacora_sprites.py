"""Original pixel glyphs for the Bedrock guide, authored as tiny sprite maps."""
from pathlib import Path
from PIL import Image

def build(folder:Path):
 def icon(name, art, colors):
  rows=art.split('/')
  w=max(map(len,rows)); n=max(w,len(rows))+2
  image=Image.new('RGBA',(n,n))
  for y,row in enumerate(rows,(n-len(rows))//2):
   for x,c in enumerate(row,(n-w)//2):
    if c!='.':
     image.putpixel((x,y),tuple(bytes.fromhex(colors[int(c)]))+(255,))
  image.save(folder/(name+'.png'))

 creeper='0000000000/0131121310/0213311120/0300110030/0100230010/0123001320/0310000130/0210000120/0110220310/0000000000'
 for kind,body,shade,glint in [
   ('thermal','b9482f','692b25','ffbf42'),('ender','34233d','1a1326','aa65d9'),
   ('ghost','b0bbce','697591','eef6ff'),('magma','833422','462332','fa7026'),
   ('sculk','13505c','102338','22d6c0'),('mummy','d6b37d','927150','ffe2a6'),
   ('skeleton','b0aaa8','6a6671','e5dfcf')]:
  glyph=creeper
  if kind=='mummy':glyph=glyph.replace('0213311120','0333333310').replace('0123001320','0211002220')
  if kind=='ender':glyph=glyph.replace('0300110030','0344114430')
  if kind=='sculk':glyph=glyph.replace('0300110030','0344114430').replace('0110220310','0340220430')
  if kind=='magma':glyph=glyph.replace('0213311120','0213311320').replace('0300110030','0344114430')
  icon('mob_'+kind,glyph,['180f1b',body,shade,glint,'d17bfd' if kind=='ender' else '91fff0' if kind=='sculk' else 'ffda64'])
 stone=['1c141e','544957','88818b','dad1b4','b0efff','342a37','78514c','e99449','f4e2b9']
 icon('mob_coloso','30........03/030.0000.030/.0301221030./..31011013../..01522510../..01400410../.0015335100./.2103333012./.1213003121./..10055001../...251152.../...012210...',stone)
 icon('mob_pasado','30........03/030.0000.030/.0301221030./..31011013../..01522510../..01700710../.0015335100./.2173333712./.1213003121./..10055001../...257752.../...017710...',stone)
 icon('mob_shadow','...0000.../..011110../.01555510./.01000010./.00400400./.05000050./..015510../.00500500./0155005510/05.0550.50/0..0110..0',stone)
 icon('mob_beetle','1..0000..1/.10211201./..051150../.01566510./1055565501/1058888501/.06788760./..60..06../.8......8./8........8',stone)
 icon('mob_tendrils','2..2....2..2/.2.2....2.2./.2.14..41.2./..2.1441.2../.0155555510./.1500440051./..14000041../..01555510../.20.1111.02./2...0110...2/...4....4...',stone)
 icon('mob_jaw','..011110../.01555510./0153333510/0130300310/0130000310/0500000050/0130000310/0130300310/.01333310./.05011050.',stone)
 icon('craft','0000000000/0321121130/0321121130/0222222220/0331231120/0121121130/0222222220/0311123110/0321121130/0000000000',['311e1e','a25e37','633a2d','ebad6a'])
 icon('next','....3..../....33.../....333../33333333./333333333/33333333./....333../....33.../....3....',stone)
 icon('back','....3..../...33..../..333..../.33333333/333333333/.33333333/..333..../...33..../....3....',stone)
 for tier in [1,2]:
  icon('potion'+str(tier),'...66.../..3333../...33.../..3..3../.3.44.3./3.444413/38411113/34111113/.333333.',stone if tier==1 else ['1c141e','5d4fa3','88818b','dad1b4','d6a6ff','342a37','78514c','e99449','f4e2b9'])
 icon('crown','......0....../.....030...../00...020...00/030.02220.030/0320023200230/0122222222210/.01223232210./.01111111110./.02223232220./.00000000000.',['3c1d16','a95719','edab24','fff6b0'])
 icon('life','.0000..0000./032220022210/032222222210/022222222210/012222222110/.0122222110./..01222110../...012110.../....0110..../.....00.....',['461625','ad222f','f94e48','ffbf9b'])
 icon('section','..1111../.11..11./.11...../..111.../.11.11../.11..11./..11.11./...111../.....11./.11..11./..1111..',['000000','ffe99d'])
 icon('stick','..........00000./.........0333300/.........0345540/.........0355540/.........0234430/........02022230/.......030.0000./......0200....../.....0100......./....0200......../...0100........./..0300........../.0200.........../0330............/020............./.0..............',['2b1922','89442b','bc732c','ffc565','1f83ba','a4f6ff'])
 # Only the silhouette, an outline and the question mark are disclosed.
 from PIL import ImageDraw,ImageFilter
 for stem in ['help','quest','craft','stick','sanctuary','face',*[f.stem for f in folder.glob('mob_*.png')]]:
  src=Image.open(folder/(stem+'.png')).convert('RGBA')
  mask=src.getchannel('A').resize((16,16),Image.Resampling.NEAREST).point(lambda n:255 if n>64 else 0)
  im=Image.new('RGBA',(18,18));im.paste((139,113,81,255),(1,1,17,17),mask.filter(ImageFilter.MaxFilter(3)))
  im.paste((26,20,29,255),(1,1,17,17),mask)
  mark=['01110','11011','00011','00110','00100','00000','00100']
  for y,row in enumerate(mark):
   for x,v in enumerate(row):
    if v=='1':im.putpixel((7+x,5+y),(255,224,147,255))
  im.save(folder/('locked_'+stem+'.png'))
 # Render the literal code on the button, without Java/Bedrock formatting swallowing §.
 codes=['141414','163ab2','00aa00','00aaaa','aa0000','aa00aa','ffaa00','aaaaaa','555555','5555ff','55ff55','55ffff','ff5555','ff55ff','ffff55','ffffff']
 chars='75557 26227 71747 71717 55711 74717 74757 71111 75757 75717 25755 64656 74447 65556 74647 74644'.split()
 for code,background,letter in zip('0123456789abcdef',codes,chars):
  im=Image.new('RGBA',(32,16),'#'+background)
  fg='#211829' if code in '67abdef' else '#fff8de'
  pen=ImageDraw.Draw(im);pen.rectangle([0,0,31,15],outline='#3a2629')
  for y,row in enumerate(['01110','11001','01100','11010','10101','01011','00110','10011','01110']):
   for x,bit in enumerate(row):
    if bit=='1':pen.point((8+x,3+y),fill=fg)
  for y,row in enumerate(letter):
   for x in range(3):
    if int(row)&(4>>x):pen.rectangle((16+x*2,3+y*2,17+x*2,4+y*2),fill=fg)
  im.save(folder/('color_'+code+'.png'))
