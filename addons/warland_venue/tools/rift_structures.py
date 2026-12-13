"""Build the Bedrock chamber, ground fissure (R4) and ancient crystal.

Coordinates use the preview origins: chamber floor at y=0, rift surface at y=0.
Only authored cells are written. Unused volume uses structure-void indices.
"""
import json
import math
import struct
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
BP, RP = ROOT / 'behavior_packs', ROOT / 'resource_packs'
NS = 'warland_venue'
STONE = 'polished_deepslate'
BRICK = 'deepslate_bricks'
CRACK = 'cracked_deepslate_bricks'
TILE = 'deepslate_tiles'
CARVED = 'chiseled_deepslate'
EXPLORATION_CHESTS = {'provisions': (-7,0,-20), 'materials': (12,0,0)}
SEAL_SWITCH = (-10, 8, -19)
SEAL_DOOR = (-6, 0, -16)
HERALD_GATE_Z = -15


def noise(x, z, seed=0):
    h = ((x + 67) * 374761393 + (z + 93) * 668265263 + (seed + 131) * 2246822519) & 0xffffffff
    h = ((h ^ (h >> 13)) * 1274126177) & 0xffffffff
    return ((h ^ (h >> 16)) & 0xffffffff) / 2**32


def string(s):
    data = s.encode()
    return struct.pack('<H', len(data)) + data


def nbt(value):
    if isinstance(value, bool):
        return 1, struct.pack('b', value)
    if isinstance(value, int):
        return 3, struct.pack('<i', value)
    if isinstance(value, str):
        return 8, string(value)
    if isinstance(value, list):
        if not value:
            return 9, bytes(5)
        if type(value[0]) is int:
            return 9, b'\x03' + struct.pack('<i', len(value)) + struct.pack(f'<{len(value)}i', *value)
        kind = nbt(value[0])[0]
        return 9, bytes([kind]) + struct.pack('<i', len(value)) + b''.join(nbt(v)[1] for v in value)
    payload = bytearray()
    for key, v in value.items():
        kind, data = nbt(v)
        payload.extend(bytes([kind]) + string(key) + data)
    return 10, bytes(payload) + b'\0'


class Structure:
    def __init__(self, origin, size):
        self.origin, self.size = origin, size
        self.cells = {}

    def put(self, x, y, z, block, **states):
        assert all(a <= v < a + n for v, a, n in zip((x, y, z), self.origin, self.size)), (x, y, z)
        self.cells[x, y, z] = (block if ':' in block else 'minecraft:' + block, tuple(sorted(states.items())))

    def box(self, x0, y0, z0, x1, y1, z1, block, **states):
        for x in range(x0, x1 + 1):
            for y in range(y0, y1 + 1):
                for z in range(z0, z1 + 1):
                    self.put(x, y, z, block, **states)

    def write(self, name):
        palette = sorted(set(self.cells.values()))
        lut = {block: i for i, block in enumerate(palette)}
        sx, sy, sz = self.size
        indices = [-1] * (sx * sy * sz)
        for p, block in self.cells.items():
            x, y, z = [v - a for v, a in zip(p, self.origin)]
            indices[(x * sy + y) * sz + z] = lut[block]
        file = BP / 'structures' / NS / (name + '.mcstructure')
        file.parent.mkdir(parents=True, exist_ok=True)
        blocks = [{'name': key, 'states': dict(states), 'version': 18168865} for key, states in palette]
        tree = {'format_version': 1, 'size': list(self.size), 'structure': {
            'block_indices': [indices, [-1] * len(indices)], 'entities': [],
            'palette': {'default': {'block_palette': blocks, 'block_position_data': {}}}},
            'structure_world_origin': [0, 0, 0]}
        file.write_bytes(b'\x0a\x00\x00' + nbt(tree)[1])
        print(name, self.size, len(self.cells), 'cells;', len(palette), 'permutations')


def northern_gallery(s):
    """A traversable triforium: two side chapels, a shared passage, and a view back into the arena."""
    # Seal all six sides of the addition, including where the original vault has chamfered corners.
    s.box(-12,6,-21,12,12,-14,BRICK)
    s.box(-11,7,-20,11,11,-17,'air')
    s.box(-11,7,-16,-5,11,-15,'air')
    s.box(5,7,-16,11,11,-15,'air')
    for center in (-8,8):
        s.box(center-1,7,-14,center+1,9,-14,'air')
        s.put(center,10,-14,'air')
        # Enter either chapel from the landing and leave through the rear passage.
        for z in range(-20,-13):
            s.put(center,6,z,'polished_andesite')
        for x in (center-2,center+2):
            s.box(x,7,-14,x,9,-14,'polished_tuff')
            s.put(x,10,-14,'chiseled_tuff_bricks')
        s.box(center-1,11,-14,center+1,11,-14,'tuff_bricks')
    for x in range(-11,12):
        s.put(x,6,-19,'polished_tuff' if x%4 else 'chiseled_tuff_bricks')
    # Warm, timber-braced overgrown chamber in the west, mineral-cut stone in the east.
    for x in (-11,-5):
        s.box(x,7,-20,x,11,-20,'stripped_dark_oak_log')
    s.box(-11,11,-20,-5,11,-20,'dark_oak_planks')
    s.box(-10,7,-20,-9,8,-20,'moss_block')
    s.put(-10,9,-20,'azalea')
    s.put(-8,10,-20,'lantern',hanging=True)
    for x in (6,10):
        s.box(x,7,-20,x,9,-20,'smooth_basalt')
        s.put(x,10,-20,'amethyst_block')
    s.put(8,8,-21,'sea_lantern')
    s.put(8,8,-20,'purple_stained_glass')
    s.put(8,10,-20,'soul_lantern',hanging=True)
    s.put(8,11,-20,'chiseled_tuff_bricks')
    for x in (-3,3):
        s.put(x,11,-19,'lantern',hanging=True)
    # A tall, pointed window lights the gallery from the front. The lower slit
    # actually opens into the rear passage; it can be seen from either side.
    for x in range(-4,5):
        half=abs(x)
        peak=20-half
        for y in range(7,peak+1):
            if half==4 or y==peak:
                s.put(x,y,-14,'chiseled_tuff_bricks' if y in (7,13,peak) else 'polished_tuff')
            elif y>=13:
                s.put(x,y,-15,'sea_lantern' if half==0 or y==peak-1 else 'amethyst_block')
                s.put(x,y,-14,'light_blue_stained_glass' if half<=1 else 'purple_stained_glass')
            elif y in (8,9,10):
                s.box(x,y,-17,x,y,-14,'air')
            else:
                s.put(x,y,-14,'polished_deepslate')
    s.box(-3,7,-15,3,7,-15,'iron_bars')
    # Three arches carry the gallery, with clear passages at ground level.
    for x in (-10,-4,3,10):
        s.box(x,0,-11,x,5,-11,'polished_tuff')
        s.put(x,0,-11,CARVED)
        s.box(x-1,4,-11,x+1,4,-11,'tuff_bricks')
        s.box(x-2,5,-11,x+2,5,-11,'tuff_bricks')
    for x in (-7,0,7):
        s.put(x,5,-11,'lantern',hanging=True)
    # Keep the balustrade anchored to the balcony beneath it.
    s.box(-10,6,-10,9,6,-10,'polished_tuff')
    for x in (-10,-5,0,5,9):
        s.put(x,7,-10,CARVED)


def mark_routes(s,roof):
    """Light the decisions: the stairs, the turning landings, and the return gate."""
    # Alternating ashlar and inlays at floor level keep the combat lanes flat.
    for x in range(-12,13):
        for z in range(-11,11):
            ring=max(abs(x+.5),abs(z+1.5))
            if ring in (4.5,5.5):
                s.put(x,-1,z,'polished_tuff' if ring==4.5 else STONE)
            if (abs(x) in (8,9) and -8<=z<=8) or (abs(x)<=8 and z in (5,6)):
                s.put(x,-1,z,'polished_tuff' if (x+z)%4 else 'chiseled_tuff_bricks')
    for x,z in ((-9,-8),(9,-8),(-9,6),(9,6),(-4,5),(4,5)):
        s.put(x,-1,z,'verdant_froglight')
        if s.cells[x,0,z][0]=='minecraft:air':
            s.put(x,0,z,'cyan_carpet')
    # The west stair has warm timber arches; the east arcade has basalt and soul lanterns.
    for left in (True,False):
        wall=-15 if left else 14
        newel=-11 if left else 10
        column='stripped_dark_oak_log' if left else 'polished_basalt'
        beam='dark_oak_planks' if left else 'tuff_bricks'
        lamp='lantern' if left else 'soul_lantern'
        for z,top in ((-6,12),(1,15),(8,18)):
            low=top-5
            s.box(wall,low,z,wall,top,z,column)
            s.box(min(wall,newel),top,z,max(wall,newel),top,z,beam)
            s.put(newel,top-1,z,beam)
            s.put(newel,top-2,z,lamp,hanging=True)
        for z,top in ((-4,7),(5,3)):
            # Step-side lamps at eye level above the inner flight.
            x=-8 if left else 7
            s.box(x,0,z,x,top,z,STONE)
            s.put(x,top+1,z,lamp,hanging=False)
        # Piers in the high vault mark the scale of the room. The shafts
        # thicken toward the ceiling so they do not steal stair or arena space.
        for z in (-10,-3,4,11):
            for n in range(3):
                x=wall+(n if left else -n)
                spring=roof(x)-5+n
                s.box(x,spring,z,x,roof(x)-2,z,'tuff_bricks' if n==1 else STONE)
        # A lit turning point joins the descending stair to the north loop.
        s.put(wall,8,-8,'ochre_froglight' if left else 'pearlescent_froglight')
        s.put(wall,9,-8,'oxidized_copper_grate')
    # Mark the broken span by its crossbeams and the exposed ends of the joists.
    for x in (-12,-6,1,6,12):
        height=15 if x<3 or x>=12 else 16
        s.box(x,height-2,10,x,height-2,12,'stripped_dark_oak_log',pillar_axis='z')
        s.put(x,height-3,10,'iron_chain',pillar_axis='y')
        s.put(x,height-4,10,'lantern',hanging=True)
    # At the portal pad the warm gable can be recognized from the arena floor.
    for x in (-11,-7):
        s.box(x,15,13,x,17,13,'polished_tuff')
        s.put(x,17,12,'ochre_froglight')
    s.box(-11,18,13,-7,18,13,'chiseled_tuff_bricks')
    s.box(-10,19,13,-8,19,13,'cut_copper')
    s.put(-9,20,13,'waxed_oxidized_cut_copper')
    # A material seam and a pool of light suggest each discovery at ground level.
    s.put(-6,-1,-15,'moss_block')
    s.put(-7,2,-15,'lantern',hanging=True)
    s.put(-7,3,-15,'dark_oak_planks')
    s.put(14,2,4,'budding_amethyst')
    s.put(12,2,4,'pearlescent_froglight')



def hide_chests(s):
    # West: a recessed button in the overgrown chapel releases a two-block seam below.
    s.put(*SEAL_SWITCH,'stone_button',facing_direction=3,button_pressed_bit=False)
    s.put(-10,7,-20,CARVED)
    s.box(-6,0,-16,-5,2,-16,BRICK)
    s.box(-6,0,-16,-6,1,-16,CRACK)
    s.put(-6,2,-16,CARVED)
    s.box(-6,0,-15,-6,1,-15,'air')
    # East: close the old door. A shaft is accessible only from the outer
    # flight. Its two bottom cells lead sideways into the chamber.
    s.box(13,0,4,13,2,4,CRACK)
    s.box(13,0,-1,15,10,1,BRICK)
    s.box(13,0,0,13,1,0,'air')
    for y in range(11):
        s.put(14,y,0,'ladder',facing_direction=4)
    # Restore the outermost tread where the shaft enclosure meets the flight.
    for z in (-1,0,1):
        top=15-(9-z)*.5
        y=math.ceil(top)-1
        s.box(13,7,z,13,11,z,'air')
        s.put(13,y,z,'deepslate_tile_slab' if top%1 else TILE,
              **({'minecraft:vertical_half':'bottom'} if top%1 else {}))
    s.box(13,7,0,13,9,0,BRICK)
    s.put(14,10,1,'chiseled_tuff_bricks')
    s.put(15,11,0,'budding_amethyst')
    s.put(14,2,4,CRACK)
    s.put(12,2,4,CRACK)


def altar(s):
    # Three concentric half-step courses. Inlays occupy the same height
    # as neighbouring stone, including the four cells directly below the gem.
    for x in range(-4,4):
        for z in range(-5,3):
            dx,dz=abs(x+.5),abs(z+1.5)
            if dx+dz>5:
                continue
            radius=max(dx,dz)
            if radius==3.5:
                s.put(x,0,z,'deepslate_tile_slab',**{'minecraft:vertical_half':'bottom'})
            elif radius==2.5:
                s.put(x,0,z,'chiseled_tuff_bricks' if min(dx,dz)==.5 else STONE)
            else:
                s.put(x,0,z,'sea_lantern' if min(dx,dz)==.5 else STONE)
                s.put(x,1,z,'oxidized_cut_copper_slab' if dx==dz==.5 else 'polished_deepslate_slab',
                      **{'minecraft:vertical_half':'bottom'})


def chamber():
    s = Structure((-16, -1, -21), (32, 25, 37))
    def inside(x, z):
        return -16 <= x < 16 and -16 <= z < 16 and abs(x + .5) + abs(z + .5) <= 26
    def roof(x):
        return 14 + math.floor(10 * math.sqrt(1 - ((x + .5) / 16)**2))
    def deck(x, z, top, solid=TILE, slab='deepslate_tile_slab'):
        y = math.ceil(top) - 1
        if top % 1:
            s.put(x, y, z, slab, **{'minecraft:vertical_half': 'bottom'})
        else:
            s.put(x, y, z, solid)
    for x in range(-16, 16):
        for z in range(-16, 16):
            if not inside(x, z):
                continue
            rim = any(not inside(x + dx, z + dz) for dx, dz in ((1,0), (-1,0), (0,1), (0,-1)))
            ytop = roof(x)
            s.put(x, -1, z, CARVED if abs(x) == 6 or abs(z + 1) == 6 else TILE)
            for y in range(ytop):
                material = 'air'
                if rim:
                    material = CRACK if noise(x+y,z,y)>.78 else BRICK
                    if y < 14 and abs(x+.5)+abs(z+.5)>21 and math.sin(y*.58+z*.36+x*.2)+noise(x,z,y)>.98:
                        material = 'moss_block'
                s.put(x,y,z,material)
            lower = roof(x + (1 if x > 0 else -1)) if -15 <= x <= 14 else ytop
            for y in range(min(ytop,lower), ytop+1):
                s.put(x,y,z,STONE)
            if z in (-10,-3,4,11):
                s.put(x,ytop-1,z,CARVED)
                s.put(x,ytop-2,z,STONE)
            elif noise(x,z,44)>.969 and 4 < abs(x) < 13 and abs(z)<13:
                n=2+int(noise(z,x)*3)
                for i in range(n):
                    s.put(x,ytop-i-1,z,'pointed_dripstone',hanging=True,
                          dripstone_thickness='tip' if i==n-1 else 'frustum' if i==n-2 else 'middle')
    for side in (-1,1):
        for z in (-10,-3,4,11):
            x = -15 if side<0 else 14
            s.box(x,0,z,x,14,z,STONE)
            for y in (0,6,13):
                s.put(x,y,z,CARVED)
    # Landings and two flights per side. Half-step increments also work without auto-jump.
    s.box(-11,6,-13,10,6,-11,BRICK)
    s.box(-10,7,-10,9,7,-10,'iron_bars')
    for side in (-1,1):
        outer, inner = (-14,-11) if side < 0 else (11,8)
        s.box(outer,6,-13,outer+2,6,8,BRICK)
        s.box(inner,6,-7,inner+2,6,-6,CARVED)
        for z in (-8,8):
            s.box(side*13,0,z,side*13,5,z,BRICK)
        for i in range(16):
            for x in range(outer,outer+3):
                deck(x,9-i,15-i*.5)
        for i in range(14):
            for x in range(inner,inner+3):
                deck(x,-5+i,7-i*.5,CRACK,'deepslate_brick_slab')
        for z in (-9,1,8):
            s.put(outer+(2 if side>0 else 0),7,z,'soul_torch',torch_facing_direction='top')
    for x in range(-14,14):
        if x in (3,4):
            continue
        top = 16.5 if 5<=x<=9 else 16 if x==10 else 15.5 if x==11 else 15
        for z in range(10,13):
            deck(x,z,top,'dark_oak_planks','dark_oak_slab')
        if -11<x<11 and x not in (2,5):
            for z in (10,12):
                s.put(x,math.ceil(top),z,'iron_bars')
    s.box(-11,14,13,-7,14,14,TILE)
    s.box(-10,15,14,-7,18,14,'obsidian')
    s.box(-9,15,14,-9,17,14,'crying_obsidian')
    # Open an entrance across the southern bridge railing.
    s.box(-10,15,12,-8,17,12,'air')
    for x in (-11,-7):
        s.box(x,15,13,x,17,13,BRICK)
    s.box(-11,18,13,-7,18,13,CARVED)
    # Secret chamber behind the northern portico, with a blind turn.
    s.box(-8,-1,-21,-3,3,-16,CRACK)
    # Compact storeroom with one approach. The rear shelf faces the entrance.
    s.box(-7,0,-20,-5,2,-18,'air')
    s.box(-6,0,-17,-6,2,-17,'air')
    s.box(-6,0,-16,-5,2,-16,'air')
    s.box(-7,-1,-20,-5,-1,-18,'spruce_planks')
    for x in (-8,-4):
        s.box(x,0,-20,x,2,-20,'stripped_spruce_log')
    s.box(-8,3,-20,-4,3,-20,'stripped_spruce_log',pillar_axis='x')
    s.put(-5,0,-20,'bookshelf')
    s.put(-5,1,-20,'spruce_slab',**{'minecraft:vertical_half':'bottom'})
    s.put(-5,0,-19,'stripped_spruce_log',pillar_axis='z')
    s.put(*EXPLORATION_CHESTS['provisions'],'chest',**{'minecraft:cardinal_direction':'south'})
    s.put(-6,2,-20,'lantern',hanging=True)
    # A doorway under the eastern stair; chest accessible from its south side.
    s.box(11,0,-1,14,4,4,CRACK)
    s.box(12,0,0,13,3,3,'air')
    s.box(13,0,4,13,2,4,'air')
    s.put(*EXPLORATION_CHESTS['materials'],'chest',**{'minecraft:cardinal_direction':'south'})
    s.put(12,3,0,'soul_lantern',hanging=True)
    for x in (-8,8):
        for z in (-10,4,11):
            # Hang from an actual rib; offset the bridge lamps to clear the walking lane.
            base=20 if z==11 else 13
            s.box(x,base+1,z,x,roof(x)-3,z,'iron_chain',pillar_axis='y')
            s.put(x,base,z,'soul_lantern',hanging=True)
    for x in (-10,0,9):
        for y in (0,7,13):
            for xx in (x-2,x+2):
                s.box(xx,y,-15,xx,y+3,-15,BRICK)
            s.box(x-2,y+4,-15,x+2,y+4,-15,CARVED)
            if y==0:
                s.box(x-1,y,-15,x+1,y+2,-15,'crying_obsidian')
    for x,z in ((-13,-12),(-14,3),(14,-4),(12,-12),(-9,-14),(9,-14),(12,8),(-11,9)):
        top=11+int(noise(x,z)*3)
        s.put(x,top,z,'moss_block')
        for n in range(1,4):
            s.put(x,top-n,z,'cave_vines_head_with_berries' if n==3 else 'cave_vines_body_with_berries',growing_plant_age=25)
        s.put(x,0,z,'amethyst_cluster',**{'minecraft:block_face':'up'})
    altar(s)
    for x in (-6,6):
        for z in (-6,3):
            s.put(x,0,z,CARVED)
            s.put(x,1,z,'soul_lantern',hanging=False)
    northern_gallery(s)
    mark_routes(s,roof)
    hide_chests(s)
    # A closed recess behind the portico, entirely inside the saved chamber.
    z = HERALD_GATE_Z
    s.box(-2,-1,z-5,2,4,z-1,STONE)
    s.box(-1,0,z-4,1,3,z-1,'air')
    s.box(-1,0,z,1,3,z,CRACK)
    return s


def write_json(path, document, compact=False):
    path.parent.mkdir(parents=True,exist_ok=True)
    path.write_text(json.dumps(document,ensure_ascii=False,indent=None if compact else 2,
                               separators=(',',':') if compact else None)+'\n')


def surface():
    import ast
    source=(ROOT.parent/'previews/grietas_del_vacio/revision_04/portal.mjs').read_text()
    cuts=ast.literal_eval(source.split('const cuts=',1)[1].split(';',1)[0])
    s=Structure((-11,-3,-6),(22,3,12))
    def margin(x,z):
        nearest=100
        for path in cuts:
            for (a,b,wa),(c,d,wb) in zip(path,path[1:]):
                dx,dz=c-a,d-b
                t=max(0,min(1,((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz)))
                nearest=min(nearest,math.hypot(x-a-t*dx,z-b-t*dz)-wa-t*(wb-wa))
        return nearest
    def sample(x,z):
        d=margin(x,z)
        if d<0:
            return (-13-4*min(3,math.floor(-d*4)), 'bed')
        if d<.18: return (-6,'lip')
        if d<.8: return (-4 if noise(math.floor(x),math.floor(z),4)<.36 else -2,'bank')
        return (0,'bank')
    # Each authored surface tile is a physical block. Quarter-block samples
    # preserve the thin tributaries and the glowing strata below the rim.
    geometries=[]
    permutations=[]
    variants={}
    materials={'bank':'deepslate','lip':'crying_obsidian','bed':'warland_venue_rift_current','vein':'amethyst_block'}
    def geometry(columns,layer, x,z):
        form=(tuple(columns),layer)
        if form in variants:
            return variants[form]
        index=len(variants)
        variants[form]=index
        cubes=[]
        heights=[]
        for i,(top,kind) in enumerate(columns):
            base=16*layer
            height=max(0,min(16,top-base))
            heights.append(height)
            if not height: continue
            ix,iz=divmod(i,4)
            # A mineral stratum occupies two pixels under the upper lip. Its
            # vertical faces are selectively fullbright, as in the R4 section.
            splits=[(0,height,kind)]
            if kind=='lip' and layer==-1:
                splits=[(0,max(0,height-4),'lip'),(max(0,height-4),max(0,height-2),'vein'),(max(0,height-2),height,'lip')]
            for low,high,mat in splits:
                if high<=low: continue
                faces={}
                if high==height:
                    faces['up']={'uv':[ix*4,iz*4],'uv_size':[4,4],'material_instance':kind}
                for face in ('east','west','north','south'):
                    faces[face]={'uv':[ix*4,16-high],'uv_size':[4,high-low],'material_instance':mat}
                cubes.append({'origin':[-8+ix*4,low,-8+iz*4],'size':[4,high-low,4],'uv':faces})
        assert 0<len(cubes)<=48
        ident=f'geometry.warland_venue.rift_tile_{index}'
        geometries.append({'description':{'identifier':ident,'texture_width':16,'texture_height':16},
                           'bones':[{'name':'strata','pivot':[0,0,0],'cubes':cubes}]})
        # Use a contiguous broad footing at the median terrain height, never a
        # tall invisible cube spanning the open fissure. Lower layer is solid.
        support=sorted(heights)[7]
        collision={'origin':[-8,0,-8],'size':[16,support,16]} if support else False
        components={'minecraft:geometry':ident,'minecraft:collision_box':collision,'minecraft:selection_box':collision}
        permutations.append({'condition':f"q.block_state('warland_venue:tile') == {index%16} && q.block_state('warland_venue:bank') == {index//16}",
                             'components':components})
        return index
    for x in range(-11,11):
        for z in range(-6,6):
            if margin(x+.5,z+.5)>1.25+noise(x,z)*.45: continue
            cols=[sample(x+(ix+.5)/4,z+(iz+.5)/4) for ix in range(4) for iz in range(4)]
            s.put(x,-3,z,'obsidian')
            for layer in (-2,-1):
                if all(top<=layer*16 for top,_ in cols):
                    s.put(x,layer,z,'air')
                elif all(top>=(layer+1)*16 for top,_ in cols) and layer==-2:
                    s.put(x,layer,z,'crying_obsidian' if margin(x+.5,z+.5)<.2 else STONE)
                else:
                    idx=geometry(cols,layer,x,z)
                    s.put(x,layer,z,NS+':rift_tile',**{NS+':tile':idx%16,NS+':bank':idx//16})
    names={'*':{'texture':'deepslate','render_method':'opaque'}}
    for mat,texture in materials.items():
        names[mat]={'texture':texture,'render_method':'opaque','face_dimming':mat not in ('bed','vein'),'ambient_occlusion':int(mat not in ('bed','vein'))}
    block={'description':{'identifier':NS+':rift_tile','states':{NS+':tile':list(range(16)),NS+':bank':list(range((len(geometries)+15)//16))}},
           'components':{'minecraft:material_instances':names,'minecraft:geometry':'geometry.warland_venue.rift_tile_0',
                         'minecraft:light_dampening':0,'minecraft:light_emission':3,
                         'minecraft:destructible_by_mining':False,'minecraft:destructible_by_explosion':False,
                         'minecraft:movable':{'movement_type':'immovable'}},'permutations':permutations}
    write_json(BP/'blocks/rift_tile.json',{'format_version':'1.26.20','minecraft:block':block})
    write_json(RP/'models/blocks/rift_tiles.geo.json',{'format_version':'1.12.0','minecraft:geometry':geometries},True)
    # Seamless sixteen-frame flow on the bed. Banks keep their vanilla textures.
    frames=16
    sheet=Image.new('RGB',(16,16*frames))
    palette=[(32,12,51),(52,18,78),(85,33,121),(128,54,174),(169,94,211)]
    for f in range(frames):
        for x in range(16):
            for y in range(16):
                theta=2*math.pi/16
                flow=math.sin(theta*(x-f)+1.1*math.sin(theta*y))+.32*math.cos(theta*(2*y+f))
                sheet.putpixel((x,y+f*16),palette[min(4,max(0,math.floor((flow+1.32)*1.89)))])
    texture='textures/blocks/warland_venue_rift_current'
    sheet.save(RP/(texture+'.png'))
    write_json(RP/'textures/flipbook_textures.json',[{'flipbook_texture':texture,'atlas_tile':materials['bed'],
                                                     'ticks_per_frame':3,'blend_frames':True}])
    return s


def ambience_particles():
    for name,colour,radius,speed,count in [
        ('rift_wisp',[.68,.26,1],.50,1.35,5),
        ('core_glint',[.55,1,.86],.12,.24,2)
    ]:
        size='.095' if name=='rift_wisp' else '.065'
        envelope=size+' * math.sin(180 * variable.particle_age / variable.particle_lifetime)'
        components={
            'minecraft:emitter_lifetime_once':{'active_time':.05},
            'minecraft:emitter_rate_instant':{'num_particles':count},
            'minecraft:emitter_shape_disc':{'radius':radius,'plane_normal':[0,1,0],'direction':[0,1,0]},
            'minecraft:particle_lifetime_expression':{'max_lifetime':'math.random(0.85, 1.35)'},
            'minecraft:particle_initial_speed':speed,
            'minecraft:particle_motion_dynamic':{'linear_acceleration':[0,.2,0],'linear_drag_coefficient':.25},
            'minecraft:particle_appearance_billboard':{'size':[envelope,envelope],'facing_camera_mode':'lookat_xyz',
                'uv':{'texture_width':8,'texture_height':8,'uv':[0,0],'uv_size':[8,8]}},
            'minecraft:particle_appearance_tinting':{'color':[*colour,1]}
        }
        write_json(RP/f'particles/{name}.json',{'format_version':'1.10.0','particle_effect':{
            'description':{'identifier':NS+':'+name,'basic_render_parameters':{
                'material':'particles_add','texture':'textures/particle/estela_astral'}},'components':components}})


def crystal():
    ident=NS+':ancient_crystal'
    geo='geometry.warland_venue.ancient_crystal'
    comps={'minecraft:type_family':{'family':['warland_rift_core','irongolem','mob']},
           'minecraft:health':{'max':500,'value':500},
           'minecraft:boss':{'name':'Núcleo Astral','hud_range':36,'should_darken_sky':False},
           'minecraft:persistent':{},'minecraft:collision_box':{'width':1.8,'height':3.12},
           'minecraft:physics':{'has_gravity':False,'has_collision':False},
           'minecraft:knockback_resistance':{'value':1},
           'minecraft:pushable':{'is_pushable':False,'is_pushable_by_piston':False}}
    write_json(BP/'entities/ancient_crystal.json',{'format_version':'1.21.0','minecraft:entity':{
        'description':{'identifier':ident,'is_spawnable':False,'is_summonable':True},'components':comps}})
    material='controller.render.warland_venue.ancient_crystal'
    anim='animation.warland_venue.ancient_crystal'
    write_json(RP/'entity/ancient_crystal.entity.json',{'format_version':'1.10.0','minecraft:client_entity':{'description':{
        'identifier':ident,'materials':{'default':'entity_emissive_alpha'},'textures':{'default':'textures/entity/warland_venue/ancient_crystal'},
        'geometry':{'default':geo},'animations':{'float':anim},'scripts':{'animate':['float']},'render_controllers':[material]}}})
    write_json(RP/'render_controllers/ancient_crystal.render_controllers.json',{'format_version':'1.8.0','render_controllers':{
        material:{'geometry':'Geometry.default','materials':[{'*':'Material.default'}],'textures':['Texture.default']}}})
    # A cube standing on its space diagonal makes six uninterrupted rhombus
    # faces. Stretch the parent along world-up *after* orienting the child;
    # even the narrow end stays closed as the entire gem turns.
    side=18
    height=50
    stretch=height/(math.sqrt(3)*side)
    write_json(RP/'animations/ancient_crystal.animation.json',{'format_version':'1.8.0','animations':{anim:{
        'loop':True,'bones':{'gem':{'rotation':[0,'q.life_time * 13.0',0],
                                    'position':[0,'0.8 * math.sin(q.life_time * 65.0)',0],
                                    'scale':[1,round(stretch,6),1]}}}}})

    from PIL import ImageDraw
    atlas=Image.new('RGBA',(64,64))
    # Each facet has its own highlight, growth band and value range. Draw at
    # native texel density; the colour breaks do not add faces or overdraw.
    colours=['#0b444e','#14606b','#1b7c83','#249794','#35afa5',
             '#55c8b5','#82decb','#b1efdb','#e0fff0']
    face_style=[
        ('north',1,False,False,2), ('east',3,True,False,4),
        ('south',2,False,True,7), ('west',0,True,True,1),
        ('up',3,False,False,0), ('down',1,True,False,5),
    ]
    uv={}
    for n,(name,base,mirror,flip,shift) in enumerate(face_style):
        tile=Image.new('RGBA',(side,side),colours[base+1])
        pen=ImageDraw.Draw(tile)
        def plane(points,index):
            pen.polygon(points,fill=colours[index])
        # Large cleavage planes share a ridge; sparse inclusions in the middle
        # interrupt it. Most of the stone remains a calm field of colour.
        ridge=5+shift//2
        plane([(0,0),(5,0),(ridge+2,6),(ridge,10),(3,15),(0,17)],base+2)
        plane([(0,0),(2,0),(ridge,6),(ridge-2,9),(1,14),(0,14)],base+3)
        plane([(6,17),(ridge+1,11),(16,6+shift//3),(17,3),(17,17)],base)
        pen.line([(ridge+1,8),(ridge-1,11),(ridge-4,13)],fill=colours[base+3])
        if name in ('east','north','up'):
            pen.line([(1,2),(3,4),(4,4)],fill=colours[base+4])
            pen.point((2,2),fill=colours[8])
        # Discontinuous internal growth striations, kept away from shared edges.
        if name in ('south','west','down'):
            pen.line([(8,13),(11,10),(13,10)],fill=colours[base+2])
        if mirror:tile=tile.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
        if flip:tile=tile.transpose(Image.Transpose.FLIP_TOP_BOTTOM)
        # A one-texel gutter on all four sides protects UVs at lower mip levels.
        u=1+(n%3)*20
        v=1+(n//3)*20
        atlas.paste(tile,(u,v))
        for x in range(-1,side+1):
            for y in (-1,side):
                atlas.putpixel((u+x,v+y),tile.getpixel((max(0,min(side-1,x)),max(0,min(side-1,y)))))
        for y in range(side):
            atlas.putpixel((u-1,v+y),tile.getpixel((0,y)))
            atlas.putpixel((u+side,v+y),tile.getpixel((side-1,y)))
        uv[name]={'uv':[u,v],'uv_size':[side,side]}
    center=[0,height/2,0]
    mesh={'origin':[-side/2,(height-side)/2,-side/2],'size':[side,side,side],'uv':uv}
    bones=[{'name':'gem','pivot':center},
           {'name':'crystal','parent':'gem','pivot':center,
            'rotation':[-45,0,round(math.degrees(math.asin(1/math.sqrt(3))),6)],'cubes':[mesh]}]
    # Two splinters turn with the existing stone. They sample the original
    # atlas and have different lengths so the silhouette reads at a distance.
    for name,(x,y,z),width in [('high_shard',(15,31,2),4),('low_shard',(-12,15,-6),3)]:
        bones.append({'name':name,'parent':'gem','pivot':[x,y,z],'rotation':[18,26,-28],
                      'cubes':[{'origin':[x-width/2,y-width,z-width/2],
                                'size':[width,2*width,width],'uv':uv}]})
    write_json(RP/'models/entity/ancient_crystal.geo.json',{'format_version':'1.12.0','minecraft:geometry':[{
        'description':{'identifier':geo,'texture_width':64,'texture_height':64,'visible_bounds_width':4,
                       'visible_bounds_height':5,'visible_bounds_offset':[0,1.55,0]},
        'bones':bones}]},True)
    atlas.save(RP/'textures/entity/warland_venue/ancient_crystal.png')


def verify_chamber(s):
    def clear(x,y,z):
        return s.cells[x,y,z][0]=='minecraft:air'
    def accessible(x,y,z):
        assert not clear(x,math.ceil(y)-1,z),(x,y,z,'floor')
        # Bedrock bottom slabs at fractional floor height occupy the foot block.
        assert all(clear(x,n,z) for n in (math.ceil(y),math.ceil(y)+1)),(x,y,z,'headroom')
    for outer,inner in ((-13,-10),(12,9)):
        for i in range(16):
            accessible(outer,15-i*.5,9-i)
        for i in range(14):
            accessible(inner,7-i*.5,-5+i)
        for x in range(min(outer,inner),max(outer,inner)+1):
            accessible(x,7,-7)
    accessible(-9,15,13)
    for x in range(-12,13):
        if x in (3,4):
            assert clear(x,14,11)
        else:
            top=16.5 if 5<=x<=9 else 16 if x==10 else 15.5 if x==11 else 15
            accessible(x,top,11)
    # The new loop must be continuous and two blocks tall in both directions.
    for x in range(-13,13):
        accessible(x,7,-12)
    for x in (-13,12):
        for z in range(-12,-6):
            accessible(x,7,z)
    for x in (-8,8):
        for z in range(-19,-11):
            accessible(x,7,z)
    for x in range(-8,9):
        accessible(x,7,-19)
    for x,z in ((-6,-15),(-6,-17),(-7,-19),(12,1),(13,0)):
        accessible(x,0,z)
    for x,z in ((-6,-9),(6,7),(-6,5),(6,-9)):
        accessible(x,0,z)
    for x,z in ((-6,-18),(-6,-19),(-7,-19)):
        accessible(x,0,z)
    assert clear(-7,1,-20) and s.cells[-5,0,-20][0]=='minecraft:bookshelf'
    assert s.cells[SEAL_SWITCH][0]=='minecraft:stone_button'
    assert all(s.cells[-6,y,-16][0]=='minecraft:'+CRACK for y in (0,1))
    assert all(s.cells[13,y,4][0]=='minecraft:'+CRACK for y in (0,1))
    assert all(s.cells[14,y,0][0]=='minecraft:ladder' for y in range(11))
    assert clear(14,11,0) and clear(14,12,0)
    for x in range(-4,4):
        for z in range(-5,3):
            for y in (0,1):
                assert s.cells[x,y,z]==s.cells[-1-x,y,z]==s.cells[x,y,-3-z]
    assert sum(block=='minecraft:chest' for block,_ in s.cells.values())==2


if __name__=='__main__':
    arena=chamber()
    verify_chamber(arena)
    arena.write('void_rift_chamber')
    fissure=surface()
    fissure.write('void_rift_surface')
    footprint=sorted({(x,z) for x,_,z in fissure.cells})
    (ROOT/'src/config/RiftFootprint.ts').write_text(
        '// Generado junto a la estructura desde el trazado R4.\n'
        +'export const RIFT_FOOTPRINT:ReadonlyArray<readonly [number,number]> = '
        +json.dumps(footprint,separators=(',',':'))+';\n'
        +f'export const RIFT_EXPLORATION_CHESTS = {json.dumps(EXPLORATION_CHESTS)} as const;\n'
        +f'export const RIFT_SEAL_SWITCH = {list(SEAL_SWITCH)} as const;\n'
        +f'export const RIFT_SEAL_DOOR = {list(SEAL_DOOR)} as const;\n'
        +f'export const RIFT_HERALD_GATE_Z = {HERALD_GATE_Z};\n')
    crystal()
    ambience_particles()
