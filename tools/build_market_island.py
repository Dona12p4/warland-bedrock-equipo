"""Bedrock little-endian structure. Axes are local to the central plaza."""
from pathlib import Path
import math,struct,collections,json
ROOT=Path(__file__).resolve().parents[1]
DATA=json.loads((ROOT/'tools/mercado-cubos.json').read_text('utf8'))
DEST=ROOT/'packs/behavior_packs/WARLAND_BP/structures/warland/mercado.mcstructure'
cells={}
def put(x,y,z,block):
    assert -21<=x<=21 and -12<=y<=13 and -16<=z<=16,(x,y,z)
    cells[x,y,z]=block
def span(x,y,z,until,block):
    for j in range(y,until+1):put(x,j,z,block)
def edge(x,z):return abs(x)<=21 and abs(z)<=16 and abs(x)+abs(z)<=31
floor={'sand':'smooth_sandstone','wall':'stonebrick','path':'polished_andesite','gray':'stone','pale':'smooth_stone','slate':'deepslate_bricks'}
for group,x,y,z,w,h,d,key,ang in DATA['elements']:
    if group!=1 or y!=-.52:continue
    rim=not all(edge(x+i,z+j) for i,j in ((0,1),(0,-1),(1,0),(-1,0)))
    put(x,-1,z,floor[key])
    if rim:
        put(x,-2,z,'gold_block')
        put(x,-3,z,'polished_blackstone_bricks')
        put(x,0,z,'stone_brick_slab')
        span(x,1,z,3,'barrier')
    else:
        f=max(abs(x)/21,abs(z)/16,(abs(x)+abs(z))/31)
        a=(x//2*143+z//2*347)%19
        depth=2+int(7*(1-f))+a%3
        span(x,-depth,z,-2,['deepslate','polished_basalt','tuff','blackstone'][a%4])
        if a%7==0 and x%2==0 and z%2==0:
            put(x,-depth-1,z,'gold_block');put(x,-depth-2,z,'sea_lantern')
# Real 1/2-block steps from the courtyard. Storefronts have a solid footprint.
for x in range(-15,16):
    for z in range(-13,0):
        put(x,0,z,'smooth_stone_slab' if z==-1 else 'stonebrick')
        if z<=-3:put(x,1,z,'smooth_stone_slab')
        if z<=-4 and (abs(x)<=6 or abs(x)<=14 and z>=-9):
            height=6 if abs(x)<=6 else 4
            span(x,2,z,height,'barrier')
    put(x,0,-14,'stonebrick')
    put(x,0,-15,'smooth_stone_slab')
for x in (-15,-7,7,15):
    put(x,1,-1,'barrier')
for x,z in [(12,14),(19,5),(17,-10)]:
    for s in (-1,1):span(x*s,0,z,4,'barrier')
for x in range(14,21):
    for z in range(-6,3):
        u=(x-17.75)*math.cos(.72)+(z+2.05)*math.sin(.72)
        v=-(x-17.75)*math.sin(.72)+(z+2.05)*math.cos(.72)
        if abs(u)<=2.8 and -1.6<=v<=2.24:
            put(x,0,z,'smooth_stone_slab' if v>1.13 else 'smooth_sandstone')
            if -1.6<v<-.76 or abs(u)>1.65 and abs(v)<.6:span(x,1,z,6,'barrier')
            elif abs(v)<.65:span(x,1,z,5,'light_block_15')
for x,y,z in DATA['lamps']+[[0,6,-2],[0,9,-1],[0,4,-3],[-11,4,-3],[11,4,-3],[0,1,7],[10,2,5],[-10,2,5]]:
    x,y,z=round(x),round(y+.5),round(z)
    for i,j in [(0,0),(0,1),(-1,0),(1,0),(0,-1)]:
        if edge(x+i,z+j) and (x+i,y,z+j) not in cells:
            put(x+i,y,z+j,'light_block_14');break
# Retain the V1 coordinates as the exact source of the one-time in-place upgrade.
legacy=dict(cells)
cells={p:t for p,t in legacy.items() if p[1]<0}
GATE='warland:umbral_lobby_tienda'
def line(x0,x1,y,z,block):
    for x in range(x0,x1+1):put(x,y,z,block)

# An inlaid compass, a low rail and perimeter lanterns. No invisible walls.
for x in range(-21,22):
    for z in range(-16,17):
        if not edge(x,z):continue
        if not all(edge(x+i,z+j) for i,j in ((0,1),(0,-1),(1,0),(-1,0))):
            if (abs(x),abs(z)) in {(21,0),(21,9),(15,16),(8,16),(0,16),(18,13)}:
                span(x,0,z,1,'polished_blackstone_bricks')
                put(x,2,z,'lantern')
            else:put(x,0,z,'dark_oak_fence')
        if abs(x)<=5 and 2<=z<=12:
            u,v=abs(x),abs(z-7)
            if u+v==5:put(x,-1,z,'polished_blackstone_bricks')
            elif u+v<=4:
                if u==v==0:tile='sea_lantern'
                elif min(u,v)==0:tile='gold_block'
                elif max(u,v)<=1:tile='warped_planks'
                else:tile='smooth_sandstone'
                put(x,-1,z,tile)
# The three original entrances remain reachable from the south in half-block rises.
for x in range(-15,16):
    for z in range(-13,0):
        put(x,0,z,'smooth_stone_slab' if z==-1 else 'stonebrick')
        if z<=-3:put(x,1,z,'smooth_stone_slab' if z==-3 else 'spruce_planks')
    put(x,0,-14,'stonebrick')
    put(x,0,-15,'smooth_stone_slab')

def stall(mid,w,eave,colors):
    # Solid shop counters. Shopkeeper feet are at y=2, one cell behind the counter.
    for x in range(mid-w,mid+w+1):
        u=abs(x-mid)
        put(x,2,-4,'chiseled_sandstone' if u==0 else 'spruce_planks')
        put(x,2,-9,'dark_oak_planks')
        for y in range(3,eave):
            tile='spruce_planks'
            if u<w and y in (3,4):tile='bookshelf' if u%2 else 'chiseled_sandstone'
            if u==0 and y==4:tile='sea_lantern'
            put(x,y,-9,tile)
        for z in range(-8,-4):
            if u==w:put(x,2,z,'spruce_planks')
    for sign in [-1,1]:
        for z in [-4,-9]:
            x=mid+sign*w
            span(x,2,z,eave,'stripped_dark_oak_log')
            put(x,2,z,'polished_blackstone_bricks')
            put(x,eave-1,z,'gold_block')
        put(mid+sign*(w-1),3,-4,'lantern')
    for y in [3,eave-1]:
        for sign in (-1,1):
            for z in range(-8,-4):
                put(mid+sign*w,y,z,'dark_oak_planks' if y==eave-1 else 'dark_oak_fence')
    # Stepped awnings with a thick contrasting hem and a wooden ridge.
    for x in range(mid-w,mid+w+1):
        u=abs(x-mid)
        for z in range(-10,-2):
            band=min(z+10,-3-z)
            y=eave+min(2,band)
            color=colors[u%2] if mid else ('warped_planks' if band<2 else 'prismarine_bricks')
            put(x,y,z,color)
            if band==0 and u==w:put(x,y+1,z,'gold_block')
            if band==0 and (u%2==0 or u==w):put(x,y-1,z,color)
            if band==1:put(x,y-1,z,'dark_oak_planks')
            if band==2:put(x,y-1,z,'spruce_planks')
            if band==3:put(x,y+1,z,'dark_oak_slab')
    for s in [-1,1]:
        x=mid+s*w
        put(x,eave+3,-6,'gold_block')
        put(x,eave+4,-6,'lantern')
stall(-11,3,6,['red_wool','white_wool'])
stall(0,6,7,['warped_planks','prismarine_bricks'])
stall(11,3,6,['purple_wool','magenta_wool'])
for sign in [-1,1]:
    for z in (-5,-8):
        x=sign*7
        put(x,2,z,'moss_block');put(x,3,z,'azalea')
    for x,z in ((sign*12,13),(sign*18,7),(sign*17,-10)):
        span(x,0,z,1,'polished_blackstone_bricks')
        span(x,2,z,3,'dark_oak_fence')
        put(x,4,z,'sea_lantern');put(x,5,z,'dark_oak_slab')

# Straight return arch. Only the existing walk-through golden gate occupies the opening.
# x=17..19; z=-3 and -1 are deliberately empty. The closest shop ends at x=14.
for x in range(16,21):
    for z in range(-5,2):
        slab=z in (-5,1)
        put(x,0,z,'smooth_stone_slab' if slab else 'smooth_sandstone')
    if x in (16,20):
        for y,block in enumerate(['chiseled_sandstone','sea_lantern','smooth_quartz','smooth_quartz','gold_block','chiseled_sandstone'],1):
            put(x,y,-2,block)
        for z in (-3,-1):
            put(x,1,z,'smooth_quartz')
            put(x,2,z,'lantern')
    else:
        span(x,1,-2,5,GATE)
        put(x,6,-2,'sea_lantern' if x==18 else 'smooth_quartz')
line(16,20,7,-2,'polished_blackstone_bricks')
line(17,19,8,-2,'gold_block')
put(18,9,-2,'lantern')

def upgrade():
    """Run-length spans along X. Only exact previous cells are eligible for conversion."""
    runs=[]
    for x,y,z in sorted(set(cells)|set(legacy),key=lambda p:(p[1],p[2],p[0])):
        was=legacy.get((x,y,z),'air')
        now=cells.get((x,y,z),'air')
        if was==now:continue
        if runs and runs[-1][1]+1==x and runs[-1][2:]==[y,z,was,now]:
            runs[-1][1]=x
        else:runs.append([x,x,y,z,was,now])
    names=sorted({t for r in runs for t in r[-2:]})
    ids=[t if ':' in t else 'minecraft:'+t for t in names]
    data=[r[:4]+[names.index(t) for t in r[-2:]] for r in runs]
    return ('// Generated by tools/build_market_island.py. x0,x1,y,z,old,new.\n'
            +'export const palette='+json.dumps(ids,separators=(',',':'))+';\n'
            +'export const spans=[\n'+',\n'.join(json.dumps(r,separators=(',',':')) for r in data)+'\n];\n')

def i(n):return struct.pack('<i',n)
def s(text):
    a=text.encode('utf8');return struct.pack('<H',len(a))+a
def tag(kind,name,b):return bytes([kind])+s(name)+b
def compound(name,body):return tag(10,name,body+b'\0')
def seq(kind,values):return bytes([kind])+i(len(values))+b''.join(values)
def ints(values):return seq(3,[i(n) for n in values])
def encode():
    return structure(cells,(-21,-12,-16),(43,26,33))

def structure(cells,origin,dim):
    """Encode a sparse build. Unspecified voxels are never written as air."""
    ox,oy,oz=origin
    palette=sorted(set(cells.values()))
    ind=[-1]*math.prod(dim)
    for (x,y,z),k in cells.items():
        assert all(0<=n-o<d for n,o,d in zip((x,y,z),origin,dim))
        ind[((x-ox)*dim[1]+y-oy)*dim[2]+z-oz]=palette.index(k)
    blocks=[tag(8,'name',s(k if ':' in k else 'minecraft:'+k))+compound('states',b'')+tag(3,'version',i(18168865))+b'\0' for k in palette]
    palette_data=compound('palette',compound('default',tag(9,'block_palette',seq(10,blocks))+compound('block_position_data',b'')))
    body=tag(9,'block_indices',seq(9,[ints(ind),ints([-1]*len(ind))]))+tag(9,'entities',seq(10,[]))+palette_data
    result=tag(3,'format_version',i(1))+tag(9,'size',ints(dim))+compound('structure',body)+tag(9,'structure_world_origin',ints([0,0,0]))
    return compound('',result)
if __name__=='__main__':
    DEST.parent.mkdir(parents=True,exist_ok=True)
    DEST.write_bytes(encode())
    (DEST.parents[2]/'scripts/market-upgrade.js').write_text(upgrade(),encoding='utf8',newline='\n')
    print(len(cells),collections.Counter(cells.values()))
