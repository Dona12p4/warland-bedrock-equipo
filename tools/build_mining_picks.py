"""Generate the four 16 px tool sprites, recipes and exclusive ore drops together."""
from pathlib import Path
import json
import struct
import zlib

BASE = Path(__file__).resolve().parents[1] / 'packs'
BP = BASE / 'behavior_packs/WARLAND_BP'
RP = BASE / 'resource_packs/WARLAND_Lobby_RP'
# tip to pommel. The centre of the eye always meets the diagonal shaft.
OUTLINES = [
    ['    132    ', '  1345421  ', ' 12455332  ', ' 111235431 ', '    114542 ', '     11232 ', '       112 ', '         1 '],
    ['  11       ', '  152211   ', '   345431  ', '  11255431 ', '     13551 ', '      1252 ', '       1241', '         11'],
    [' 1  121    ', ' 12345111  ', '  15334421 ', '   1125451 ', '     134421', '      11153', '       1351', '       11  '],
    ['    1  51  ', '  14512521 ', '   2455541 ', '  114535541', '     152451', '     121141', '      1  11', '          1']
]
# code, name, material, ore, drop, speed, durability, five shades
TIERS = [
    ('raiz','Raíz','ambar_ancestral','ambar','ambar_ancestral',10,2200,'281c13 684921 a17322 f1a431 ffe49d'),
    ('brasa','Brasa','lingote_brasa','veta_brasa','brasa_en_bruto',12,2450,'291429 5a2533 a73220 f56625 ffd475'),
    ('eco','Eco','prisma_eco','veta_eco','geoda_eco',14,2750,'081826 0e4148 06767d 24d2c1 aaffef'),
    ('corona','Corona','sello_corona','veta_corona','opalo_corona',16,3100,'251734 551f66 aa5fe3 f1b241 fff3a2')
]

def sprite(i, colors):
    p = [[bytes(4) for _ in range(16)] for _ in range(16)]
    shade = [bytes(4)] + [bytes.fromhex(c+'ff') for c in colors.split()]
    for k in range(1,13):
        y = 15-k
        p[y][k-1]=p[y+1][k]=shade[1]
        p[y][k]=shade[4] if k in (1,5,10,12) else bytes.fromhex('aa774aff' if k%2 else '775033ff')
    for y,row in enumerate(OUTLINES[i]):
        for x,code in enumerate(row):
            if code!=' ':
                p[y][x+5]=shade[int(code)]
    p[3][12]=shade[2]
    p[4][11]=shade[5]
    p[5][10]=shade[3]
    def chunk(t, b):
        return struct.pack('>I',len(b))+t+b+struct.pack('>I',zlib.crc32(t+b))
    image=b''.join(b'\x00'+b''.join(row) for row in p)
    return (b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>2I5B',16,16,8,6,0,0,0))+
            chunk(b'IDAT',zlib.compress(image,9))+chunk(b'IEND',b''))

def write(path, obj):
    path.write_bytes((json.dumps(obj,indent=2,ensure_ascii=False)+'\n').encode())

def generate():
    atlas=RP/'textures/item_texture.json'
    data=json.loads(atlas.read_bytes())
    tools=['minecraft:netherite_pickaxe']+['warland:pico_'+t[0] for t in TIERS]
    for i,(code,title,material,ore,drop,speed,durability,colors) in enumerate(TIERS):
        key='pico_'+code
        item=tools[i+1]
        data['texture_data'][key]={'textures':'textures/items/'+key}
        (RP/'textures/items'/f'{key}.png').write_bytes(sprite(i,colors))
        write(BP/'items'/f'{key}.json',{'format_version':'1.26.60','minecraft:item':{
          'description':{'identifier':item,'menu_category':{'category':'equipment','group':'minecraft:itemGroup.name.pickaxe'}},
          'components':{
            'minecraft:display_name':{'value':'Pico de '+title},
            'minecraft:icon':{'textures':{'default':key}},
            'minecraft:max_stack_size':1,'minecraft:hand_equipped':True,
            'minecraft:durability':{'max_durability':durability},
            'minecraft:enchantable':{'slot':'pickaxe','value':15},
            'minecraft:tags':{'tags':['minecraft:is_pickaxe','minecraft:netherite_tier','minecraft:is_tool']},
            'minecraft:digger':{'use_efficiency':True,'destroy_speeds':[
                {'block':{'tags':"query.any_tag('minecraft:is_pickaxe_item_destructible','stone','metal','diamond_pick_diggable','iron_pick_diggable','stone_pick_diggable','wood_pick_diggable')"},'speed':speed}]}
          }}})
        ingredient={'item':'warland:'+material}
        write(BP/'recipes'/f'{key}.json',{'format_version':'1.20.10','minecraft:recipe_shaped':{
            'description':{'identifier':item},'tags':['crafting_table'],'unlock':[ingredient],
            'pattern':['MMM',' S ',' S '],'key':{'M':ingredient,'S':{'item':'minecraft:stick'}},
            'result':{'item':item,'count':1}}})
        # Only one match_tool can win. The current tier yields one, higher tiers yield two.
        entries=[]
        for rank in range(i,len(tools)):
            entry={'type':'item','name':'warland:'+drop,
                   'conditions':[{'condition':'match_tool','item':tools[rank]}]}
            if rank>i:entry['functions']=[{'function':'set_count','count':2}]
            entries.append(entry)
        write(BP/'loot_tables/blocks'/f'{ore}.json',{'pools':[{'rolls':1,'entries':entries}]})
    write(atlas,data)

if __name__=='__main__':
    generate()
