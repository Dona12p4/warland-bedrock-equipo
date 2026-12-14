"""Guard against overlap, dropped templates and accidental imports of whole packs."""
import json
from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "tools"))
import build_discoveries as build
import hashlib
import io
from tempfile import TemporaryDirectory
from unittest.mock import patch
from prepare_discoveries import prepare


class Discoveries(unittest.TestCase):
    def test_private_cache_is_opt_in_and_reusable(self):
        data = b"structure input"
        digest = hashlib.sha256(data).hexdigest()
        pins = {"source":{"url":"https://edge.mcpedl.com/files/test", "sha256":digest}}
        with TemporaryDirectory() as tmp, patch("prepare_discoveries.urlopen") as request:
            cache = Path(tmp)
            with self.assertRaises(FileNotFoundError):
                prepare(cache, pins)
            request.assert_not_called()
            request.return_value = io.BytesIO(data)
            prepare(cache, pins, download=True)
            prepare(cache, pins, download=True)
            self.assertEqual(request.call_count, 1)
            target = cache / (digest+".zip")
            self.assertEqual(target.read_bytes(), data)
            target.write_bytes(b"changed")
            with self.assertRaises(ValueError):
                prepare(cache, pins, download=True)
            self.assertEqual(target.read_bytes(), b"changed")

    def test_wrong_download_is_not_published(self):
        pins = {"source":{"url":"https://edge.mcpedl.com/files/test", "sha256":"0"*64}}
        with TemporaryDirectory() as tmp, patch("prepare_discoveries.urlopen",return_value=io.BytesIO(b"invalid")):
            with self.assertRaises(ValueError):
                prepare(Path(tmp), pins, download=True)
            self.assertEqual(list(Path(tmp).iterdir()), [])

    def test_long_biome_filters_fit_the_windows_world_path(self):
        prefix = "rpg_frozen_not_taiga_not_ocean_not_river_not_beach_not_extreme_hills_"
        keys = [prefix+"detail_ground_m2",prefix+"site_ground_m2"]
        names = [build.site_file(k) for k in keys]
        self.assertEqual(len(set(names)), len(keys))
        for name in names:
            self.assertLess(120+len("/behavior_packs/WARLAND_BP/worldgen/template_pools/")+len(name),230)
        self.assertEqual(build.site_file("med_store"), "exp_med_store.json")

    def test_grid(self):
        self.assertGreater(build.SPACING, 2*build.SEPARATION)
        self.assertEqual(build.SPACING * 16, 1008)
        self.assertEqual(build.SEPARATION * 16, 384)
        # Even counting only one side of padding and two of the largest towns.
        self.assertGreater(build.SEPARATION * 16 - 2*128, 127)

    def test_altitudes(self):
        self.assertEqual(build.project('ground',-7)['start_height']['value']['absolute'],-7)
        self.assertEqual(build.project('nether',0)['start_height']['value']['absolute'],33)
        self.assertEqual(build.project('ocean',0)['heightmap_projection'],'none')
        self.assertEqual(build.project('sky',-2)['start_height']['min']['absolute'],40)
        self.assertEqual(build.project('buried',0)['heightmap_projection'],'none')

    def test_store_is_not_a_universal_surface_site(self):
        source={"feature_rules/store1_feature.json":json.dumps({"minecraft:feature_rules":{
            "description":{"places_feature":"mst:store1_feature"},
            "conditions":{"minecraft:biome_filter":[build.tag("overworld")]}}}).encode()}
        self.assertEqual(list(build.medieval_sites(source))[0][2], "buried")

    def test_sources(self):
        pins=json.loads(build.SOURCES.read_bytes())
        self.assertEqual(set(pins),{'furniture','sky','rpg','medieval','villages'})
        for source in pins.values():
            self.assertRegex(source['sha256'],r'^[a-f0-9]{64}$')
            self.assertTrue(source['url'].startswith('https://edge.mcpedl.com/'))

    def test_rules(self):
        cond=build.conditions([build.tag('plains')])
        self.assertIn(build.tag('overworld'),cond)
        self.assertIn(build.tag('end','!='),cond)
        self.assertNotIn(build.tag('nether'),cond)
        self.assertEqual(build.conditions([build.tag('nether')],True).count(build.tag('nether')),1)

    def test_paths(self):
        for unsafe in ('../test','/test','C:/test',r'..\test'):
            with self.assertRaises(ValueError):
                build.emit(Path('.'),unsafe,b'')


if __name__=='__main__':
    unittest.main()
