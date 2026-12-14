"""Vanilla, static scenery around the market. All coordinates relative to its centre."""
import json
from build_market_island import DEST, structure

OAK='dark_oak_planks'
POST='dark_oak_fence'
RIM='dark_oak_slab'
BRASS='gold_block'
TEAL='warped_planks'
MINT='prismarine_bricks'
LIGHT='shroomlight'
STONE='deepslate_bricks'
DARK='polished_blackstone_bricks'

def dirigible():
    # Cross-sections taper into the prow. The shell surrounds an empty gas bag.
    hull={}
    for x,r in enumerate([1,2,2,3,3,3,3,3,3,3,3,3,3,2,2,1]):
        for y in range(-r,r+1):
            for z in range(-r,r+1):
                if y*y+z*z>r*(r+1):continue
                band=['warped_planks','cyan_wool','blue_wool','white_wool','white_wool',
                      'cyan_wool','blue_wool','white_wool','white_wool','cyan_wool',
                      'blue_wool','white_wool','white_wool','cyan_wool','blue_wool','warped_planks'][x]
                hull[x-7,y,z]=band
    b={p:t for p,t in hull.items() if any((p[0]+u,p[1]+v,p[2]+w) not in hull
       for u,v,w in ((0,1,0),(0,-1,0),(0,0,1),(0,0,-1),(1,0,0),(-1,0,0)))}
    # Golden nose, tail rudder and two horizontal fins.
    b[9,0,0]=BRASS
    for x,h in [(-10,4),(-9,4),(-8,3),(-7,2)]:
        for y in range(-1,h+1):b[x,y,0]=BRASS if y==h else TEAL if y else OAK
        for z in range(-h,h+1):b[x,0,z]=BRASS if abs(z)==h else 'blue_wool'
    for x in range(-7,9):
        r=max(z for u,y,z in hull if u==x and y==0)
        for s in [-1,1]:b[x,0,r*s]=BRASS if x in (-7,-3,0,4,8) else 'spruce_planks'
    # Suspended gondola, bracing spars, portholes and running lights.
    for x in range(-5,6):
        for z in range(-1,2):
            b[x,-6,z]=OAK
            if abs(x)<5:b[x,-7,z]=BRASS if abs(x)==4 else 'spruce_planks'
            if abs(x)<4:b[x,-8,z]=OAK
        for s in [-1,1]:
            if abs(x)<4:b[x,-6,s]=LIGHT if x%2==0 else 'stripped_dark_oak_log'
            if abs(x)<5:b[x,-5,s]=RIM
            if x in [-4,0,4]:
                for y in range(-6,-1):b[x,y,2*s]=POST
                b[x,-7,2*s]=OAK
                b[x,-8,2*s]=LIGHT if x else BRASS
    for x in (-6,6):
        b[x,-6,0]=OAK
        b[x,-5,0]=BRASS
        b[x,-5,1]=b[x,-5,-1]=OAK
        for y in (-4,-3,-2):b[x,y,0]=POST
    return b

def islet(large):
    b={}
    # Broken basalt point below the lighter stone and moss terraces.
    radius=3 if large else 2
    for y in range(-2*radius-1,1):
        r=max(0,radius-(-y)//2)
        for x in range(-r,r+1):
            for z in range(-r,r+1):
                if abs(x)+abs(z)>r+r//2:continue
                key=abs(x*3+y*13-z*7)
                rock=[DARK,STONE,'polished_basalt','deepslate'][key%4]
                if y==-1:rock='polished_andesite' if key%4 else STONE
                if y==0:rock='moss_block' if key%3 else 'tuff'
                b[x,y,z]=rock
    b[0,-2*radius-2,0]='sea_lantern'
    for x,z,h in [(radius,0,2),(-radius,1,1),(1,radius,3),(-1,-radius,2)]:
        for y in range(-h,0):b[x,y,z]='moss_block'
    if not large:
        b[0,1,0]='stripped_dark_oak_log'
        b[0,2,0]=LIGHT
        for x in range(-1,2):
            for z in range(-1,2):b[x,3,z]=TEAL
        b[0,4,0]=MINT
        b[0,5,0]=BRASS
        return b
    for x in range(-2,3):
        for z in range(-2,3):
            r=max(abs(x),abs(z))
            if r<=1:
                b[x,1,z]=OAK
                for y in (2,3):
                    if abs(x)==abs(z)==1:b[x,y,z]=POST
                    elif x==z==0:b[x,y,z]=LIGHT
            b[x,6-r,z]=MINT if r==1 else TEAL
            if abs(x)==abs(z)==2:b[x,5,z]=BRASS
            elif r==2:b[x,3,z]=RIM
    b[0,7,0]=BRASS
    b[0,8,0]=POST
    b[0,9,0]='lantern'
    for s in (-1,1):
        b[s*3,1,0]=b[s,1,s*3]='azalea'
        b[s*2,1,s*2]=LIGHT
    return b

def beacon():
    # A small paper sky lantern with a dark cap, translucent gold sides and a tassel.
    b={(0,-3,0):BRASS,(0,-2,0):POST,(0,2,0):BRASS}
    for x in range(-1,2):
        for z in range(-1,2):
            corner=abs(x)==abs(z)==1
            b[x,-1,z]=OAK
            b[x,1,z]=TEAL
            b[x,0,z]=POST if corner else 'orange_stained_glass' if x or z else LIGHT
    return b

shapes={'aeronave':dirigible(),'mirador':islet(True),'islote':islet(False),'farol':beacon()}
layout=[
    ('aeronave',-26,33,-27),
    ('mirador',28,29,-25),('mirador',-33,4,-5),('mirador',11,7,34),
    ('islote',-36,13,-37),('islote',36,6,-9),('islote',32,13,14),
    ('islote',-28,14,24),('islote',-9,2,33),
    ('farol',-9,31,-37),('farol',11,34,-36),('farol',35,18,-7),
    ('farol',-32,14,6),('farol',-18,9,30),('farol',24,5,28),
]
def bounds(b):
    return tuple(map(min,zip(*b))),tuple(map(max,zip(*b)))

def parts():
    for name,dx,dy,dz in layout:
        yield name,{(x+dx,y+dy,z+dz):tile for (x,y,z),tile in shapes[name].items()}

def model(name):
    tiles=shapes[name]
    lo,hi=bounds(tiles)
    return structure(tiles,lo,tuple(b-a+1 for a,b in zip(lo,hi)))

def blueprint():
    entries=[['warland:mercado_'+name,*bounds(b)] for name,b in parts()]
    return ('// Generated by tools/build_market_sky.py. Inclusive corners relative to MARKET.\n'
            +'export const scenery=[\n'+',\n'.join(json.dumps(r,separators=(',',':')) for r in entries)+'\n];\n')

if __name__=='__main__':
    for name in shapes:
        (DEST.parent/('mercado_'+name+'.mcstructure')).write_bytes(model(name))
    (DEST.parents[2]/'scripts/market-sky.js').write_text(blueprint(),encoding='utf8',newline='\n')
    print(len(layout),sum(len(b) for _,b in parts()))
