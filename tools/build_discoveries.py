"""Private, pinned conversion of four exploration packs into one sparse native grid.

No distribution of originals, world access, downloaded scripts, tick loops, or installs.
The folder named WARLAND_DISCOVERY_CACHE contains the five SHA-addressed archives.
"""
import collections
import hashlib
import io
import json
import os
import re
import struct
import zipfile
import zlib
from pathlib import Path, PurePosixPath
from past_terrain import NBT, root

SOURCES = Path(__file__).with_name("discoveries.sources.json")
CACHE = Path.home() / "Documents/ChatGPT/WARLAND/.runtime/exploracion-0896"
SPACING, SEPARATION = 63, 24
SALT = 857321907
FORMAT = "1.21.100"
GRID = "warland:exploracion_remota"


def archive(data, wrapper=True):
    with zipfile.ZipFile(io.BytesIO(data)) as z:
        base = next(k for k in z.namelist() if k.endswith("manifest.json") and "/subpacks/" not in k)[:-13] if wrapper else ""
        return {k[len(base):]: z.read(k) for k in z.namelist() if k.startswith(base)
                and not k.endswith("/") and "subpacks/" not in k}


def local_cache():
    return Path(os.environ.get("WARLAND_DISCOVERY_CACHE",
                               SOURCES.parent.parent / ".local" / "discoveries"))


def read_packs():
    cache = local_cache()
    if not cache.exists() and "WARLAND_DISCOVERY_CACHE" not in os.environ and CACHE.is_dir():
        cache = CACHE
    for key, source in json.loads(SOURCES.read_text()).items():
        digest = source["sha256"]
        path = cache / (digest + ".zip")
        if not path.is_file():
            raise FileNotFoundError(f"Falta {key} en {cache}. Ejecuta python tools/prepare_discoveries.py --download")
        raw = path.read_bytes()
        if hashlib.sha256(raw).hexdigest() != digest:
            raise ValueError("Source changed: " + key)
        if key == "furniture":
            for label, data in archive(raw, False).items():
                yield "ff" + label.split()[-1][:2], archive(data)
        else:
            yield key, archive(raw)


def parse(raw):
    text = raw.decode("utf-8-sig")
    try:
        return json.loads(text)
    except json.JSONDecodeError:
        return json.loads(re.sub(r"(?m)^\s*//.*$", "", text))


def loot_json(path, raw):
    # Keep original bytes for valid tables. The two pinned source archives also
    # have JSONC extensions in loot tables. Fix only those exact tokens at build.
    try:
        json.loads(raw.decode("utf-8-sig"))
        return raw
    except json.JSONDecodeError:
        if path == "loot_tables/chests/abandoned_mineshaft.json":
            raw = re.sub(rb'},(?=\s*])', b'}', raw)
        elif path == "loot_tables/skytown_fletcher.json":
            raw = raw.replace("/* bỏ set_enchantments */".encode("utf8"), b'')
        else:
            raise
        json.loads(raw.decode("utf-8-sig"))
        return raw


def emit(pack, name, value):
    rel = PurePosixPath(name)
    if rel.is_absolute() or any(":" in x or "\\" in x or x == ".." for x in rel.parts):
        raise ValueError(name)
    p = pack / name
    if p.exists():
        raise ValueError("Collision: "+str(p))
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_bytes(value if isinstance(value, bytes) else (json.dumps(value, ensure_ascii=False, separators=(",", ":"))+"\n").encode())


class TemplateNBT(NBT):
    def payload(self, t):
        if t == 9 and self.data[self.i] == 3:
            self.i += 1
            n = self.num('i')
            return 3, list(struct.unpack('<%di' % n, self.take(4*n)))
        return super().payload(t)


def sanitize(data, needed):
    label, tree = TemplateNBT(data).root()
    compressed = tree.get("compression") == (3, 1)
    if compressed:
        sublabel, body = TemplateNBT(zlib.decompress(tree["structure"][1])).root()
    else:
        body = tree["structure"][1]
    default = body["palette"][1]["default"][1]
    tiles = default.get("block_position_data", (10, {}))[1]
    entities = body["entities"][1][1]
    before = len(entities)
    entities[:] = [e for e in entities if e['identifier'][1].startswith("minecraft:") and e['identifier'][1] != 'minecraft:item']
    dirty = len(entities) != before
    for _, record in tiles.values():
        tile = record.get("block_entity_data", (10, {}))[1]
        if tile.get("target_pool") == (8, "skytown:villager"):
            # These two markers target a pool absent in 1.6. Residents are embedded.
            tile["target_pool"] = (8, "minecraft:empty")
            tile["final_state"] = (8, "minecraft:air")
            dirty = True
    for index, block in enumerate(default["block_palette"][1][1]):
        name = block["name"][1]
        if not name.startswith("minecraft:"):
            needed.add(name)
        if name == "minecraft:structure_block":
            for _, indices in body["block_indices"][1][1]:
                for pos, code in enumerate(indices):
                    if code == index:
                        indices[pos] = -1
                        tiles.pop(str(pos), None)
            block["name"] = (8, "minecraft:air")
            block["states"] = (10, {})
            dirty = True
    if not dirty:
        return data
    if compressed:
        tree["structure"] = (7, zlib.compress(root(sublabel, body)))
    return root(label, tree)


def furnishings(bp, rp, packs, needed):
    models, tiles, done = set(), set(), set()
    for k, raw in packs["ffBP"].items():
        if not k.startswith("blocks/") or not k.endswith(".json") or not any(i.encode() in raw for i in needed):
            continue
        data = parse(raw)
        b = data["minecraft:block"]
        item = b["description"]["identifier"]
        if item not in needed:
            continue
        done.add(item)
        b["description"]["menu_category"] = {"category":"none"}
        for n in [b, *b.get("permutations", [])]:
            c = n["components"]
            for field in ("custom_components", "loot", "display_name"):
                c.pop("minecraft:"+field, None)
            geom = c.get("minecraft:geometry")
            if geom:
                ref = geom["identifier"] if isinstance(geom, dict) else geom
                models.add(ref)
                new = ref.replace("geometry.", "geometry.wl96_")
                if isinstance(geom, dict):
                    geom["identifier"] = new
                else:
                    c["minecraft:geometry"] = new
            for material in c.get("minecraft:material_instances", {}).values():
                if isinstance(material, dict) and "texture" in material:
                    tile = material["texture"]
                    tiles.add(tile)
                    material["texture"] = "wl96_"+tile
        emit(bp, "blocks/exploracion/"+item.replace(":", "_")+".json", data)
    if needed != done:
        raise ValueError(sorted(needed-done)[:10])
    ff = packs["ffRP"]
    found = set()
    for k, raw in ff.items():
        if not k.startswith("models/") or not k.endswith(".json") or not any(i.encode() in raw for i in models):
            continue
        doc = parse(raw)
        for model in doc.get("minecraft:geometry", []):
            ident = model["description"]["identifier"]
            if ident in models and ident not in found:
                found.add(ident)
                model["description"]["identifier"] = ident.replace("geometry.", "geometry.wl96_")
                emit(rp, "models/entity/exploracion/"+ident+".geo.json",
                     {"format_version":doc["format_version"], "minecraft:geometry":[model]})
    if models != found:
        raise ValueError(sorted(models-found)[:10])
    path = rp / "textures/terrain_texture.json"
    atlas = parse(path.read_bytes())
    lookup = parse(ff["textures/terrain_texture.json"])["texture_data"]
    copied = set()

    def rename(t):
        if isinstance(t, list):
            return [rename(x) for x in t]
        if isinstance(t, dict):
            return {**t, "path":rename(t["path"])}
        # WE 9.1 references an absent salmon basket. Use the matching fish basket.
        if t == "textures/blocks/cesta_pescado_salmon":
            t = "textures/blocks/cesta_pescado_cod"
        filename = next((t+ext for ext in (".png",".tga",".jpg") if t+ext in ff), None)
        if not filename:
            raise ValueError(t)
        if filename not in copied:
            emit(rp, "textures/exploracion/"+filename[9:], ff[filename])
            copied.add(filename)
        return "textures/exploracion/"+t[9:]

    for tile in sorted(tiles):
        entry = lookup[tile]
        name = "wl96_"+tile
        if name in atlas["texture_data"]:
            raise ValueError(name)
        atlas["texture_data"][name] = {**entry, "textures":rename(entry["textures"])}
    path.write_text(json.dumps(atlas, ensure_ascii=False, indent=2)+"\n", encoding="utf-8")
    return dict(blocks=len(done), geometries=len(found), textures=len(copied), atlasKeys=len(tiles))


def tag(value, op="=="):
    return {"test":"has_biome_tag", "operator":op, "value":value}


def conditions(filters, nether=False):
    # Keep the whole set out of End-backed Umbral and custom dimensions.
    # Nether variants in the source use five biome-specific Nether tags.
    common = [tag("nether" if nether else "overworld"), tag("end", "!=")]
    for f in filters:
        if f not in common:
            common.append(f)
    return common


def medieval_sites(src):
    tags = {"stone":"extreme_hills", "poplar":"forest", "forest_hills":"forest",
            "birch_forest":"birch", "roofed_forest":"roofed", "ice":"frozen",
            "ice_plains":"frozen", "mountain":"extreme_hills", "mooshroom_island":"mooshroom_island"}
    for path, raw in sorted(src.items()):
        if not path.startswith("feature_rules/") or not path.endswith(".json"):
            continue
        r = parse(raw)["minecraft:feature_rules"]
        name = r["description"]["places_feature"].split(":")[1].removesuffix("_feature")
        biome = r["conditions"]["minecraft:biome_filter"]
        value = (biome[0] if isinstance(biome, list) else biome)["value"]
        value = tags.get(value, value)
        mode = "ground"
        # The store is a sealed underground warehouse with stone-only placement.
        if name.startswith(("cave_", "dungeon")) or name == "store1":
            mode = "buried"
        elif value in ("nether","warped_forest"):
            mode = "nether"
        elif name == "ship1":
            mode = "ocean"
        filters = conditions([tag(value)], mode == "nether")
        yield "med_"+value+"_"+mode, filters, mode, 0, "mst/"+name, 1


def rpg_sites(src):
    # Traverse source weighted_random -> aggregate -> scatter -> template.
    # The offsets and material variants are not uniform even within one family.
    features = {}
    for k, raw in src.items():
        if k.startswith("features/") and k.endswith(".json"):
            kind, data = next((k,v) for k,v in parse(raw).items() if k.startswith("minecraft:"))
            features[data["description"]["identifier"]] = (kind.split(":")[1], data)

    def walk(key, dy=0, weight=1):
        kind, f = features[key]
        if kind == "weighted_random_feature":
            for name, w in f["features"]:
                yield from walk(name, dy, weight*w)
        elif kind == "aggregate_feature":
            for ref in f["features"]:
                yield from walk(ref, dy, weight)
        elif kind == "scatter_feature":
            yield from walk(f["places_feature"], dy+f["y"], weight)
        elif kind == "structure_template_feature":
            yield f["structure_name"].split(":")[-1], dy, weight
        elif kind != "single_block_feature":
            raise ValueError(kind)

    remap = {"ba_oak_pine":"forest", "ba_alps":"frozen", "ba_pine_forest":"taiga",
             "ba_highlands":"extreme_hills", "ba_grand_plains":"plains", "mountains":"extreme_hills"}
    seen = set()
    for k, raw in sorted(src.items()):
        if not k.startswith("feature_rules/") or not k.endswith(".json"):
            continue
        r = parse(raw)["minecraft:feature_rules"]
        req = [tag(remap.get(f["value"],f["value"]), f.get("operator","=="))
               for f in r["conditions"]["minecraft:biome_filter"]]
        filters = conditions(req)
        biome = "_".join(("not_" if f["operator"] == "!=" else "")+f["value"] for f in req)
        y = r["distribution"]["y"].replace(" ", "").split("worldz)", 1)[1]
        sky = y.startswith("+42")
        offset = 0 if sky or not y else int(y)
        for name, dy, weight in walk(r["description"]["places_feature"]):
            mode = "sky" if sky else "ground"
            # Tiny trees and stashes cannot take over the odds of monuments.
            rank = "site" if name.startswith(("ba_r_","ba_sky_","ba_d_","ba_house_","ba_pyramid_","ba_snow_","ba_pond","ba_oasis","ba_stash_","ba_giant_")) else "detail"
            key = "rpg_"+biome+"_"+rank+"_"+mode+"_"+str(dy+offset).replace("-","m")
            if (key, name) not in seen:
                seen.add((key,name))
                yield key, filters, mode, dy+offset, "wl_rpg/"+name, weight


def project(mode, dy):
    if mode in ("sky","buried"):
        bottom, top = (42,68) if mode == "sky" else (11,48)
        height = {"type":"uniform","min":{"absolute":bottom+dy},"max":{"absolute":top+dy}}
    else:
        height = {"type":"constant","value":{"absolute":{"nether":33,"ocean":62}.get(mode,0)+dy}}
    return dict(start_height=height, heightmap_projection="world_surface" if mode in ("ground","sky") else "none",
                terrain_adaptation="beard_thin" if mode=="ground" else "none")


def site_file(key):
    # Keep the biome filters in the Bedrock identifier. The Windows save path
    # already uses 120 characters before behavior_packs, leaving little space.
    if len(key) > 46:
        key = key[:29] + "_" + hashlib.sha256(key.encode()).hexdigest()[:16]
    return "exp_" + key + ".json"


def standalone(bp, sites, choices):
    groups = {}
    for key, filters, mode, dy, loc, w in sites:
        if not (bp/"structures"/(loc+".mcstructure")).is_file():
            raise ValueError("Unknown template "+loc)
        info = groups.setdefault(key, (filters,mode,dy,[]))
        if info[:3] != (filters,mode,dy):
            raise ValueError("Inconsistent group: "+key)
        info[-1].append({"weight":w, "element":{"element_type":"minecraft:single_pool_element",
                                             "location":loc,"projection":"rigid"}})
    for key, (filters,mode,dy,elements) in sorted(groups.items()):
        ident = "warland:exp_"+key
        desc = {"identifier":ident}
        param = dict(description=desc, biome_filters=filters, step="surface_structures", start_pool=ident,
                     max_depth=1, max_distance_from_center=64, **project(mode,dy))
        emit(bp, "worldgen/structures/"+site_file(key), {"format_version":FORMAT, "minecraft:jigsaw":param})
        emit(bp, "worldgen/template_pools/"+site_file(key), {"format_version":FORMAT,
             "minecraft:template_pool":{"description":desc, "elements":elements}})
        share = 18 if key.startswith("med_") else 1 if "_detail_" in key else 4 if mode=="sky" else 9
        if mode == "buried":
            share = 2
        choices.append({"structure":ident, "weight":share})


def build_discoveries(bp, rp):
    packs = dict(read_packs())
    needed, choices = set(), []
    counts = collections.Counter()
    for group in ("medieval", "rpg", "sky", "villages"):
        for path, raw in sorted(packs[group].items()):
            if path.startswith("structures/") and path.endswith(".mcstructure"):
                if group == "medieval" or group == "sky":
                    raw = sanitize(raw, needed)
                if group == "rpg":
                    path = path.replace("structures/", "structures/wl_rpg/", 1)
                emit(bp, path, raw)
                counts[group] += 1
            elif path.startswith("loot_tables/") and path.endswith(".json"):
                emit(bp, path, loot_json(path, raw))
            elif group in ("sky","villages") and path.startswith("worldgen/") and path.endswith(".json"):
                doc = parse(raw)
                if "minecraft:structure_set" in doc:
                    for entry in doc["minecraft:structure_set"]["structures"]:
                        name = entry["structure"]
                        share = 7 if group == "sky" else 2 if ":city_" in name else 18
                        choices.append(dict(structure=name, weight=share))
                    continue
                if "minecraft:jigsaw" in doc:
                    j = doc["minecraft:jigsaw"]
                    nether = j["start_height"].get("value",{}).get("absolute")==33
                    j["biome_filters"] = conditions(j["biome_filters"], nether)
                emit(bp, path, doc)
    # No RPG ambience, spawning or scripts. No villager trade replacement.
    emit(bp, "loot_tables/skytown_dropper.json", {"pools":[{"rolls":2, "entries":[
          {"type":"item","name":"minecraft:bread","weight":2},
          {"type":"item","name":"minecraft:wheat_seeds","weight":3}]}]})
    props = furnishings(bp, rp, packs, needed)
    for group, generator in (("medieval",medieval_sites),("rpg",rpg_sites)):
        sites = list(generator(packs[group]))
        used = {loc.rsplit("/",1)[-1] for _,_,_,_,loc,_ in sites}
        files = {Path(k).stem for k in packs[group] if k.endswith(".mcstructure")}
        if used != files:
            raise ValueError((group,"Missing templates",sorted(files-used)[:10]))
        standalone(bp, sites, choices)
    if len(set(v["structure"] for v in choices)) != len(choices):
        raise ValueError("Repeated structure choice")
    placement = {"type":"minecraft:random_spread", "salt":SALT, "spacing":SPACING,
                 "separation":SEPARATION, "spread_type":"linear"}
    emit(bp, "worldgen/structure_sets/exploracion_remota.json",
         {"format_version":FORMAT,"minecraft:structure_set":{"description":{"identifier":GRID},
         "placement":placement,"structures":choices}})
    return {"sources":json.loads(SOURCES.read_text()), "templates":dict(counts), "structureCount":len(choices),
            "grid":placement,"furniture":props,"scope":"independent native placement per dimension"}
