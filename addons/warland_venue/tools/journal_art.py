"""Rebuild the illustrated spreads from Venue's approved local renders."""
from pathlib import Path
import json
import random
from PIL import Image, ImageDraw, ImageFont, ImageOps

addon = Path(__file__).resolve().parents[1]
previews = addon.parent / 'previews'
assets = addon / 'resource_packs/textures/ui/warland_venue/agenda'
assets.mkdir(parents=True, exist_ok=True)
pages = [
    ('meteor', 'Meteorito', 'I', '#744263', 'meteorito/revision_02/vista_three-quarter.png', (0, 35, 480, 427)),
    ('smith', 'Herrero Nómada', 'II', '#88572b', 'herrero/revision_01/campamento_general.png', (260, 100, 1280, 865)),
    ('colossi', 'Colosos errantes', 'III', '#496442', 'coloso_geoda/revision_07/enredaderas.png', (30, 122, 994, 742)),
    ('rift', 'Grietas del Vacío', 'IV', '#5a3979', 'grietas_del_vacio/revision_04/portal.jpg', (80, 165, 1210, 728)),
]

bestiary_pages = [
    ('gorilla', 'Gorila de la selva', 'V', '#637642', 'gorila/revision_02/vistas.png', (16, 66, 592, 390)),
    ('geode_colossus', 'Coloso de Geoda', 'I', '#496442', 'coloso_geoda/revision_07/enredaderas.png', (20, 89, 993, 741)),
    ('astral_centipede', 'Ciempiés Astral', 'II', '#91522e', 'ciempies_astral/revision_04/criatura_y_coccion.png', (23, 122, 818, 666)),
    ('coastal_crab', 'Crustáceo costero', 'III', '#326c68', 'crustaceo_costero/revision_01/tres_cuartos.png', (70, 30, 890, 576)),
    ('golden_owl', 'Búho Áureo del Páramo', 'IV', '#6b6940', 'buho_aureo/revision_03/vistas.png', (736, 157, 1381, 522)),
]

def font(size, face='LiberationSerif-Bold.ttf'):
    return ImageFont.truetype(face, size)

def spread(page, habitat=None, mastery=False):
    bestiary = habitat is not None
    key, title, numeral, accent, source, crop = page
    im = Image.new('RGBA', (600, 348))
    d = ImageDraw.Draw(im)
    d.rounded_rectangle((1, 9, 598, 342), radius=12, fill='#251e26', outline='#17121b', width=3)
    d.rounded_rectangle((5, 6, 594, 337), radius=9, fill='#395453', outline='#192e30', width=3)
    d.rounded_rectangle((9, 10, 590, 333), radius=6, outline='#c49b60', width=2)
    for x1, x2 in [(16, 299), (300, 584)]:
        d.rectangle((x1, 16, x2, 325), fill='#b19a75')
        for y in [318, 321, 324]:
            d.line((x1+2, y, x2-2, y), fill='#7f6c55')
    d.polygon([(18,12),(145,8),(270,12),(300,20),(300,319),(268,312),(19,316)],fill='#eee1bd')
    d.polygon([(300,20),(331,12),(467,8),(581,12),(581,316),(332,312),(300,319)],fill='#f4e8cf')
    rng = random.Random(115)
    for _ in range(1250):
        x, y = rng.randint(24,576), rng.randint(22,310)
        d.point((x,y), fill=rng.choice(['#e8d8b6','#e2d1ac','#eddec0']))
    for x, shade in [(290,'#d9c49e'),(294,'#cfb896'),(298,'#ad977a'),(300,'#897761'),(303,'#baa688'),(307,'#dbc7a4')]:
        d.line((x,20,x,315), fill=shade, width=2)
    d.polygon([(542,10),(561,10),(561,62),(552,56),(542,62)],fill=accent)
    d.text((38,24),'WARLAND   /   III',font=font(14,'LiberationSans-Bold.ttf'),fill='#4f5145')
    d.text((269,23),numeral,font=font(16),anchor='ra',fill=accent)
    d.line((38,47,268,47),fill='#aa976e',width=2)
    if mastery:
        portrait=Image.open(addon.parent/'models_src/colosos/maestria_01'/(key+'.png')).convert('RGB')
    else:
        portrait=Image.open(previews/source).convert('RGB').crop(crop)
    plate=(ImageOps.pad(portrait,(232,155),color=portrait.getpixel((0,0)))
           if bestiary else ImageOps.fit(portrait,(232,155)))
    im.paste(plate,(38,56))
    d.rectangle((36,54,271,212),outline='#665641',width=2)
    for x in (36,265):
        for y in (55,206):
            d.rectangle((x,y,x+5,y+5),fill='#cfb57a')
    title_size = 28
    while d.textlength(title, font=font(title_size)) > 248:
        title_size -= 1
    d.text((153,224),title,font=font(title_size),fill='#302a29',anchor='ma')
    if bestiary:
        d.text((153,252),habitat,font=font(15,'LiberationSans-Bold.ttf'),fill=accent,anchor='ma')
    else:
        d.line((120,267,186,267),fill=accent,width=2)
        d.polygon([(147,267),(153,261),(159,267),(153,273)],fill=accent)
    d.text((331,34),'Maestría' if mastery else ('BESTIARIO' if bestiary else 'AGENDA DE EVENTOS'),font=font(14,'LiberationSans-Bold.ttf'),fill=accent)
    d.text((328,56),'Mi registro' if mastery else ('El coloso' if bestiary else 'En el mundo'),font=font(29),fill='#302a29')
    d.line((331,99,553,99), fill='#b19a75', width=2)
    return im

# Unlocked records share the existing text area and touch controls.
for page in bestiary_pages+[('geode_colossus_rare','Geoda excepcional','I · II','#9b5030',None,None)]:
    label='Variante excepcional' if page[0].endswith('_rare') else 'Esquiva perfecta'
    spread(page,habitat=label,mastery=True).save(assets.parent/('mastery_'+page[0]+'.png'),optimize=True)

for page in pages:
    spread(page).save(assets / (page[0]+'.png'), optimize=True)

loot_items = ['primordial_totem','colossus_fragment','centipede_fragment','molt_claw','zephyr_feather']
atlas = json.loads((addon/'resource_packs/textures/item_texture.json').read_text())['texture_data']
for page, loot in zip(bestiary_pages, loot_items, strict=True):
    leaf = spread(page, habitat={
        'gorilla':'Busca claros en la selva.',
        'geode_colossus':'Busca entre acacias de sabana.',
        'astral_centipede':'Sigue las dunas del desierto.',
        'coastal_crab':'Busca rocas junto al mar.',
        'golden_owl':'Mira sobre las cumbres nevadas.'
    }[page[0]])
    leaf.save(assets / (page[0]+'.png'), optimize=True)
    item = json.loads((addon/'behavior_packs/items'/f'{loot}.json').read_text())['minecraft:item']
    icon_key = item['components']['minecraft:icon']
    if isinstance(icon_key, dict):
        icon_key = icon_key['textures']['default']
    texture = atlas[icon_key]['textures']
    icon = Image.open(addon/'resource_packs'/f'{texture}.png').convert('RGBA')
    leaf.alpha_composite(icon.resize((36,36),Image.Resampling.NEAREST),(508,54))
    leaf.save(assets / (page[0]+'_observed.png'), optimize=True)

# The held item uses a separate low-resolution sprite to match vanilla inventory icons.
icon = Image.new('RGBA',(16,16)); pen=ImageDraw.Draw(icon)
pen.polygon([(1,5),(10,1),(15,3),(15,11),(5,15),(1,13)],fill='#202a2c')
pen.polygon([(2,9),(12,5),(14,6),(14,11),(5,14),(2,12)],fill='#d9c498')
pen.line([(5,12),(13,9)],fill='#8b775a')
pen.polygon([(1,5),(10,1),(15,3),(15,6),(5,11),(1,9)],fill='#365b58')
pen.line([(2,5),(6,7),(14,3)],fill='#839a81')
pen.line([(4,7),(4,10)],fill='#bc9656')
pen.polygon([(8,5),(10,4),(11,5),(9,7)],fill='#f1ca77')
icon.save(assets/'book.png')

# Stamped page tabs. The client's standard button still handles focus, taps and clicks.
for state, fill, edge in [('default','#365451','#967b4e'),('hover','#466865','#ebc57e'),('pressed','#293f3d','#f3d99e')]:
    tab=Image.new('RGBA',(138,42))
    pen=ImageDraw.Draw(tab)
    pen.polygon([(2,6),(8,1),(130,1),(136,6),(136,34),(130,40),(8,40),(2,34)],fill=edge)
    pen.polygon([(4,7),(9,3),(128,3),(134,7),(134,32),(129,37),(9,37),(4,32)],fill=fill,outline=edge,width=2)
    for x in (10,125):
        pen.polygon([(x,19),(x+2,16),(x+4,19),(x+2,22)],fill=edge)
    tab.save(assets/('tab_'+state+'.png'))

# A translucent, curling paper edge sweeps across the illustrated spread once per turn.
fold=Image.new('RGBA',(78,214)); pen=ImageDraw.Draw(fold)
pen.polygon([(7,11),(57,4),(67,201),(16,211)],fill=(86,63,43,48))
pen.polygon([(15,15),(52,2),(62,200),(35,196)],fill=(212,191,147,160))
pen.polygon([(15,15),(47,3),(57,202),(35,196)],fill=(244,227,190,230))
pen.polygon([(15,15),(26,11),(18,41)],fill=(203,179,137,236))
pen.line([(47,3),(57,202)],fill=(255,247,216,211),width=2)
fold.save(assets/'fold_forward.png')
ImageOps.mirror(fold).save(assets/'fold_back.png')

# A russet leather cover stamped with a paw, on both faces of the shared binding.
skin=Image.open(addon/'resource_packs/textures/entity/warland_venue/agenda.png').convert('RGBA')
leather={(41,68,70):(91,46,33),(49,84,86):(114,59,38),(57,89,87):(131,73,46),
        (64,99,98):(151,89,50),(87,119,116):(170,109,65),(152,62,89):(81,106,65)}
for y in range(skin.height):
    for x in range(skin.width):
        r,g,b,a=skin.getpixel((x,y))
        if (r,g,b) in leather:
            skin.putpixel((x,y),(*leather[r,g,b],a))
ink=ImageDraw.Draw(skin)
for x in (1,11):
    ink.rectangle((x+1,3,x+7,10),fill='#83492e')
    for dx,dy in [(1,5),(3,3),(5,3),(7,5)]:
        ink.line((x+dx,dy,x+dx,dy+1),fill='#e8cd92')
    ink.polygon([(x+2,9),(x+3,7),(x+5,7),(x+6,9),(x+5,10),(x+3,10)],fill='#edd39b')
skin.save(addon/'resource_packs/textures/entity/warland_venue/bestiario.png')

cover=Image.new('RGBA',(16,16))
pen=ImageDraw.Draw(cover)
pen.polygon([(1,5),(10,1),(14,3),(14,11),(5,15),(1,13)],fill='#48312b')
pen.polygon([(2,9),(12,5),(13,6),(13,11),(5,14),(2,12)],fill='#d9c498')
pen.line([(5,12),(12,9)],fill='#a08664')
pen.polygon([(1,5),(10,1),(14,3),(14,6),(5,11),(1,9)],fill='#945636')
pen.line([(2,5),(5,7),(13,3)],fill='#ae7047')
pen.line([(3,7),(3,9)],fill='#d4a15c')
for pt in [(6,5),(7,3),(9,3),(10,4)]:
    pen.point(pt,fill='#f2d294')
pen.polygon([(7,6),(8,5),(9,5),(9,6),(7,7)],fill='#f2d294')
cover.save(addon/'resource_packs/textures/items/warland_venue_bestiario.png')
