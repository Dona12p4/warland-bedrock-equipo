"""Audit the single add-on, all templates, native jigsaw connectors and the baseline."""
import argparse
import collections
import hashlib
import json
from pathlib import Path
import zipfile
import zlib

from build_discoveries import TemplateNBT, GRID, SEPARATION, SPACING, SALT, parse


def audit(folder, base):
    manifest = parse((folder / 'consolidation.json').read_bytes())
    previous = parse((base / 'consolidation.json').read_bytes())
    assert previous['sourceHashes'] == manifest['sourceHashes']
    previous = previous['outputHashes']
    sha = lambda data: hashlib.sha256(data).hexdigest()
    file = folder/'WARLAND.mcaddon'
    with zipfile.ZipFile(file) as z:
        files = {n:z.read(n) for n in z.namelist()}
        assert len(files)==len(z.namelist())
    contents = {n:sha(data) for n,data in files.items()}
    assert contents == manifest['outputHashes']
    assert not previous.keys()-files.keys()
    changed = sorted(n for n in previous if previous[n] != contents[n])
    for n in changed:
        assert n.endswith(('/manifest.json','/textures/terrain_texture.json','/combat-report.js')),n
    for n in files.keys()-previous.keys():
        assert n.endswith(('.mcstructure','.json','.png','.tga','.jpg')), n
        assert '/features/' not in n and '/feature_rules/' not in n and '/trading/' not in n
    assert sum(n.endswith('/manifest.json') for n in files)==2
    with zipfile.ZipFile(base/'WARLAND.mcaddon') as z:
        give='WARLAND_RP/textures/terrain_texture.json'
        atlas=parse(files[give])['texture_data']
        for k,v in parse(z.read(give))['texture_data'].items():
            assert atlas[k]==v, k
    bp={k[11:]:raw for k,raw in files.items() if k.startswith('WARLAND_BP/')}
    tables = collections.defaultdict(dict)
    for k,raw in bp.items():
        if k.startswith('worldgen/') and k.endswith('.json'):
            for kind,data in parse(raw).items():
                if kind.startswith('minecraft:'):
                    ident=data['description']['identifier']
                    assert ident not in tables[kind], ident
                    tables[kind][ident]=data
    sets=tables['minecraft:structure_set']
    assert list(sets)==[GRID]
    grid=sets[GRID]
    assert grid['placement']==dict(type='minecraft:random_spread', spacing=SPACING,
                                  separation=SEPARATION,salt=SALT,spread_type='linear')
    assert 0<2*SEPARATION<SPACING
    pieces=tables['minecraft:jigsaw']
    pools=tables['minecraft:template_pool']
    entries=grid['structures']
    assert all(s['weight']>0 for s in entries)
    assert len(pieces)==len(entries) and set(pieces)=={s['structure'] for s in entries}
    dims=collections.Counter()
    for j in pieces.values():
        assert j['start_pool'] in pools
        filters=j['biome_filters']
        assert {'test':'has_biome_tag','operator':'!=','value':'end'} in filters
        dim=[x for x in ('nether','overworld') if {'test':'has_biome_tag','operator':'==','value':x} in filters]
        assert len(dim)==1
        dims[dim[0]]+=1
    targets=set()
    for k,pool in pools.items():
        assert pool.get('fallback','minecraft:empty') in {*pools,'minecraft:empty'}, k
        for e in pool['elements']:
            assert e['weight']>0
            element=e['element']
            if 'location' in element:
                targets.add(element['location'])
            if 'processors' in element:
                assert element['processors'] in tables['minecraft:processor_list']
    paths={k[11:-12] for k in bp if k.startswith(('structures/mst/','structures/vr/','structures/skytown/','structures/wl_rpg/')) and k.endswith('.mcstructure')}
    assert paths==targets and len(paths)==1417, (len(paths), sorted(paths^targets)[:3])
    needed=set()
    connectors=0
    loot=set()
    for k in sorted(paths):
        reader=TemplateNBT(bp['structures/'+k+'.mcstructure'])
        doc=reader.root()[1]
        assert reader.i==len(reader.data)
        s=doc['structure'][1]
        if doc.get('compression')==(3,1):
            s=TemplateNBT(zlib.decompress(s)).root()[1]
        pp=s['palette'][1]['default'][1]
        for block in pp['block_palette'][1][1]:
            name=block['name'][1]
            assert name not in ('minecraft:mob_spawner','minecraft:structure_block','minecraft:command_block'),k
            if not name.startswith('minecraft:'):
                needed.add(name)
        for _,entry in pp.get('block_position_data',(10,{}))[1].values():
            tile=entry.get('block_entity_data',(10,{}))[1]
            if 'target_pool' in tile:
                connectors+=1
                name=tile['target_pool'][1]
                assert name=='minecraft:empty' or name in pools,(k,name)
                final=tile['final_state'][1]
                assert final.strip()==final
            if 'LootTable' in tile:
                table=tile['LootTable'][1]
                if table:
                    assert table in bp,(k,table)
                    loot.add(table)
        for e in s['entities'][1][1]:
            assert e['identifier'][1].startswith('minecraft:')
    furnishings=set()
    for k,raw in bp.items():
        if k.startswith('blocks/exploracion/'):
            b=parse(raw)['minecraft:block']
            furnishings.add(b['description']['identifier'])
            for part in [b,*b.get('permutations',[])]:
                assert 'minecraft:custom_components' not in part['components']
    assert needed==furnishings
    return {'passed':True,'installed':False,'baselineFiles':len(previous),'files':len(files),
            'changed':changed,'new':len(files)-len(previous),'removed':0,'sourceCommit':manifest['sourceCommit'],
            'size':file.stat().st_size,'sha256':sha(file.read_bytes()),'grid':grid['placement'],
            'families':manifest['discoveries']['templates'],'templates':len(paths),'pools':len(pools),
            'structureDefinitions':dict(dims),'connectors':connectors,'lootTablesReferenced':len(loot),
            'furniture':manifest['discoveries']['furniture']}


if __name__=='__main__':
    cli=argparse.ArgumentParser()
    cli.add_argument('candidate',type=Path)
    cli.add_argument('baseline',type=Path)
    opts=cli.parse_args()
    print(json.dumps(audit(opts.candidate,opts.baseline),indent=2))
