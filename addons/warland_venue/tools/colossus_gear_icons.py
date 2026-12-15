"""Inventory icons rasterized from the actual exported cubes and embedded material, nearest texel."""
from pathlib import Path
import json, math, shutil
from PIL import Image, ImageDraw

RP=Path(__file__).resolve().parents[1]/'resource_packs'
SIZE=32
def rotate(p,angles):
    x,y,z=p
    for axis,(c,s) in enumerate((math.cos(math.radians(a)),math.sin(math.radians(a))) for a in angles):
        if axis==0:y,z=c*y-s*z,s*y+c*z
        if axis==1:x,z=c*x+s*z,-s*x+c*z
        if axis==2:x,y=c*x-s*y,s*x+c*y
    return x,y,z
def project(p,weapon,shadow):
    # La rama de Oscuridad muestra el perfil opuesto incluso sin distinguir colores.
    x,y,z=rotate(p,(-12,-36 if shadow else 24,(-34 if weapon else 0)))
    return x,-y,-z
CORNERS={'north':(0,1,3,2),'south':(5,4,6,7),'west':(4,0,2,6),'east':(1,5,7,3),'up':(2,3,7,6),'down':(4,5,1,0)}
def icon(name,material,weapon):
    geo=json.loads((RP/'models/entity'/(name+'.geo.json')).read_text())['minecraft:geometry'][0]
    atlas=Image.open(RP/'textures/entity/warland_venue'/(material+'.png')).convert('RGBA')
    polys=[]
    for bone in geo['bones']:
        for cube in bone.get('cubes',[]):
            low=cube['origin'];size=cube['size'];pivot=cube.get('pivot',[0,0,0]);ax,ay,az=cube.get('rotation',[0,0,0])
            # Reconstruct the source art coordinates from Bedrock's X reflection.
            piv=[-pivot[0],pivot[1],pivot[2]];corners=[]
            for i in range(8):
                p=[low[k]+size[k]*((i>>k)&1) for k in range(3)];p[0]=-p[0]
                v=rotate([p[k]-piv[k] for k in range(3)],(-ax,-ay,az))
                corners.append(project([v[k]+piv[k] for k in range(3)],weapon,name.startswith('astral_dark_')))
            for face,indices in CORNERS.items():
                u=cube['uv'][face]
                polys.append(([corners[i] for i in indices],u['uv'],u['uv_size'],{'north':1,'south':.83,'east':.87,'west':.90,'up':1.1,'down':.72}[face]))
    xs=[x for poly,_,_,_ in polys for x,_,_ in poly];ys=[y for poly,_,_,_ in polys for _,y,_ in poly]
    sx,sy=(min(xs)+max(xs))/2,(min(ys)+max(ys))/2
    scale=(SIZE-3)/max(max(xs)-min(xs),max(ys)-min(ys))
    out=Image.new('RGBA',(SIZE,SIZE));depth=[-float('inf')]*(SIZE*SIZE)
    for poly,uv,uv_size,light in polys:
        pts=[((x-sx)*scale+SIZE/2,(y-sy)*scale+SIZE/2,z) for x,y,z in poly]
        (x,y,z),(x2,y2,z2),_,(x3,y3,z3)=pts
        a,b,c,d=x2-x,x3-x,y2-y,y3-y
        det=a*d-b*c
        if abs(det)<.00001:continue
        for sy2 in range(max(0,math.floor(min(p[1] for p in pts))),min(SIZE,math.ceil(max(p[1] for p in pts)))):
            for sx2 in range(max(0,math.floor(min(p[0] for p in pts))),min(SIZE,math.ceil(max(p[0] for p in pts)))):
                px,py=sx2+.5-x,sy2+.5-y
                u,v=(d*px-b*py)/det,(a*py-c*px)/det
                if not(0<=u<1 and 0<=v<1):continue
                zz=z+u*(z2-z)+v*(z3-z)
                idx=sy2*SIZE+sx2
                if zz<=depth[idx]:continue
                tx=int(uv[0]+u*uv_size[0]);ty=int(uv[1]+v*uv_size[1])
                rgba=atlas.getpixel((max(0,min(atlas.width-1,tx)),max(0,min(atlas.height-1,ty))))
                if rgba[3]==0:continue
                depth[idx]=zz;out.putpixel((sx2,sy2),tuple(min(255,round(rgb*light)) for rgb in rgba[:3])+(255,))
    assert out.getbbox() and len(out.getcolors(SIZE*SIZE))>8,name
    out.save(RP/'textures/items'/('warland_meteor_'+name+'.png'))
def jaw_sheet():
    """Sixteen frames of the opposing segmented mandibles from the R2 strike study."""
    img=Image.new('RGBA',(512,32))
    def smooth(x):
        x=min(1,max(0,x));return x*x*(3-2*x)
    for i in range(16):
        t=(i+.4)/16*.68;up=smooth(t/.16)-smooth((t-.37)/.31)
        bite=smooth((t-.16)/.115);angle=math.radians(-32+64*bite)
        tile=Image.new('RGBA',(32,32));draw=ImageDraw.Draw(tile)
        for side in (-1,1):
            def pt(x,y):
                a=angle*side
                return (round(16+side*4+x*math.cos(a)-y*math.sin(a)),round(30-(x*math.sin(a)+y*math.cos(a))*up))
            for points,color in [
                ([(-2,0),(2,0),(2,14),(-2,16)],'#75442f'),
                ([(-1,1),(1,2),(1,15),(-1,16)],'#be7537'),
                ([(-2,14),(2,14),(1-side,21),(-2-side*2,20)],'#e79a4b'),
                ([(-1-side*2,19),(2-side,20),(-side*5,24)],'#ffda8c')]:
                draw.polygon([pt(x,y) for x,y in points],fill=color)
        img.paste(tile,(32*i,0))
    img.save(RP/'textures/particle/chitin_mandibles.png')
if __name__=='__main__':
    for line in ['geode','chitin','astral_light','astral_dark']:
        for piece in ['helmet','chestplate','leggings','boots']:
            icon(line+'_'+piece,line+'_armor',False)
            # Iconos de armadura del equipo (WARLAND 0.8.104, 16x16): sustituyen a la rasterización propia.
            team=Path(__file__).resolve().parents[1]/'assets/iconos_armadura_equipo'/('warland_meteor_'+line+'_'+piece+'.png')
            if team.exists():shutil.copyfile(team,RP/'textures/items'/team.name)
    for name in ['telluric_hammer','chitin_staff']:icon(name,name,True)
    jaw_sheet()
