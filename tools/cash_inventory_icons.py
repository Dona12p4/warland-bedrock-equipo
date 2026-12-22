"""Derive ATM item icons from the actual unified pack. Keep vanilla aliases."""
from pathlib import Path
import json
from PIL import Image

def read(p):
    return json.loads(p.read_text(encoding='utf-8-sig'))

# Only the inventory index points at these projections. The terrain maps
# stay on their models, where the engine uses separate UVs for each face.
MODEL_ICONS = {
    'ff:dinero1': 'dinero1',
    'ff:dinero2': 'dinero2',
    'ff:dinero3': 'dinero3',
    'ff:disc_stand': 'disc_stand',
    'ff:esquina1': 'esquina1',
    'ff:esquina7': 'esquina7',
}

def preview_path(root, identifier):
    path = 'textures/ui/warland_cajero/ff_' + MODEL_ICONS[identifier]
    with Image.open(root / (path + '.png')) as icon:
        if icon.size != (32, 32) or not icon.convert('RGBA').getbbox():
            raise ValueError(f'Invalid inventory preview: {identifier}')
    return path

def icon_map(out):
    bp, rp = out/'WARLAND_BP', out/'WARLAND_RP'
    items = read(rp/'textures/item_texture.json')['texture_data']
    blocks = read(rp/'textures/terrain_texture.json')['texture_data']
    js = bp/'scripts/components/warland_bp/cajero-inventory-icons.js'
    start, data = js.read_text(encoding='utf8').split(' = ', 1)
    old = json.loads(data.strip().rstrip(';'))
    icons = {key:v for key,v in old.items() if key.startswith('minecraft:')}
    count = dict(items=0,blocks=0,hidden=0)
    unsupported=[]
    for kind, atlas in [('block', blocks), ('item', items)]:
        for path in sorted((bp/(kind+'s')).rglob('*.json')):
            obj=read(path)['minecraft:'+kind]
            key=obj['description']['identifier']
            props=obj['components']
            if kind=='item':
                if key=='warland:cajero_control':
                    count['hidden']+=1
                    continue
                desc=props['minecraft:icon']
                name=desc if isinstance(desc,str) else desc.get('texture') or desc['textures']['default']
            else:
                name=props.get('minecraft:material_instances',{}).get('*',{}).get('texture')
            texture=atlas.get(name,{}).get('textures')
            if isinstance(texture,list) and texture:
                texture=texture[0]
            if isinstance(texture,dict):
                texture=texture.get('path')
            if texture:
                if not isinstance(texture,str) or not texture.startswith('textures/') or '..' in texture:
                    raise ValueError(f'Unexpected texture for {key}')
                with Image.open(rp/(texture+'.png')) as im:
                    if not im.convert('RGBA').getbbox():
                        raise ValueError(f'Empty icon for {key}')
                    if im.width!=im.height:
                        # The UI expects a single frame, not the world flipbook strip.
                        if not key.startswith('warland:umbral_lobby_') or im.height%im.width:
                            raise ValueError(f'Unexpected frames for {key}')
                        dest='textures/ui/warland_cajero/'+key.split(':')[1]
                        tile=im.crop((0,0,im.width,im.width))
                        if not tile.convert('RGBA').getbbox():
                            raise ValueError(f'Empty first frame for {key}')
                        tile.save(rp/(dest+'.png'))
                        texture=dest
            if not texture:
                texture=old.get('minecraft:'+str(name))
            if not texture:
                unsupported.append(key)
                continue
            if kind == 'block' and key in MODEL_ICONS:
                texture = preview_path(rp, key)
            icons[key]=texture
            count[kind+'s']+=1
    # Spawn eggs are synthesized by Bedrock, so they have no item JSON to scan.
    # Use the very same atlas entry as Creative for inspector and cash slots.
    count['eggs']=0
    for path in sorted((rp/'entity').rglob('*.json')):
        desc=read(path).get('minecraft:client_entity',{}).get('description',{})
        name=desc.get('spawn_egg',{}).get('texture','')
        if not name.startswith('wl_egg_'):continue
        texture=items[name]['textures']
        with Image.open(rp/(texture+'.png')) as im:
            if im.size!=(32,32) or not im.convert('RGBA').getbbox():raise ValueError(name)
        icons[desc['identifier']+'_spawn_egg']=texture
        count['eggs']+=1
    if unsupported:
        raise ValueError('Missing cash inventory icon(s) '+str(unsupported))
    count.update(new=len(icons.keys()-old.keys()),retired=len(old.keys()-icons.keys()),corrected=sum(icons[k]!=v for k,v in old.items() if k in icons))
    js.write_text(start+' = '+json.dumps(icons,ensure_ascii=False)+';\n',encoding='utf8',newline='\n')
    return count
