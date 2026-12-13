"""Export individual form icons and a pixel-preview sheet."""
from pathlib import Path

from PIL import Image, ImageDraw

PROJECT = Path(__file__).resolve().parents[1]
ICONS = PROJECT / "resource_packs/textures/warland/sports/ui"
SHEET = PROJECT.parents[2] / "sports_data/HOJA_ICONOS_1.10.39.png"
ICONS.mkdir(parents=True, exist_ok=True)

NAVY = "#142438"
LIGHT = "#ecf6ff"
MID = "#a7cbe4"
BLUE = "#45a9ec"
RED = "#f56c62"
GREEN = "#83d487"
GOLD = "#ffc16d"
DARK = "#365370"
images = {}

def icon(name):
    im = Image.new("RGBA", (32, 32))
    images[name] = im
    return ImageDraw.Draw(im)

def box(d, bounds, color=LIGHT):
    d.rectangle(bounds, fill=color, outline=NAVY, width=2)

def oval(d, bounds, color=LIGHT):
    d.ellipse(bounds, fill=color, outline=NAVY, width=2)

def poly(d, points, color=LIGHT):
    d.polygon(points, fill=color)
    d.line([*points, points[0]], fill=NAVY, width=2, joint="curve")

def line(d, points, color=NAVY, width=2):
    d.line(points, fill=color, width=width)

def check(d, x, y, color=GREEN):
    line(d, [(x, y+3), (x+3, y+6), (x+9, y)], NAVY, 4)
    line(d, [(x, y+3), (x+3, y+6), (x+9, y)], color, 2)

def plus(d, x, y, color, vertical=True):
    box(d, (x-5, y-5, x+5, y+5), color)
    line(d, [(x-2, y), (x+2, y)], NAVY, 1)
    if vertical:
        line(d, [(x, y-2), (x, y+2)], NAVY, 1)

def number(d, digits, center_x, y, color=NAVY):
    shapes = {"0": [7,5,5,5,7], "1": [2,6,2,2,7], "2": [7,1,7,4,7],
              "5": [7,4,7,1,7]}
    start = center_x - (len(digits)*4-1)//2
    for index, digit in enumerate(digits):
        for j, row in enumerate(shapes[digit]):
            for i in range(3):
                if row & (4 >> i):
                    d.point((start+index*4+i, y+j), fill=color)

def infinity(d, x, y, color=NAVY):
    line(d, [(x-6,y), (x-5,y-2), (x-3,y-2), (x+3,y+2), (x+5,y+2),
             (x+6,y), (x+5,y-2), (x+3,y-2), (x-3,y+2), (x-5,y+2), (x-6,y)], color, 1)

def ball(d, x=16, y=16, size=12):
    oval(d, (x-size, y-size, x+size, y+size))
    poly(d, [(x-4,y-4), (x+3,y-5), (x+6,y), (x+2,y+5), (x-4,y+2)], DARK)
    for a,b in [((x-4,y-4),(x-size+3,y-5)), ((x+3,y-5),(x+5,y-size+3)),
                ((x+6,y),(x+size-2,y+2)), ((x+2,y+5),(x,y+size-2)), ((x-4,y+2),(x-size+4,y+6))]:
        line(d, [a,b])

def disc(d, x=16, y=16, size=12):
    poly(d, [(x-size,y+1),(x-size+2,y-3),(x+5,y-7),(x+size-2,y-6),
             (x+size,y-2),(x+size-1,y+2),(x-4,y+7),(x-size+3,y+6)], BLUE)
    line(d, [(x-size+3,y),(x+size-4,y-4)], LIGHT, 3)
    line(d, [(x-size+5,y+3),(x+size-3,y-1)], MID)

ball(icon("soccer"))
disc(icon("ultimate"))
d = icon("controls")
poly(d, [(6,9),(25,9),(29,23),(25,26),(20,21),(11,21),(6,26),(3,22)], MID)
line(d, [(7,15),(15,15)], NAVY, 2); line(d, [(11,11),(11,19)], NAVY, 2)
d.rectangle((21,13,23,15), fill=RED); d.rectangle((24,16,26,18), fill=GREEN)
d = icon("practice")
poly(d, [(13,4),(18,4),(24,23),(27,23),(27,27),(4,27),(4,23),(8,23)], GOLD)
line(d, [(10,18),(22,18)], LIGHT, 3)
d = icon("keeper")
poly(d, [(10,28),(7,19),(3,15),(5,12),(10,15),(10,7),(13,7),(13,12),(15,4),
         (18,4),(18,11),(21,6),(24,7),(23,15),(26,11),(29,12),(26,22),(22,28)], MID)
box(d, (11,22,23,28), GREEN)
d = icon("field_player")
poly(d, [(5,7),(13,7),(14,14),(20,17),(26,17),(29,21),(28,25),(5,25),(3,22)], BLUE)
line(d, [(5,21),(27,21)], LIGHT, 2); line(d, [(15,15),(12,18)], GOLD)
for x in [6,12,19,25]:
    box(d, (x,24,x+2,27), DARK)

def field(d, inset=0):
    box(d, (3+inset,6+inset,28-inset,25-inset), GREEN)
    d.rectangle((6+inset,9+inset,25-inset,22-inset), outline=LIGHT)
    line(d, [(16,9+inset),(16,22-inset)], LIGHT, 1)
    d.ellipse((13,13,19,19), outline=LIGHT)
    line(d, [(7+inset,13),(7+inset,19)], NAVY, 1)
    line(d, [(24-inset,13),(24-inset,19)], NAVY, 1)

def glass(d, x, y):
    line(d, [(x+3,y+3),(x+8,y+9)], NAVY, 5)
    line(d, [(x+3,y+3),(x+8,y+9)], GOLD, 2)
    oval(d, (x-6,y-6,x+5,y+5), MID)
    d.point((x-2,y-2), fill=LIGHT)

def pin(d, x, y, color=RED):
    poly(d, [(x-6,y-3),(x-4,y-7),(x+4,y-7),(x+6,y-3),(x+5,y+1),(x,y+9),(x-5,y+1)], color)
    oval(d, (x-2,y-5,x+2,y-1), LIGHT)

def route(d, x, y):
    line(d, [(x,y+7),(x+5,y+2),(x+12,y+4),(x+17,y-4)], NAVY, 4)
    line(d, [(x,y+7),(x+5,y+2),(x+12,y+4),(x+17,y-4)], GOLD, 2)

def map_base(d):
    poly(d, [(4,7),(11,4),(20,7),(27,4),(27,24),(20,27),(11,24),(4,27)], MID)
    line(d, [(11,6),(11,23)], DARK, 1); line(d, [(20,8),(20,25)], DARK, 1)

field(icon("field"))
d=icon("search"); field(d); glass(d,20,18)
d=icon("search_field"); map_base(d); glass(d,20,17)
d=icon("orientation_fields"); field(d); route(d,7,14)
d=icon("saved_field"); map_base(d); pin(d,18,15)
for name, symbol, color in [("save_field", True, GREEN), ("remove_field", False, GOLD)]:
    d=icon(name); pin(d,13,14); plus(d,23,23,color,symbol)
d=icon("my_match")
box(d,(3,6,28,24),MID); box(d,(6,9,25,20),DARK)
number(d,"1",11,12,LIGHT); number(d,"0",22,12,LIGHT); line(d,[(13,16),(19,16)],GOLD,1)
line(d,[(9,25),(9,28)], NAVY,3); line(d,[(22,25),(22,28)],NAVY,3)
d=icon("direction")
oval(d,(4,4,27,27),MID); poly(d,[(22,8),(19,20),(8,24),(13,12)],GOLD)
d=icon("chat_route")
poly(d,[(3,5),(28,5),(28,22),(13,22),(6,27),(7,22),(3,22)],MID); pin(d,16,13)
d=icon("chat_orientation")
poly(d,[(3,5),(28,5),(28,22),(13,22),(6,27),(7,22),(3,22)],LIGHT); route(d,7,13)
d=icon("create")
poly(d,[(4,14),(8,10),(18,10),(21,14),(28,14),(28,20),(21,20),(17,24),(9,24),(4,21)],GOLD)
oval(d,(8,13,18,21),MID)

def person(d, x, y, color=BLUE):
    oval(d,(x-3,y-5,x+3,y+1), LIGHT)
    poly(d,[(x-4,y+2),(x+4,y+2),(x+6,y+9),(x-6,y+9)],color)

def arrow(d, x, y, direction, color=BLUE):
    poly(d, [(x-direction*4,y-2),(x,y-2),(x,y-5),(x+direction*6,y),
             (x,y+5),(x,y+2),(x-direction*4,y+2)],color)

for name, direction, color in [("join",1,GREEN),("leave",-1,GOLD),("create_join",1,BLUE)]:
    d=icon(name); box(d,(16,5,27,26),DARK)
    box(d,(19,8,25,23),MID)
    person(d,9,14,color); arrow(d,20,16,direction,color)
    if name == "create_join":
        plus(d,9,24,GREEN)
d=icon("players")
person(d,8,12,MID); person(d,23,12,GREEN); person(d,16,17,BLUE)
d=icon("participation")
box(d,(4,5,27,26),MID); person(d,12,13,BLUE); check(d,17,16)
d=icon("finish")
line(d,[(6,5),(6,28)],NAVY,3); box(d,(7,5,27,20))
for y in range(7,19,4):
    for x in range(9,26,4):
        if ((x-9)//4 + (y-7)//4)%2 == 0:
            d.rectangle((x,y,min(25,x+3),min(18,y+3)),fill=DARK)

def shirt(d, x, y, color, pattern):
    poly(d,[(x-4,y-9),(x+4,y-9),(x+11,y-4),(x+9,y+3),(x+6,y+1),
            (x+6,y+9),(x-6,y+9),(x-6,y+1),(x-9,y+3),(x-11,y-4)],color)
    line(d,[(x-3,y-8),(x,y-6),(x+3,y-8)],NAVY,1)
    if pattern=="slash":
        line(d,[(x-4,y+5),(x+4,y-3)],LIGHT,2)
    if pattern=="bars":
        for py in [y,y+4]:
            line(d,[(x-4,py),(x+4,py)],LIGHT,2)

for name,color,pattern in [("team_red",RED,"slash"),("team_blue",BLUE,"bars"),("team_neutral",MID,"")]:
    shirt(icon(name),16,16,color,pattern)
d=icon("change_team")
shirt(d,12,12,RED,"slash"); shirt(d,20,20,BLUE,"bars"); arrow(d,23,7,1,GREEN); arrow(d,8,26,-1,GOLD)
d=icon("global_team"); shirt(d,16,13,MID,""); plus(d,23,23,BLUE)
d=icon("world_team"); shirt(d,16,13,BLUE,"bars"); oval(d,(16,17,29,29),GREEN); line(d,[(19,22),(26,22)],NAVY,1)

for code in ["1","5","10","15","20","unlimited"]:
    d=icon("clock_"+code)
    box(d,(13,3,19,7),GOLD); oval(d,(5,6,26,27),MID if code=="unlimited" else LIGHT)
    line(d,[(16,10),(16,13),(21,13)],NAVY,1)
    if code=="unlimited": infinity(d,16,20)
    else: number(d,code,16,17)
for code in ["5","10","15","unlimited"]:
    d=icon("target_"+code)
    oval(d,(4,4,27,27),BLUE); oval(d,(8,8,23,23),LIGHT)
    if code=="unlimited": infinity(d,16,16)
    else: number(d,code,16,14)

d=icon("back")
poly(d,[(3,15),(14,5),(14,11),(24,11),(28,15),(28,24),(22,24),(22,17),(14,17),(14,23)],BLUE)
for name,direction in [("previous",-1),("next",1)]:
    d=icon(name); box(d,(5,6,26,25),MID); arrow(d,15,16,direction,BLUE)
d=icon("close")
oval(d,(4,4,27,27),RED); line(d,[(10,10),(21,21)],NAVY,4); line(d,[(21,10),(10,21)],NAVY,4)
d=icon("cancel")
oval(d,(4,4,27,27),GOLD); line(d,[(10,16),(21,16)],NAVY,4)
d=icon("confirm")
oval(d,(4,4,27,27),MID); check(d,10,12)

def dummy(d, color=MID):
    box(d,(11,4,20,12),color); box(d,(9,12,22,22),color)
    line(d,[(6,12),(6,23)], NAVY,3); line(d,[(25,12),(25,23)],NAVY,3)
    box(d,(10,21,15,28),DARK); box(d,(17,21,22,28),DARK)
    d.point((14,8),fill=NAVY); d.point((17,8),fill=NAVY)

dummy(icon("dummies"))
for name,color,accent in [("dummy_add",MID,GREEN),("dummy_red",RED,GOLD),("dummy_blue",BLUE,LIGHT),("dummy_neutral",LIGHT,DARK)]:
    d=icon(name); dummy(d,color); plus(d,24,23,accent)
d=icon("dummy_configure")
dummy(d); poly(d,[(28,9),(25,11),(24,9),(26,6),(22,6),(20,9),(21,13),
                 (13,22),(16,25),(25,16),(29,15),(30,11)],GOLD)
d=icon("dummy_delete")
box(d,(10,11,23,27),RED); box(d,(8,8,25,12),MID); box(d,(13,5,20,8),MID)
for x in [14,18]: line(d,[(x,15),(x,24)],NAVY,1)
d=icon("dummy_on"); dummy(d); check(d,19,18)
d=icon("dummy_off"); dummy(d); plus(d,24,23,GOLD,False)
d=icon("dummy_still")
for x in [8,18]: box(d,(x,9,x+5,24),MID)
d=icon("dummy_follow")
oval(d,(6,16,13,26),MID); oval(d,(17,6,24,16),BLUE); arrow(d,23,23,1,GREEN)
d=icon("dummy_patrol")
oval(d,(5,5,26,26),MID); oval(d,(10,10,21,21),DARK); arrow(d,16,7,1,GOLD); arrow(d,15,24,-1,BLUE)
for name,on in [("receiver_on",True),("receiver_off",False)]:
    d=icon(name)
    poly(d,[(4,17),(8,15),(13,18),(14,13),(18,9),(20,10),(18,16),(24,14),(27,16),(24,22),(16,27),(7,25)],MID)
    plus(d,23,10,GREEN if on else GOLD,on)

def globe(d):
    oval(d,(5,5,26,26),BLUE); oval(d,(11,5,20,26),GREEN)
    line(d,[(6,16),(25,16)],NAVY)
    line(d,[(9,10),(23,10)],LIGHT,1); line(d,[(9,22),(23,22)],LIGHT,1)

d=icon("world_match"); globe(d); box(d,(15,19,28,27),LIGHT); number(d,"1",20,21)
globe(icon("mode_world"))
d=icon("mode_field"); field(d); plus(d,23,22,BLUE)
d=icon("modes"); globe(d); box(d,(15,19,28,27),GREEN); arrow(d,20,23,1,BLUE)
d=icon("diagnostics")
box(d,(4,6,27,24),MID)
line(d,[(7,17),(11,17),(13,11),(16,20),(19,14),(24,14)],BLUE,2)
for sport, draw in [("soccer",ball),("ultimate",disc)]:
    for enabled in [True,False]:
        d=icon("diag_"+sport+("_on" if enabled else "_off"))
        draw(d,13,14,9)
        plus(d,23,23,GREEN if enabled else GOLD,enabled)
        line(d,[(5,26),(10,26)],NAVY,3)

for name, im in images.items():
    im.save(ICONS / (name+".png"), optimize=True)

columns = 6
row_height = 75
sheet = Image.new("RGB",(columns*154+12, 44+((len(images)+columns-1)//columns)*row_height), "#e1ebf4")
display = ImageDraw.Draw(sheet)
display.text((12,10),"WARLAND SPORTS 1.10.39  /  ICONOS DE FORMULARIO", fill=NAVY)
display.text((12,25),"Cada par muestra 32 px y 16 px, sobre fondo claro y oscuro.", fill=NAVY)
for index, (name, im) in enumerate(images.items()):
    px, py = 8+(index%columns)*154, 47+(index//columns)*row_height
    for offset, color in [(0,"#f6f8fb"),(71,"#29394b")]:
        display.rectangle((px+offset,py,px+offset+65,py+44), fill=color)
        sheet.paste(im, (px+offset+3, py+5), im)
        small = im.resize((16,16), Image.Resampling.NEAREST)
        sheet.paste(small, (px+offset+43, py+16), small)
    display.text((px,py+49),name,fill=NAVY)
sheet.save(SHEET)
print(f"{len(images)} iconos · {SHEET}")
