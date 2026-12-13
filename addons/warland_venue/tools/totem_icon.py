"""Icono 32 px a partir del frente de la talla aprobada."""
from pathlib import Path
from PIL import Image,ImageDraw
root=Path(__file__).resolve().parents[1]
image=Image.new('RGBA',(32,32))
d=ImageDraw.Draw(image)
d.rectangle((13,20,18,29),fill='#68473c')
d.rectangle((12,28,19,30),fill='#997554')
for y in (23,26):
    d.rectangle((12,y,19,y+1),fill='#a78e61')
d.polygon([(7,6),(10,3),(21,3),(24,6),(24,19),(21,22),(10,22),(7,19)],fill='#493635')
d.rectangle((10,4,21,7),fill='#ad805b')
d.rectangle((8,8,23,18),fill='#895e48')
d.rectangle((5,8,7,13),fill='#68473c')
d.rectangle((24,8,26,13),fill='#68473c')
d.rectangle((10,9,14,11),fill='#24252a')
d.rectangle((17,9,21,11),fill='#24252a')
d.rectangle((11,10,13,10),fill='#f0bf64')
d.rectangle((18,10,20,10),fill='#f0bf64')
d.rectangle((12,12,19,15),fill='#634941')
d.rectangle((13,14,14,14),fill='#302b2e')
d.rectangle((17,14,18,14),fill='#302b2e')
d.rectangle((11,16,20,19),fill='#24252a')
for x in (9,21):
    d.rectangle((x,15,x+1,19),fill='#e2cfa5')
    d.point((x+1 if x==9 else x,20),fill='#c9ae80')
d.rectangle((7,5,11,7),fill='#697e48')
d.rectangle((6,7,9,8),fill='#96a65d')
d.rectangle((24,17,25,22),fill='#697e48')
d.point((24,22),fill='#c5cd7e')
image.save(root/'resource_packs/textures/items/warland_venue_primordial_totem.png')
