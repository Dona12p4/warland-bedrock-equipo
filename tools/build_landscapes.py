"""Generate WARLAND's local Overworld biomes. No runtime script or external assets."""
from pathlib import Path
import json

ROOT = Path(__file__).resolve().parents[1]
BP = ROOT / 'packs/behavior_packs/WARLAND_BiomesParticles_BP'
RP = ROOT / 'packs/resource_packs/WARLAND_BiomesParticles_RP'
# id, source biomes, fraction, scale, temperature, rainfall, leaf/grass/water, surface tags.
LANDS = [
 ('bosque_amatista', 'birch_forest flower_forest', .32, 1, .58, .75, '9553C3 9870B6 6767CE', 'animal'),
 ('oasis_desierto', 'desert', .18, 1, 1.3, .1, '72BE46 A7C751 37BBBA', 'warm'),
 ('costa_tropical', 'jungle_edge jungle', .18, 1, .95, .95, '319840 5CBA42 19BBBE', 'warm animal'),
 ('bosque_zafiro', 'taiga mega_taiga forest', .17, 1, .44, .65, '425DB2 738EC0 405FAA', 'animal'),
 ('selva_manglares', 'mangrove_swamp swampland jungle', .24, 1, .88, .96, '347A32 5F963C 38987E', 'warm animal'),
 ('playa_palmeras', 'beach', .35, 1, .95, .44, '5BA943 91C654 29B8C6', 'beach warm'),
 ('caverna_palida', 'dripstone_caves lush_caves', .27, 1, .6, .58, 'A9B0A8 B8BDB3 849BA0', 'caves'),
 ('oceano_musgo', 'ocean lukewarm_ocean', .20, 1, .62, .91, '53823C 809C49 327E71', 'ocean'),
 ('bosque_otono', 'forest birch_forest meadow', .26, 1, .58, .54, 'CC622B B6984A 468781', 'animal'),
 ('ribera_cerezos', 'river cherry_grove meadow', .24, 1, .65, .78, 'D88BA8 86AE59 628BD2', 'animal'),
]

def emit(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n',encoding='utf-8',newline='\n')

def biome(key, targets, amount, scale, temp, rain, colours, tags):
    ident='warland:'+key
    leaf, grass, water = ['#'+c for c in colours.split()]
    sand=key in ('oasis_desierto','playa_palmeras')
    top='sand' if sand else 'grass_block'
    floor={'oceano_musgo':'moss_block','selva_manglares':'mud','playa_palmeras':'sand','costa_tropical':'sand','oasis_desierto':'sand'}.get(key,'gravel')
    if key=='selva_manglares':top='mud'
    if key=='caverna_palida':top='pale_moss_block'
    surface={'type':'minecraft:overworld','sea_floor_depth':7,'sea_floor_material':'minecraft:'+floor,
             'foundation_material':'minecraft:stone','mid_material':'minecraft:'+('sand' if sand else 'dirt'),
             'top_material':'minecraft:'+top,'sea_material':'minecraft:water'}
    comps={
        'minecraft:climate':{'downfall':rain,'snow_accumulation':[0,0.125],'temperature':temp},
        'minecraft:surface_builder':{'builder':surface},
        'minecraft:tags':{'tags':['overworld','monster','wl_'+key,*tags.split()]},
        'minecraft:replace_biomes':{'replacements':[{'dimension':'minecraft:overworld','targets':['minecraft:'+t for t in targets.split()],
                                                  'amount':amount,'noise_frequency_scale':scale}]},
    }
    visuals={'minecraft:foliage_appearance':{'color':leaf},'minecraft:grass_appearance':{'color':grass},
             'minecraft:water_appearance':{'surface_color':water}}
    for folder,kind,body in [(BP,'biome',comps),(RP,'client_biome',visuals)]:
        emit(folder/'biomes'/f'{key}.{kind}.json',{'format_version':'1.21.120','minecraft:'+kind:{
                'description':{'identifier':ident},'components':body}})

def feature(key,kind,**body):
    ident='warland:atlas_'+key
    body={'description':{'identifier':ident},**body}
    emit(BP/'features'/('atlas_'+key+'.json'),{'format_version':'1.21.120','minecraft:'+kind+'_feature':body})
    return ident

HEIGHT='query.heightmap(variable.worldx, variable.worldz)'
def scatter(key,biomes,placed,n,y=HEIGHT,phase='surface_pass',chance=None):
    uniform={'distribution':'uniform','extent':[0,16]}
    dist={'iterations':n,'coordinate_eval_order':'xzy','x':uniform,'z':uniform,'y':y}
    if chance is not None:dist['scatter_chance']=chance
    rules=[{'test':'has_biome_tag','operator':'==','value':'wl_'+name} for name in biomes.split()]
    emit(BP/'feature_rules'/('atlas_'+key+'.json'),{'format_version':'1.21.120','minecraft:feature_rules':{
         'description':{'identifier':'warland:atlas_'+key,'places_feature':placed},
         'conditions':{'placement_pass':phase,'minecraft:biome_filter':[{'any_of':rules}]},
         'distribution':dist}})

def tree(key,log,leaf,low,high,ground='grass_block dirt podzol'):
    return feature(key,'tree',trunk={'trunk_height':{'range_min':low,'range_max':high},'trunk_block':'minecraft:'+log+'_log'},
        canopy={'canopy_offset':{'min':-3,'max':0},'variation_chance':[
            {'numerator':1,'denominator':v} for v in (2,2,2,1)],'leaf_block':'minecraft:'+leaf+'_leaves'},
        may_grow_on=['minecraft:'+s for s in ground.split()],may_replace=['minecraft:air','minecraft:short_grass',
            'minecraft:'+leaf+'_leaves','minecraft:fern'],may_grow_through=['minecraft:grass_block','minecraft:dirt'])

def garden(name,land,flowers,n):
    refs=[]
    for plant in flowers.split():
        f=feature(plant,'single_block',places_block='minecraft:'+plant,enforce_placement_rules=True,
            enforce_survivability_rules=True,may_replace=['minecraft:air'])
        refs.append([f,1])
    scatter(name,land,feature(name,'weighted_random',features=refs),n,phase='after_surface_pass')

def flora():
    for key,land,n,log,h in [
        ('alba','bosque_amatista',9,'birch',5), ('azul','bosque_zafiro',10,'spruce',6),
        ('arce','bosque_otono',9,'dark_oak',5), ('roble','bosque_otono bosque_amatista',2,'oak',4),
        ('cerezo','ribera_cerezos',8,'cherry',4), ('ceiba','costa_tropical',8,'jungle',6)]:
        scatter(key,land,tree(key,log,'cherry' if log=='cherry' else 'oak',h,h+3),n)
    scatter('mangle','selva_manglares',tree('mangle','mangrove','mangrove',4,9,'mud clay grass_block dirt'),12)
    scatter('mangle_alto','selva_manglares',tree('mangle_alto','jungle','jungle',8,12,'mud clay grass_block dirt'),4)
    garden('lilas','bosque_amatista','allium azure_bluet pink_tulip',30)
    garden('azules','bosque_zafiro','cornflower fern lily_of_the_valley',20)
    garden('hojas','bosque_otono','orange_tulip red_tulip fern brown_mushroom',18)
    garden('flores','ribera_cerezos','pink_petals pink_tulip white_tulip',26)
    garden('sotobosque','costa_tropical selva_manglares','fern short_grass',13)
    # Rims and stalactites are light stone, with no impact on ores or caves outside the pale region.
    for rock,tries,size in [('calcite',84,30),('tuff',30,17)]:
        f=feature(rock,'ore',count=size,replace_rules=[{'places_block':'minecraft:'+rock,
            'may_replace':['minecraft:stone','minecraft:deepslate','minecraft:granite','minecraft:andesite']}])
        scatter(rock,'caverna_palida',f,tries,{'distribution':'uniform','extent':[-54,50]},'underground_pass')
    for key,biomes,n,radius,ground,offset,chance in [
        ('palma','playa_palmeras costa_tropical oasis_desierto',3,3,'sand dirt grass_block sandstone',0,None),
        ('manantial','oasis_desierto',1,1,'sand sandstone dirt grass_block',-3,36),
    ]:
        allowed=['minecraft:'+s for s in ('air short_grass '+ground).split()]
        f=feature(key,'structure_template',structure_name='warland:atlas_'+key,adjustment_radius=radius,
                  facing_direction='random',constraints={'grounded':{},'block_intersection':{'block_allowlist':allowed}})
        scatter(key,biomes,f,n,HEIGHT+str(offset) if offset else HEIGHT,'surface_pass',chance)

def structure(key,size,blocks):
    """Serialize small original terrain features at pack build time. -1 leaves the terrain intact."""
    from past_terrain import root
    sx,sy,sz=size
    indices=[-1]*(sx*sy*sz)
    palette=[]
    for (x,y,z),block in blocks.items():
        assert 0<=x<sx and 0<=y<sy and 0<=z<sz
        if block not in palette:palette.append(block)
        indices[(x*sy+y)*sz+z]=palette.index(block)
    def entry(block):
        states={}
        if block.endswith('_leaves'):states={'persistent_bit':(1,1),'update_bit':(1,0)}
        if block.endswith('_log'):states={'pillar_axis':(8,'y')}
        if block=='water':states={'liquid_depth':(3,0)}
        return {'name':(8,'minecraft:'+block),'states':(10,states),'version':(3,18168865)}
    info={'block_palette':(9,(10,[entry(b)for b in palette])),'block_position_data':(10,{})}
    data={'block_indices':(9,(9,[(3,indices),(3,[-1]*len(indices))])),'entities':(9,(10,[])),
          'palette':(10,{'default':(10,info)})}
    return root('',{'format_version':(3,1),'size':(9,(3,list(size))),'structure':(10,data),
                    'structure_world_origin':(9,(3,[0,0,0]))})

def build_structures(bp):
    folder=bp/'structures/warland'
    folder.mkdir(parents=True,exist_ok=True)
    palm={}
    for y in range(7):
        palm[3 if y<4 else 4,y,4]='jungle_log'
    palm[4,3,4]='jungle_log'  # Elbow of the leaning trunk stays face-connected.
    for dx,dz in ((1,0),(-1,0),(0,-1),(0,1),(1,1),(-1,1),(-1,-1),(1,-1)):
        for i in range(1,4 if dx*dz else 5):
            palm[4+dx*i,7-max(0,i-2),4+dz*i]='jungle_leaves'
        palm[4+dx,6,4+dz]='jungle_leaves'
    palm[4,7,4]=palm[4,8,4]='jungle_leaves'
    (folder/'atlas_palma.mcstructure').write_bytes(structure('palma',(9,9,9),palm))
    pool={}
    for x in range(13):
        for z in range(11):
            d=((x-6)/5.7)**2+((z-5)/4.5)**2+(.11 if x>=7 and z>=6 else 0)
            if d>1.2:continue
            pool[x,0,z]='sandstone'
            pool[x,1,z]='water' if d<.35 else 'sand'
            pool[x,2,z]='water' if d<.66 else ('grass_block' if d<.97 else 'sand')
            if d<.66:pool[x,3,z]='air'
    (folder/'atlas_manantial.mcstructure').write_bytes(structure('manantial',(13,4,11),pool))


if __name__=='__main__':
    for row in LANDS:
        biome(*row)

    flora()
