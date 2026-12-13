from pathlib import Path
from PIL import Image, ImageDraw, ImageOps
rp=Path(__file__).resolve().parents[1]/'resource_packs/textures'
owl=rp/'entity/warland_venue/golden_owl.png'
ImageOps.colorize(ImageOps.grayscale(Image.open(owl)),'#344551','#b5c7c6').save(owl.with_stem('golden_owl_stone'))
for name in ['zephyr_feather','zephyr_panel','zephyr_cloak']:
    im=Image.new('RGBA',(16,16));d=ImageDraw.Draw(im)
    if name=='zephyr_feather':
        d.polygon([(2,14),(3,9),(8,3),(14,1),(13,7),(7,12)],fill='#295765')
        d.polygon([(3,12),(5,8),(10,3),(13,2),(11,7),(7,11)],fill='#76d7d2')
        d.line((2,14,12,4),fill='#dfecce')
        for x in (5,8): d.line((x,13-x+2,x+4,13-x),fill='#4d9da6')
    else:
        sides=[0,1] if name=='zephyr_cloak' else [0]
        for side in sides:
            pane=Image.new('RGBA',(16,16));q=ImageDraw.Draw(pane)
            q.polygon([(4,2),(8,3),(7,11),(5,15),(4,13),(2,14),(1,13),(3,6)],fill='#305867')
            q.polygon([(4,3),(7,4),(6,11),(4,13),(4,11),(2,13)],fill='#64bfc1')
            q.line((4,3,7,4),fill='#ebcb78');q.line([(5,5),(6,6),(4,8),(5,9)],fill='#efd389')
            q.line((4,10,3,13),fill='#c1efdb')
            im.alpha_composite(ImageOps.mirror(pane) if side else pane,(3 if name=='zephyr_panel' else 0,0))
    im.save(rp/'items'/('warland_venue_'+name+'.png'))
