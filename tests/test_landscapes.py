"""Validate the Overworld feature graph and the generated native structures."""
import json
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'tools'))
from build_landscapes import BP, RP, LANDS, build_structures
from past_terrain import NBT


def load(path):
    return json.loads(path.read_text(encoding='utf-8'))


class Landscapes(unittest.TestCase):
    def test_only_overworld_and_matching_visuals(self):
        ids = {row[0] for row in LANDS}
        self.assertEqual(len(ids), 10)
        for folder, key in [(BP, 'biome'), (RP, 'client_biome')]:
            self.assertEqual({p.name for p in (folder/'biomes').glob('*.json')},
                             {f'{i}.{key}.json' for i in ids})
            for name in ids:
                data = load(folder/'biomes'/f'{name}.{key}.json')['minecraft:'+key]
                self.assertEqual(data['description']['identifier'], 'warland:'+name)
                comp = data['components']
                if folder == BP:
                    self.assertIn('wl_'+name, comp['minecraft:tags']['tags'])
                    [rule] = comp['minecraft:replace_biomes']['replacements']
                    self.assertEqual(rule['dimension'], 'minecraft:overworld')
                    self.assertTrue(all(t.startswith('minecraft:') for t in rule['targets']))
                    self.assertTrue(0 < rule['amount'] < .5)
                else:
                    for kind in ['grass', 'foliage', 'water']:
                        color = comp['minecraft:'+kind+'_appearance']
                        self.assertRegex(next(iter(color.values())), '^#[0-9A-F]{6}$')
        self.assertFalse((BP/'spawn_rules').exists())
        self.assertFalse((BP/'entities').exists())

    def test_rules_resolve_with_no_fauna_or_unscoped_placement(self):
        known = {}
        for path in (BP/'features').glob('*.json'):
            data = load(path)
            [kind] = set(data) - {'format_version'}
            self.assertIn(kind, {'minecraft:'+k+'_feature' for k in
                         ('tree', 'weighted_random', 'ore', 'single_block', 'structure_template')})
            feature = data[kind]
            ident = 'warland:'+path.stem
            self.assertEqual(ident, feature['description']['identifier'])
            known[ident] = feature
        used, biomes = set(), set()
        for path in (BP/'feature_rules').glob('*.json'):
            rule = load(path)['minecraft:feature_rules']
            [gate] = rule['conditions']['minecraft:biome_filter']
            for cond in gate['any_of']:
                self.assertEqual(cond['test'], 'has_biome_tag')
                biomes.add(cond['value'])
            ref = rule['description']['places_feature']
            used.add(ref)
            used.update(item[0] for item in known[ref].get('features', []))
        self.assertEqual(used, set(known))
        # The ocean's floor is a terrain layer, not a scatter over existing blocks.
        ocean = load(BP/'biomes/oceano_musgo.biome.json')['minecraft:biome']['components']
        self.assertEqual(ocean['minecraft:surface_builder']['builder']['sea_floor_material'], 'minecraft:moss_block')
        self.assertEqual(biomes, {'wl_'+r[0] for r in LANDS if r[0] != 'oceano_musgo'})

    def test_templates_are_reproducible_and_empty_of_entities(self):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder)
            build_structures(path)
            files = {p.stem:p for p in path.rglob('*.mcstructure')}
            self.assertEqual(set(files), {'atlas_palma', 'atlas_manantial'})
            for name, file in files.items():
                data = file.read_bytes()
                build_structures(path)
                self.assertEqual(data, file.read_bytes())
                nbt = NBT(data)
                _, root = nbt.root()
                self.assertEqual(nbt.i, len(data))
                sx, sy, sz = root['size'][1][1]
                s = root['structure'][1]
                self.assertEqual(s['entities'][1][1], [])
                palette = s['palette'][1]['default'][1]['block_palette'][1][1]
                blocks = [v['name'][1] for v in palette]
                self.assertIn('minecraft:water' if name == 'atlas_manantial' else 'minecraft:jungle_log', blocks)
                for _, indices in s['block_indices'][1][1]:
                    self.assertEqual(len(indices), sx*sy*sz)
                    self.assertTrue(all(-1 <= i < len(blocks) for i in indices))
