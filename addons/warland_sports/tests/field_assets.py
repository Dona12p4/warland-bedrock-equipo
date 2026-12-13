import json
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
BP = ROOT / "behavior_packs"
RP = ROOT / "resource_packs"
blocks = {p.stem: json.loads(p.read_text()) for p in (BP / "blocks").glob("*.json")}
terrain = json.loads((RP / "textures" / "terrain_texture.json").read_text())["texture_data"]

expected = {
    "pitch_block", "touchline_block", "end_line_block", "halfway_line_block",
    "center_circle_block", "center_spot_block", "penalty_area_block",
    "penalty_line_block", "penalty_side_line_block", "penalty_spot_block",
    "goal_area_block", "goal_line_block", "corner_mark_block",
}
assert expected | {'locker_panel', 'locker_interior', 'locker_plinth', 'locker_bench'} == set(blocks)
locker = blocks['locker_panel']['minecraft:block']['components']['minecraft:material_instances']['*']['texture']
assert Image.open(RP / (terrain[locker]['textures'] + '.png')).size == (16, 16)
for name in expected:
    data = blocks[name]
    block = data["minecraft:block"]
    assert block["description"]["identifier"] == f"warland:{name}"
    components = block["components"]
    assert components["minecraft:geometry"] == "minecraft:geometry.full_block"
    material = components["minecraft:material_instances"]
    assert material["*"]["texture"] == "warland_pitch"
    assert material["up"]["texture"] in terrain
    texture = RP / (terrain[material["up"]["texture"]]["textures"] + ".png")
    assert Image.open(texture).size == (16, 16)

# The area interior must not paint a white border on every tile.
area = Image.open(RP / "textures" / "blocks" / "penalty_area_block.png").convert("RGB")
assert all(not (r > 210 and g > 210 and b > 190)
           for y in range(16) for x in range(16) for r, g, b in [area.getpixel((x, y))])

function = (BP / "functions" / "warland_sports" / "build_field.mcfunction").read_text().splitlines()
assert function[1] == "fill ~-32 ~ ~-18 ~32 ~9 ~18 minecraft:air"
assert function[2] == "fill ~-30 ~-1 ~-18 ~30 ~-1 ~18 warland:pitch_block"
assert any("warland:center_spot_block" in line for line in function)
assert sum("warland:goal_line_block" in line for line in function) == 2
assert sum("replace minecraft:white_concrete" in line for line in function) == 2
assert sum("replace minecraft:white_stained_glass" in line for line in function) == 2
for z in (-12, 12):
    assert f"fill ~-29 ~-1 ~{z} ~-21 ~-1 ~{z} warland:penalty_side_line_block" in function
    assert f"fill ~21 ~-1 ~{z} ~29 ~-1 ~{z} warland:penalty_side_line_block" in function
for line in function:
    if not line or line.startswith("#"):
        continue
    parts = line.split()
    assert parts[0] in {"fill", "setblock", "say", "scriptevent"}
    if parts[0] in {"fill", "setblock"} and parts[-1].startswith("warland:"):
        assert parts[-1].split(":", 1)[1] in blocks

print(f"Field assets: {len(blocks)} blocks, textures, and build function OK")

# Directional texture checks use the actual top atlas faces and the states in build_field.
import re


def top_face(tile, state=None):
    block = blocks[tile + "_block"]["minecraft:block"]
    material = block["components"]["minecraft:material_instances"]
    if state is not None:
        assert state in block["description"]["states"]["warland:mark"]
        for entry in block["permutations"]:
            if entry["condition"] == f"q.block_state('warland:mark') == '{state}'":
                material = entry["components"]["minecraft:material_instances"]
                break
    return Image.open(RP / (terrain[material["up"]["texture"]]["textures"] + ".png")).convert("RGB")


def edges(image):
    checks = {"n": (7, 0), "s": (7, 15), "w": (0, 7), "e": (15, 7)}
    return {key for key, pos in checks.items() if min(image.getpixel(pos)) > 190}


for line in function:
    corner = re.fullmatch(r'setblock ~(-?30) ~-1 ~(-?18) warland:corner_mark_block \["warland:mark"="([nesw]+)"\]', line)
    if corner:
        x, z, mark = corner.groups()
        expected_arms = {"e" if int(x) < 0 else "w", "s" if int(z) < 0 else "n"}
        assert edges(top_face("corner_mark", mark)) == expected_arms
        assert set(mark) == expected_arms
assert sum("warland:corner_mark_block" in line for line in function) == 4
for corner in ("ne", "nw", "se", "sw"):
    for tile in ("penalty_line", "goal_area"):
        assert edges(top_face(tile, corner)) == set(corner)
for branch in ("n", "s"):
    assert edges(top_face("touchline", branch)) == set("ew" + branch)
for branch in ("e", "w"):
    assert edges(top_face("end_line", branch)) == set("ns" + branch)
assert edges(top_face("center_spot")) == set("ns")
goal = top_face("goal_line")
for y in range(16):
    assert {x for x in range(16) if min(goal.getpixel((x,y))) > 190} == set(range(5,11))
print("Directional top textures join the painted lines. Every goal-line row retains the calibrated width.")

# Reconstruct the ring and its centre-line junctions from all 48 shipped faces.
from math import hypot

circle_perms = blocks["center_circle_block"]["minecraft:block"]["permutations"]
rings = {}
for entry in circle_perms:
    x, z = map(int, re.fullmatch(r"q\.block_state\('warland:ring_x'\) == (-?\d+) && q\.block_state\('warland:ring_z'\) == (-?\d+)", entry["condition"]).groups())
    ref = entry["components"]["minecraft:material_instances"]["up"]["texture"]
    rings[x,z] = Image.open(RP / (terrain[ref]["textures"] + ".png")).convert("RGB")
commands = [line.split() for line in function if "warland:center_circle_block" in line]
assert len(commands) == len(rings) == 48
for _, sx, _, sz, _, states in commands:
    dx, dz = int(sx[1:]), int(sz[1:])
    assert states == f'["warland:ring_x"={dx},"warland:ring_z"={dz}]'
    assert (dx,dz) in rings
for bx in range(-6, 7):
    for bz in range(-6, 7):
        face = rings.get((bx,bz))
        for x in range(16):
            for z in range(16):
                ring = abs(hypot(bx*16 + x - 7.5, bz*16 + z - 7.5) - 94) <= 1.5
                if face is None:
                    assert not ring, "a ring pixel falls outside the old 48-tile footprint"
                else:
                    assert (min(face.getpixel((x,z))) > 190) == (ring or (bx == 0 and x in (7,8)))
print("All centre-circle pixels form a continuous three-pixel ring with the halfway line intact.")

# The legacy permutation stays recognizable. New doors have exactly one front face.
locker_block=blocks['locker_panel']['minecraft:block']
assert locker_block['description']['states']['warland:door'][0]=='legacy'
assert len(locker_block['permutations'])==6
for face in ('east','west'):
    halves={}
    for half in ('lower','upper'):
        condition=f"q.block_state('warland:door') == '{half}_{face}'"
        item=next(p for p in locker_block['permutations'] if p['condition']==condition)
        materials=item['components']['minecraft:material_instances']
        assert set(materials)=={'*',face}
        assert materials['*']['texture']=='warland_locker_plain'
        halves[half]=Image.open(RP/(terrain[materials[face]['texture']]['textures']+'.png')).convert('RGB')
        assert halves[half].size==(16,16)
    # Same frame/handle pixels cross the shared row, with no horizontal seam.
    assert [halves['upper'].getpixel((x,15)) for x in range(16)]==[halves['lower'].getpixel((x,0)) for x in range(16)]
    combined=Image.new('RGB',(16,32));combined.paste(halves['upper'],(0,0));combined.paste(halves['lower'],(0,16))
    grip={(x,y) for y in range(32) for x in range(16) if combined.getpixel((x,y))==(55,72,78)}
    assert grip and min(y for x,y in grip)==13 and max(y for x,y in grip)==18
plain=Image.open(RP/(terrain['warland_locker_plain']['textures']+'.png')).convert('RGB')
assert len(set(plain.getdata()))==1
print('Locker door continuity, single grip, correct front faces and plain sides passed')

# Both rows use one north-facing interior, rotated with an independently usable chest below.
geometry = json.loads((RP / "models/blocks/locker_open.geo.json").read_text())["minecraft:geometry"]
model, = geometry
for side, yaw in (("east", -90), ("west", 90)):
    entry = next(v for v in locker_block["permutations"] if v["condition"] == f"q.block_state('warland:door') == 'open_{side}'")
    c = entry["components"]
    assert c["minecraft:collision_box"] is False
    assert c["minecraft:selection_box"] == {"origin": [-8, 0, -8], "size": [16, 16, 16]}
    assert c["minecraft:transformation"]["rotation"] == [0, yaw, 0]
    assert c["minecraft:geometry"] == model["description"]["identifier"]
    texture = c["minecraft:material_instances"]["*"]["texture"]
    atlas = Image.open(RP / (terrain[texture]["textures"] + ".png"))
    assert atlas.size == (model["description"]["texture_width"], model["description"]["texture_height"])
    # Both the current block and saved historical open panels render the same interior.
    interior = blocks["locker_interior"]["minecraft:block"]
    assert interior["description"]["identifier"] == "warland:locker_interior"
    native = next(v for v in interior["permutations"] if v["condition"] == entry["condition"])
    resolved = interior["components"] | native["components"]
    assert all(resolved[k] == value for k, value in c.items())
cubes = [cube for bone in model["bones"] for cube in bone["cubes"]]
assert {"cabinet", "shelf", "retracted_door", "base_joint"} == {b["name"] for b in model["bones"]}
for axis in range(3):
    lo = min(c["origin"][axis] for c in cubes)
    hi = max(c["origin"][axis] + c["size"][axis] for c in cubes)
    bottom, top = ((-2, 16) if axis == 1 else (-8, 8))
    assert bottom <= lo < hi <= top, "Only the two-pixel joint can extend below the upper cell."
for cube in cubes:
    for face in cube["uv"].values():
        assert all(0 <= start < start + width <= dim for start, width, dim in zip(face["uv"], face["uv_size"], atlas.size))
print("Open locker casing, folded door, atlas, orientation, bounds and click targets passed")

plinth = blocks["locker_plinth"]["minecraft:block"]
base = json.loads((RP / "models/blocks/locker_plinth.geo.json").read_text())["minecraft:geometry"][0]
plinth_geometry = plinth["components"]["minecraft:geometry"]
assert plinth_geometry["identifier"] == base["description"]["identifier"]
cover = json.loads((RP / "block_culling/locker_plinth_cover.json").read_text())["minecraft:block_culling_rules"]
assert cover["description"]["identifier"] == plinth_geometry["culling"]
# A closed lower panel is the opaque neighbour above the plinth. Hide all metalwork
# as whole bones, including the brass plate. The quartz floor must remain visible.
metalwork = {b["name"] for b in base["bones"]} - {"floor"}
assert sorted(cover["rules"], key=lambda r: r["geometry_part"]["bone"]) == [
    {"geometry_part": {"bone": name}, "direction": "up"} for name in sorted(metalwork)
]
for side in ("east", "west"):
    lower = next(p for p in locker_block["permutations"] if p["condition"] == f"q.block_state('warland:door') == 'lower_{side}'")
    closed = locker_block["components"] | lower["components"]
    assert closed["minecraft:geometry"] == "minecraft:geometry.full_block"
    assert all(m["render_method"] == "opaque" for m in closed["minecraft:material_instances"].values())
for box in ("minecraft:selection_box", "minecraft:collision_box"):
    assert plinth["components"][box] == {"origin": [-8, 0, -8], "size": [16, 16, 16]}
for side, yaw in (("east", -90), ("west", 90)):
    rotation = next(p for p in plinth["permutations"] if p["condition"] == f"q.block_state('warland:facing') == '{side}'")
    assert rotation["components"]["minecraft:transformation"]["rotation"] == [0, yaw, 0]
rails = next(b["cubes"] for b in base["bones"] if b["name"] == "frame")
joint = next(b["cubes"] for b in model["bones"] if b["name"] == "base_joint")
assert len(rails) == len(joint) == 3
for rail, cuff in zip(rails, joint):
    assert rail["origin"][1] + rail["size"][1] == 32 + cuff["origin"][1] == 30
    assert cuff["origin"][1] + cuff["size"][1] == 0
    for axis in (0, 2):
        assert (rail["origin"][axis], rail["size"][axis]) == (cuff["origin"][axis], cuff["size"][axis])
for bone in base["bones"]:
    for cube in bone["cubes"]:
        x, y, z = cube["origin"]
        w, h, d = cube["size"]
        assert -8 <= x < x+w <= 8 and -8 <= z < z+d <= 8 and 0 <= y < y+h <= 30
        if bone["name"] != "floor":
            assert min(x, z) > -8 and max(x+w, z+d) < 8 and y >= 16
print("Lower frame joins the upper, keeps the closed fronts clear and leaves the native chest selectable.")

# Bench: exactly three one-cell sections, continuous seat and only two end supports.
bench_geo = json.loads((RP / 'models/blocks/locker_bench.geo.json').read_text())['minecraft:geometry']
assert len(bench_geo) == 3
for geo in bench_geo:
    cubes = geo['bones'][0]['cubes']
    middle = geo['description']['identifier'].endswith('_middle')
    assert len(cubes) == (1 if middle else 2)
    assert cubes[0]['origin'] == [-8, 6, -8] and cubes[0]['size'] == [16, 2, 16]
    for cube in cubes:
        assert all(-8 <= cube['origin'][i] and cube['origin'][i]+cube['size'][i] <= 8 for i in [0,2])
        assert 0 <= cube['origin'][1] < cube['origin'][1]+cube['size'][1] <= 8
assert Image.open(RP / (terrain['warland_locker_bench']['textures']+'.png')).size == (16,16)
