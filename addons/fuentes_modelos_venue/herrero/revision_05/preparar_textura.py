"""Native Minecraft texels remapped to the R4 UV patches; no outlined cartoon ramps.
Only produces the R5 Blockbench texture/operations, never a generated pack.
"""
from pathlib import Path
from PIL import Image
import base64, colorsys, hashlib, json
ROOT=Path(__file__).resolve().parent
meta=json.loads((ROOT/'native/procedencia.json').read_text())
for name,record in meta.items():assert hashlib.sha256((ROOT/'native'/name).read_bytes()).hexdigest()==record['sha256']
native=lambda name:Image.open(ROOT/'native'/name).convert('RGBA')
skin=native('villager.png');cloth=skin.copy();cloth.alpha_composite(native('biome_plains.png'))
smith=cloth.copy();smith.alpha_composite(native('toolsmith.tga'))
iron=native('iron_block.png');wood=native('planks_spruce.png')
atlas=Image.new('RGBA',(512,512),(0,0,0,0));regions=json.loads((ROOT/'../revision_04/textura_regiones.json').read_text())['regions'];provenance=[]

def tint(im,hue,saturation,brightness=1):
    result=im.copy()
    result.putdata([tuple(round(v*255) for v in colorsys.hls_to_rgb(hue,min(1,(.2126*r+.7152*g+.0722*b)/255*brightness),saturation))+(a,) for r,g,b,a in im.getdata()])
    return result

for region in regions:
    m=region['material'];name=region['cube'];face=region['face'];uv=region['uv'];x,y,x1,y1=uv;size=(x1-x,y1-y)
    src=smith;rect=(22,26,30,38);description='villager + plains + toolsmith: torso'
    hue=None
    if m=='face':src=skin;rect=(8,8,16,18);description='villager: face'
    elif m=='skin':src=skin;rect=(12,1,16,8);description='villager: skin texels'
    elif m=='apron':rect=(6,44,14,60);description='toolsmith: apron front'
    elif m=='trousers':rect=(4,26,8,35);description='villager/plains: leg'
    elif m=='boots':rect=(4,34,8,38);description='villager/plains: boot'
    elif m in ['teal_cloth','violet_cloth']:
        src=cloth;rect=(22,26,30,38);description='plains: cloth, astral tint';hue=(.46,.20,1.08) if m=='teal_cloth' else (.76,.16,1.08)
    elif m=='hair':src=skin;rect=(24,8,32,18);description='villager: texture clusters, brown tint';hue=(.075,.24,.43)
    elif m=='leather_dark':rect=(7,50,13,55);description='toolsmith: belt leather'
    elif m=='leather':rect=(6,44,14,50);description='toolsmith: leather'
    elif m in ['steel','dark_steel']:
        src=iron;rect=(3,3,13,13);description='vanilla iron block: interior texels'
        if m=='dark_steel':hue=(.54,.04,.55)
    elif m=='wood':src=wood;rect=(3,1,7,15);description='vanilla spruce planks: grain'
    elif m in ['teal','violet']:
        src=iron;rect=(5,5,7,7);description='iron texels: small astral accent';hue=(.46,.42,1) if m=='teal' else (.76,.36,1)
    patch=src.crop(rect)
    if hue:patch=tint(patch,*hue)
    patch=patch.resize(size,Image.Resampling.NEAREST)
    opaque=Image.new('RGBA',size,'#594439');opaque.alpha_composite(patch);atlas.paste(opaque,(x,y))
    provenance.append({**region,'source':description,'crop':rect,'tint':hue})
atlas.save(ROOT/'herrero_atlas.png')
model=json.loads((ROOT/'../revision_04/herrero.bbmodel').read_text())
ops=[{'op':'update_texture','target':model['textures'][0]['uuid'],'name':'herrero_R5_vanilla','source':'data:image/png;base64,'+base64.b64encode((ROOT/'herrero_atlas.png').read_bytes()).decode(),'width':512,'height':512}]
(ROOT/'textura.ops.json').write_text(json.dumps(ops)+'\n')
(ROOT/'textura_regiones.json').write_text(json.dumps({'regions':provenance,'sha256':hashlib.sha256((ROOT/'herrero_atlas.png').read_bytes()).hexdigest(),'method':'Native texels, nearest neighbour, unchanged R4 UV; restrained tint only on hair/cloth/small accents'},indent=2)+'\n')
